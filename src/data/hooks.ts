// Data hooks for screens. Screens never call Supabase or the model directly — only these.
import {
  keepPreviousData,
  queryOptions,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useCallback } from 'react';

import { classifyDay } from '@/classify';
import { buildFeatures, type CLASSES, type DailyRow } from '@/features';
import { isAIUnavailable } from '@/lib/aiUnavailable';
import { getAppDay } from '@/lib/config';
import { addDays, dayRange, startOfDayIso } from '@/lib/dates';
import { checkReading, envSensors, mqBaselinesFrom, outOfRange, type EnvCheck } from '@/lib/envThresholds';

import { listCows } from './cows';
import { getLatestReadingTime, getSensorReadings, type SensorReading } from './environment';
import { getDailyFeatures, getHerdDailyRows, type HerdDailyRow } from './readings';

export type { Cow } from './cows';
export type { SensorReading } from './environment';

/**
 * Saved (cached) data wins over a failed refresh: `isError` is true only when there is nothing to
 * show. The failure is still visible to the offline indicator through the query cache.
 */
function preferData<R extends { isError: boolean; data: unknown }>(q: R): R {
  return new Proxy(q, {
    get: (target, key, receiver) =>
      key === 'isError' ? target.isError && target.data === undefined : Reflect.get(target, key, receiver),
  });
}

/** Days of history the model needs before the classified day (see features.ts). */
const HISTORY_DAYS = 16;

export type EnvironmentRange = '24h' | '7d';
export type ActivityRange = '7d' | '30d';
const ACTIVITY_DAYS: Record<ActivityRange, number> = { '7d': 7, '30d': 30 };

const featuresQuery = (cowId: string, day: string) =>
  queryOptions({
    queryKey: ['cowFeatures', cowId, day],
    queryFn: () => getDailyFeatures(cowId, addDays(day, -HISTORY_DAYS), day),
  });

/** All cows (ids only — the app never shows names or tags). */
export function useCows() {
  return preferData(useQuery({ queryKey: ['cows'], queryFn: listCows }));
}

/** The cow's daily rows for the 16 days before the app day, plus the app day itself. */
export function useCowFeatures(cowId: string | undefined) {
  const day = getAppDay();
  return preferData(useQuery({ ...featuresQuery(cowId ?? '', day), enabled: !!cowId }));
}

export type CowStatus = {
  cowId: string;
  day: string;
  /** null = no usable data for the day ("No data", never a label). */
  label: (typeof CLASSES)[number] | null;
  confidence: number | null;
  probs: number[] | null;
  distance_km: number | null;
  rumination_hr: number | null;
  /** Days with data before `day` (< 7 = learning baseline). */
  historyDays: number;
};

/** The day's readings with no model result (label null) — used when the AI can't run. */
function readingsOnly(cowId: string, day: string, rows: DailyRow[]): CowStatus {
  const today = rows.find((r) => r.day === day);
  return {
    cowId,
    day,
    label: null,
    confidence: null,
    probs: null,
    distance_km: today?.distance_km ?? null,
    rumination_hr: today?.rumination_hr ?? null,
    historyDays: rows.filter((r) => r.day < day).length,
  };
}

/** Model result for one cow-day (exported for tests). Throws AIUnavailableError if the model can't run. */
export async function classifyRows(cowId: string, day: string, rows: DailyRow[]): Promise<CowStatus> {
  const result = await classifyDay(rows, day); // throws AIUnavailableError if the model can't run
  const today = rows.find((r) => r.day === day);
  if (__DEV__) {
    const fmt = (v: number[] | null | undefined) => (v ? `[${v.map((n) => n.toFixed(4)).join(', ')}]` : 'null');
    console.log(
      `[model] ${cowId} ${day} inputs=${fmt(buildFeatures(rows, day))} probs=${fmt(result?.probs)} label=${result?.label ?? 'none'}`,
    );
  }
  return {
    cowId,
    day,
    label: result?.label ?? null,
    confidence: result?.confidence ?? null,
    probs: result?.probs ?? null,
    distance_km: today?.distance_km ?? null,
    rumination_hr: today?.rumination_hr ?? null,
    historyDays: rows.filter((r) => r.day < day).length,
  };
}

