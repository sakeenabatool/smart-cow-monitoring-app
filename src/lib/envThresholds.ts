// Barn environment thresholds: plain rules, no AI. Documented in docs/environment-thresholds.md —
// keep the two in step. Used by the Environment charts (green "normal" band) and the Home alert.
// Use through useEnvSensors / useEnvironmentAlerts (src/data/hooks.ts), which supply the MQ baselines.
import type { SensorReading } from '@/data/environment';

export type EnvKey = 'temp_c' | 'humidity' | 'co2_ppm' | 'mq135_v' | 'mq4_v';

/** normal = inside the normal range; outside = outside it but not yet at the warning threshold. */
export type EnvLevel = 'normal' | 'outside' | 'warning' | 'critical';

/** Limits on one side. A reading strictly past a limit gets that level. */
type Side = { normal: number; warning: number; critical?: number };

export type EnvLimits = {
  /** Normal range drawn as the green band on charts. */
  band: [number, number];
  /** Too-low rules (value < limit). Omitted = a low value never alerts. */
  low?: Side;
  /** Too-high rules (value > limit). */
  high?: Side;
};

// ---------- MQ gas sensors (raw voltage → Rs/R0) ----------
//
// The thresholds for MQ135 / MQ4 are resistance ratios Rs/R0 (R0 = resistance in normal, clean air).
// With the usual divider (sensor in series with load resistor RL, output across RL):
//   Rs = RL · (Vcc − V) / V,   so   Rs/R0 = [(Vcc − V)/V] / [(Vcc − V0)/V0]
// where V0 is the output voltage in normal air. RL cancels out, so only Vcc and V0 are needed.
// A LOWER ratio (more gas) means a HIGHER voltage.
//
// V0 (the "normal" level) comes from the barn's own readings in Supabase: the median of the last
// 7 days up to the latest reading. With too few readings, the demo values below are used instead.

/** Supply voltage as seen by the ADC (5 V module; use the scaled value if the output goes through a divider). */
export const MQ_VCC = 5;

/** Demo normal-air voltages, used only when Supabase has too few MQ readings. Not measured values. */
export const DEMO_MQ_NORMAL_V = { mq135_v: 1.0, mq4_v: 0.8 } as const;

/** Fewest valid readings needed before the median is trusted over the demo value. */
export const MIN_BASELINE_READINGS = 20;

export type MqKey = 'mq135_v' | 'mq4_v';

export type MqBaseline = {
  /** Normal-air output voltage (V0). */
  volts: number;
  /** 'data' = median of Supabase readings; 'demo' = DEMO_MQ_NORMAL_V. */
  source: 'data' | 'demo';
  /** Valid readings the median was taken from (0 for demo). */
  readings: number;
};
export type MqBaselines = Record<MqKey, MqBaseline>;

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Normal-air voltage per MQ sensor: median of the readings, or the demo value when there are too few. */
export function mqBaselinesFrom(readings: SensorReading[]): MqBaselines {
  const one = (key: MqKey): MqBaseline => {
    const v = readings.map((r) => r[key]).filter((x): x is number => x != null && x > 0 && x < MQ_VCC);
    return v.length >= MIN_BASELINE_READINGS
      ? { volts: median(v), source: 'data', readings: v.length }
      : { volts: DEMO_MQ_NORMAL_V[key], source: 'demo', readings: 0 };
  };
  return { mq135_v: one('mq135_v'), mq4_v: one('mq4_v') };
}

/** Sensor resistance from the divider output: Rs = RL · (Vc − Vout) / Vout (same unit as `rl`). */
export function mqRs(vout: number, rl: number, vc = MQ_VCC): number {
  return (rl * (vc - vout)) / vout;
}

/** Resistance ratio Rs / R0. */
export function mqRsR0(rs: number, r0: number): number {
  return rs / r0;
}

/**
 * Rs/R0 for a reading, or null when the value is unusable. R0 is Rs at the normal-air voltage, so
 * RL cancels out: any RL gives the same ratio (1 is used).
 */
export function mqRatio(v: number, normalV: number, vcc = MQ_VCC): number | null {
  if (!(v > 0) || !(v < vcc) || !(normalV > 0) || !(normalV < vcc)) return null;
  return mqRsR0(mqRs(v, 1, vcc), mqRs(normalV, 1, vcc));
}

/** The output voltage at which Rs/R0 equals `ratio`. */
export function mqVoltageForRatio(ratio: number, normalV: number, vcc = MQ_VCC) {
  return vcc / (1 + ratio * ((vcc - normalV) / normalV));
}

/** MQ limits in volts from Rs/R0 limits (normal ≥ n, warning < w, critical < c). */
function mqLimits(normalV: number, ratios: MqRatios): EnvLimits {
  const v = (r: number) => mqVoltageForRatio(r, normalV);
  return {
    band: [0, v(ratios.normal)],
    high: {
      normal: v(ratios.normal),
      warning: v(ratios.warning),
      critical: ratios.critical != null ? v(ratios.critical) : undefined,
    },
  };
}

// ---------- the thresholds ----------

export type EnvSensor = {
  key: EnvKey;
  label: string;
  unit: string;
  decimals: number;
  /** null = no thresholds yet (MQ sensor while its baseline is loading). */
  limits: EnvLimits | null;
  /** Human-readable normal range for the UI. */
  normalText: string;
  /** MQ sensors: where the normal-air voltage came from. */
  baseline?: MqBaseline;
};