/**
 * features → model → label + confidence for the app day.
 * Two composed queries: the features query (shared cache with useCowFeatures), then the model run
 * on exactly those rows. A features error is reported directly; the model re-runs when rows change.
 */
export function useCowStatus(cowId: string | undefined) {
  const day = getAppDay(); // never a day after the app day
  const features = useQuery({
    ...featuresQuery(cowId ?? '', day),
    enabled: !!cowId,
  });
  const model = useQuery(modelQuery(cowId ?? '', day, features.data, features.dataUpdatedAt));
  return combineStatus(cowId ?? '', day, features, model);
}

/** Model run on exactly the rows of one features fetch. Same key everywhere → one shared result. */
const modelQuery = (cowId: string, day: string, rows: DailyRow[] | undefined, rowsUpdatedAt: number) => ({
  queryKey: ['cowStatus', cowId, day, rowsUpdatedAt],
  enabled: rows != null,
  queryFn: () => classifyRows(cowId, day, rows as DailyRow[]),
  staleTime: Infinity, // same rows → same result
  retry: false, // the model is local and deterministic; retrying won't help
  placeholderData: keepPreviousData, // keep the last result on screen while re-classifying
});

type FeaturesResult = UseQueryResult<DailyRow[]>;
type ModelResult = UseQueryResult<CowStatus>;

function combineStatus(cowId: string, day: string, features: FeaturesResult, model: ModelResult) {
  const error = features.error ?? model.error;
  const data = model.data;
  const aiUnavailable = data === undefined && isAIUnavailable(model.error);
  return {
    data,
    /** The rows the result is computed from (still there when the model can't run). */
    rows: features.data,
    error,
    /** true only when there is nothing to show — a saved result wins over a failed refresh. */
    isError: error != null && data === undefined,
    /** The readings loaded but the on-device model could not run ("AI unavailable"). */
    aiUnavailable,
    /** With aiUnavailable: the day's readings, no label. Never a guessed result. */
    readings: aiUnavailable && features.data ? readingsOnly(cowId, day, features.data) : undefined,
    isPending: error == null && data === undefined,
    isFetching: features.isFetching || model.isFetching,
    refetch: () => features.refetch(),
  };
}

export type HerdStatusItem = ReturnType<typeof combineStatus> & { cowId: string };

/**
 * Status of every cow (useCows + the same queries as useCowStatus, so results are identical
 * to the Herd tab's and share its cache). For screens that need counts or sorting across cows.
 */