/** normal 20–26 °C · warning < 18 or > 28 · critical < 10 or > 35 */
export const TEMP_LIMITS: EnvLimits = {
  band: [20, 26],
  low: { normal: 20, warning: 18, critical: 10 },
  high: { normal: 26, warning: 28, critical: 35 },
};
/** normal 30–60 % · warning < 25 or > 65 · critical < 20 or > 75 */
export const HUMIDITY_LIMITS: EnvLimits = {
  band: [30, 60],
  low: { normal: 30, warning: 25, critical: 20 },
  high: { normal: 60, warning: 65, critical: 75 },
};
/** normal 400–800 ppm · warning > 1000 · critical > 2000. Only high CO₂ alerts (below ~400 ppm is
 *  outdoor level or sensor drift, not a risk). */
export const CO2_LIMITS: EnvLimits = { band: [400, 800], high: { normal: 800, warning: 1000, critical: 2000 } };

const FIXED: EnvSensor[] = [
  {
    key: 'temp_c',
    label: 'Temperature',
    unit: '°C',
    decimals: 1,
    limits: TEMP_LIMITS,
    normalText: '20–26 °C',
  },
  {
    key: 'humidity',
    label: 'Humidity',
    unit: '%',
    decimals: 0,
    limits: HUMIDITY_LIMITS,
    normalText: '30–60 %',
  },
  {
    key: 'co2_ppm',
    label: 'CO₂',
    unit: 'ppm',
    decimals: 0,
    limits: CO2_LIMITS,
    normalText: '400–800 ppm',
  },
];

// Rs/R0 limits. MQ135: normal ≥ 0.8 · warning < 0.7 · critical < 0.4.
// MQ4: normal ≥ 0.8 (≈ < 300 ppm; the source gives "≈ 1.0") · warning < 0.4 (≈ > 1000 ppm).
// MQ4 critical (> 5000 ppm, 10 % LEL) needs a ppm calibration curve, so it is not checked here.
export type MqRatios = { normal: number; warning: number; critical?: number };
export const MQ135_RATIOS: MqRatios = { normal: 0.8, warning: 0.7, critical: 0.4 };
export const MQ4_RATIOS: MqRatios = { normal: 0.8, warning: 0.4 };

const MQ: { key: MqKey; label: string; ratios: MqRatios }[] = [
  { key: 'mq135_v', label: 'MQ135 air quality', ratios: MQ135_RATIOS },
  { key: 'mq4_v', label: 'MQ4 methane', ratios: MQ4_RATIOS },
];

/** All sensors with their limits. MQ limits need the baselines (null while they load → no MQ thresholds). */
export function envSensors(baselines: MqBaselines | null): EnvSensor[] {
  return [
    ...FIXED,
    ...MQ.map(({ key, label, ratios }): EnvSensor => {
      const base = baselines?.[key];
      if (!base) return { key, label, unit: 'V', decimals: 2, limits: null, normalText: `Rs/R0 ≥ ${ratios.normal}` };
      const limits = mqLimits(base.volts, ratios);
      return {
        key,
        label,
        unit: 'V',
        decimals: 2,
        limits,
        normalText: `≤ ${limits.band[1].toFixed(2)} V (Rs/R0 ≥ ${ratios.normal})`,
        baseline: base,
      };
    }),
  ];
}

export type EnvCheck = {
  sensor: EnvSensor;
  value: number | null;
  /** null = can't be judged (no reading, or the sensor has no thresholds). */
  level: EnvLevel | null;
  direction: 'low' | 'high' | null;
};

/** Level of one value against its limits. */
export function levelOf(value: number | null | undefined, limits: EnvLimits | null): Pick<EnvCheck, 'level' | 'direction'> {
  if (value == null || !Number.isFinite(value) || !limits) return { level: null, direction: null };
  const { low, high } = limits;
  if (high && value > high.normal) {
    const level = high.critical != null && value > high.critical ? 'critical' : value > high.warning ? 'warning' : 'outside';
    return { level, direction: 'high' };
  }
  if (low && value < low.normal) {
    const level = low.critical != null && value < low.critical ? 'critical' : value < low.warning ? 'warning' : 'outside';
    return { level, direction: 'low' };
  }
  return { level: 'normal', direction: null };
}

/** Every sensor of one reading, checked against its thresholds. */
export function checkReading(r: SensorReading | undefined, sensors: EnvSensor[]): EnvCheck[] {
  return sensors.map((sensor) => {
    const value = r?.[sensor.key] ?? null;
    return { sensor, value, ...levelOf(value, sensor.limits) };
  });
}

const RANK: Record<EnvLevel, number> = { normal: 0, outside: 1, warning: 2, critical: 3 };

/** The checks that are out of the normal range, worst first. */
export const outOfRange = (checks: EnvCheck[]) =>
  checks
    .filter((c) => c.level != null && c.level !== 'normal')
    .sort((a, b) => RANK[b.level as EnvLevel] - RANK[a.level as EnvLevel]);

export const LEVEL_TEXT: Record<EnvLevel, string> = {
  normal: 'Normal',
  outside: 'Outside normal',
  warning: 'Warning',
  critical: 'Critical',
};