export function useHerdStatuses() {
  const day = getAppDay();
  const cows = useCows();
  const ids = cows.data?.map((c) => c.cow_id) ?? [];
  const features = useQueries({
    queries: ids.map((id) => featuresQuery(id, day)),
  });
  const models = useQueries({
    queries: ids.map((id, i) => modelQuery(id, day, features[i].data, features[i].dataUpdatedAt)),
  });
  const items: HerdStatusItem[] = ids.map((cowId, i) => ({
    cowId,
    ...combineStatus(cowId, day, features[i], models[i]),
  }));
  return {
    cows,
    items,
    /** true until the cow list and every cow's result (or error) are in. */
    isPending: cows.isPending || items.some((it) => it.isPending),
  };
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type EnvironmentData = {
  /** Raw readings in [from, to), oldest first. */
  readings: SensorReading[];
  /** Window (ISO). Ends at the latest reading, so sparse sensor data still shows. */
  from: string;
  to: string;
  /** Newest reading at or before the end of the app day; null = the barn has never reported. */
  latestAt: string | null;
};

/**
 * Barn sensor readings for a 24-hour / 7-day window ending at the latest reading on or before the
 * app day (never later). Raw values only.
 *   24h: the 24 hours up to the end of the latest reading's hour.
 *   7d:  the 7 UTC days up to the end of the latest reading's day.
 */
export function useEnvironment(range: EnvironmentRange) {
  const day = getAppDay();
  return preferData(
    useQuery({
      queryKey: ['environment', range, day],
      queryFn: async (): Promise<EnvironmentData> => {
        const limit = startOfDayIso(addDays(day, 1));
        const latestAt = await getLatestReadingTime(limit);
        if (!latestAt) return { readings: [], from: limit, to: limit, latestAt: null };
        const t = new Date(latestAt).getTime();
        const end = range === '24h' ? Math.floor(t / HOUR) * HOUR + HOUR : Math.floor(t / DAY) * DAY + DAY;
        const start = end - (range === '24h' ? DAY : 7 * DAY);
        const from = new Date(start).toISOString();
        const to = new Date(Math.min(end, new Date(limit).getTime())).toISOString();
        return {
          readings: await getSensorReadings(from, to),
          from,
          to: new Date(end).toISOString(),
          latestAt,
        };
      },
    }),
  );
}

/**
 * Every barn sensor with its thresholds (src/lib/envThresholds.ts — plain rules, no AI).
 * Temperature, humidity and CO₂ are fixed. MQ135/MQ4 limits are relative to the sensor's normal-air
 * voltage: the median of the last 7 days of Supabase readings, or demo values when there are too few
 * readings (or they can't be loaded). `sensors` has no MQ limits only while the readings load.
 */
export function useEnvSensors() {
  const week = useEnvironment('7d'); // same query (and cache) as the Environment tab's 7-day history
  const baselines = week.data ? mqBaselinesFrom(week.data.readings) : week.isError ? mqBaselinesFrom([]) : null;
  return { sensors: envSensors(baselines), baselines };
}

/**
 * Latest barn reading (up to the app day) checked against the thresholds. `alerts` = sensors outside
 * their normal range, worst first.
 */
export function useEnvironmentAlerts() {
  const env = useEnvironment('24h');
  const { sensors } = useEnvSensors();
  const latest = env.data?.readings.at(-1);
  const checks: EnvCheck[] = latest ? checkReading(latest, sensors) : [];
  return { ...pick(env), latest, checks, alerts: outOfRange(checks) };
}

/** The query fields screens need (keeps preferData's isError). */
const pick = <Q extends { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }>(q: Q) => ({
  isPending: q.isPending,
  isError: q.isError,
  error: q.error,
  refetch: q.refetch,
});

export type DailyActivityPoint = {
  day: string;
  distance_km: number | null;
  rumination_hr: number | null;
  n_readings: number;
};

/** One point per day for the last 7 / 30 days up to the app day. Missing days are null (gaps). */
export function useDailyActivity(cowId: string | undefined, range: ActivityRange) {
  const day = getAppDay();
  const from = addDays(day, -(ACTIVITY_DAYS[range] - 1));
  return preferData(
    useQuery({
      queryKey: ['dailyActivity', cowId, range, day],
      enabled: !!cowId,
      queryFn: () => getDailyFeatures(cowId as string, from, day),
      select: (rows: DailyRow[]): DailyActivityPoint[] => {
        const byDay = new Map(rows.map((r) => [r.day, r]));
        return dayRange(from, day).map((d) => ({
          day: d,
          distance_km: byDay.get(d)?.distance_km ?? null,
          rumination_hr: byDay.get(d)?.rumination_hr ?? null,
          n_readings: byDay.get(d)?.n_readings ?? 0,
        }));
      },
    }),
  );
}

// ---------- Herd-wide aggregates (Analytics) ----------

export type AnalyticsRange = 'today' | '7d' | '30d';
const ANALYTICS_DAYS: Record<AnalyticsRange, number> = {
  today: 1,
  '7d': 7,
  '30d': 30,
};

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const nums = (v: (number | null)[]) => v.filter((x): x is number => x != null);

export type HerdDayPoint = {
  day: string;
  /** Average over the cows that reported that day; null = no cow reported (a gap, not zero). */
  distance_km: number | null;
  rumination_hr: number | null;
  cowsReporting: number;
};
export type CowAverage = {
  cowId: string;
  distance_km: number | null;
  rumination_hr: number | null;
  days: number;
};
export type HerdDaily = {
  from: string;
  to: string;
  days: HerdDayPoint[];
  perCow: CowAverage[];
};

/** Average distance / rumination per cow, per day (range ends at the app day) and per cow over the range. */
export function useHerdDaily(range: AnalyticsRange) {
  const day = getAppDay();
  const from = addDays(day, -(ANALYTICS_DAYS[range] - 1));
  return preferData(
    useQuery({
      queryKey: ['herdDaily', range, day],
      queryFn: () => getHerdDailyRows(from, day),
      select: (rows: HerdDailyRow[]): HerdDaily => {
        const byDay = new Map<string, HerdDailyRow[]>();
        const byCow = new Map<string, HerdDailyRow[]>();
        for (const r of rows) {
          byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
          byCow.set(r.cow_id, [...(byCow.get(r.cow_id) ?? []), r]);
        }
        const days = dayRange(from, day).map((d) => {
          const rs = byDay.get(d) ?? [];
          return {
            day: d,
            distance_km: mean(nums(rs.map((r) => r.distance_km))),
            rumination_hr: mean(nums(rs.map((r) => r.rumination_hr))),
            cowsReporting: rs.filter((r) => r.distance_km != null || r.rumination_hr != null).length,
          };
        });
        const perCow = [...byCow.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([cowId, rs]) => ({
            cowId,
            distance_km: mean(nums(rs.map((r) => r.distance_km))),
            rumination_hr: mean(nums(rs.map((r) => r.rumination_hr))),
            days: rs.filter((r) => r.distance_km != null || r.rumination_hr != null).length,
          }));
        return { from, to: day, days, perCow };
      },
    }),
  );
}

export type EstrusEvent = {
  cowId: string;
  /** First day of the event (consecutive "Possible Estrus" days are merged). */
  day: string;
  lastDay: string;
  /** Highest confidence over the event's days. */
  confidence: number;
};

/**
 * "Possible Estrus" events over the last `days` days up to the app day (never later), newest first.
 * Runs the model on each cow-day with the same rows/features as useCowStatus.
 */
export function useEstrusHistory(days = 30) {
  const day = getAppDay();
  return preferData(
    useQuery({
      queryKey: ['estrusHistory', days, day],
      staleTime: Infinity,
      queryFn: async (): Promise<EstrusEvent[]> => {
        const first = addDays(day, -(days - 1));
        const rows = await getHerdDailyRows(addDays(first, -HISTORY_DAYS), day);
        const byCow = new Map<string, DailyRow[]>();
        for (const r of rows) byCow.set(r.cow_id, [...(byCow.get(r.cow_id) ?? []), r]);

        const events: EstrusEvent[] = [];
        for (const [cowId, cowRows] of byCow) {
          let open: EstrusEvent | null = null;
          for (const d of dayRange(first, day)) {
            const window = cowRows.filter((r) => r.day >= addDays(d, -HISTORY_DAYS) && r.day <= d);
            const result = await classifyDay(window, d); // sequential: one model run at a time
            if (result?.label === 'Possible Estrus') {
              if (open && open.lastDay === addDays(d, -1)) {
                open.lastDay = d;
                open.confidence = Math.max(open.confidence, result.confidence);
              } else {
                open = {
                  cowId,
                  day: d,
                  lastDay: d,
                  confidence: result.confidence,
                };
                events.push(open);
              }
            }
          }
        }
        return events.sort((a, b) => b.lastDay.localeCompare(a.lastDay) || a.cowId.localeCompare(b.cowId));
      },
    }),
  );
}

/** Refetch everything (pull-to-refresh / "Try again"). */
export function useRefreshAll() {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries(), [queryClient]);
}
