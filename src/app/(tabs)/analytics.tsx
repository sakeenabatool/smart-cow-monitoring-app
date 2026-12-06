// Analytics tab — design 04-analytics: herd averages, cow comparison, estrus history. cow_id only.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrendChart } from '@/components/TrendChart';
import {
  useEstrusHistory,
  useHerdDaily,
  useHerdStatuses,
  type AnalyticsRange,
  type CowAverage,
  type EstrusEvent,
  type HerdDayPoint,
} from '@/data/hooks';
import { getAppDay } from '@/lib/config';
import { shortDayLabel } from '@/lib/dates';
import { LOW_CONFIDENCE } from '@/lib/safety';
import { colors, radii, shadows, spacing, statusColors, typography } from '@/theme';
import { errorMessage } from '@/lib/errors';

type Metric = 'distance_km' | 'rumination_hr';

const RANGES: { key: AnalyticsRange; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
];
const METRIC = {
  distance_km: { unit: 'km', name: 'Distance', decimals: 1 },
  rumination_hr: { unit: 'h', name: 'Rumination', decimals: 1 },
} as const;

const openCow = (id: string) => router.push({ pathname: '/cow/[id]', params: { id } });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMonth = (day: string) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

export default function AnalyticsScreen() {
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const herd = useHerdDaily(range);

  return (
    <ScreenContainer>
      <Text style={styles.title} accessibilityRole="header">
        Analytics
      </Text>

      <View style={styles.segment} role="tablist">
        {RANGES.map((r) => (
          <Pressable
            key={r.key}
            onPress={() => setRange(r.key)}
            role="tab"
            aria-selected={range === r.key}
            style={[styles.segBtn, range === r.key && styles.segBtnOn]}>
            <Text style={[styles.segText, range === r.key && styles.segTextOn]}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      {herd.isPending ? (
        <LoadingState label="Loading herd data…" skeletonCount={2} />
      ) : herd.isError ? (
        <ErrorState title="Couldn't load herd data" message={errorMessage(herd.error)} onRetry={() => herd.refetch()} />
      ) : (
        <View style={styles.stack} testID="analytics">
          <HerdCard
            title="Herd activity"
            subtitle="Average distance per cow"
            metric="distance_km"
            days={herd.data.days}
            cows={herd.data.perCow.length}
            range={range}
          />
          <HerdCard
            title="Herd rumination"
            subtitle="Average rumination per cow"
            metric="rumination_hr"
            days={herd.data.days}
            cows={herd.data.perCow.length}
            range={range}
          />
          <Comparison perCow={herd.data.perCow} range={range} />
        </View>
      )}

      <EstrusHistory />
    </ScreenContainer>
  );
}

function Card({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View style={styles.card} testID={testID}>
      {children}
    </View>
  );
}

function HerdCard({
  title,
  subtitle,
  metric,
  days,
  cows,
  range,
}: {
  title: string;
  subtitle: string;
  metric: Metric;
  days: HerdDayPoint[];
  cows: number;
  range: AnalyticsRange;
}) {
  const m = METRIC[metric];
  const values = days.map((d) => d[metric]);
  const present = values.filter((v): v is number => v != null);
  const avg = present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
  const gaps = days.filter((d) => d[metric] == null);
  const labels = days.map((d, i) =>
    range === '30d' ? ((days.length - 1 - i) % 7 === 0 ? shortDayLabel(d.day) : '') : shortDayLabel(d.day),
  );
  const today = days.at(-1);

  return (
    <Card>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSub}>{subtitle}</Text>
        </View>
        {avg != null && (
          <View style={styles.avgChip}>
            <Text style={styles.avgText}>
              Avg {avg.toFixed(m.decimals)} {m.unit}
            </Text>
          </View>
        )}
      </View>

      {range === 'today' ? (
        <View style={styles.todayStat}>
          <Text style={[styles.bigValue, avg == null && styles.noData]}>
            {avg == null ? 'No data' : avg.toFixed(m.decimals)}
            {avg != null && <Text style={styles.bigUnit}> {m.unit}</Text>}
          </Text>
          <Text style={styles.cardSub}>
            {today ? `${today.cowsReporting} of ${cows} cows reporting · ${shortDayLabel(today.day)}` : ''}
          </Text>
        </View>
      ) : (
        <View style={styles.chart}>
          <TrendChart
            data={values}
            labels={labels}
            unit={m.unit}
            decimals={0}
            accessibilityLabel={`${subtitle}, last ${days.length} days`}
          />
        </View>
      )}

      {range !== 'today' && gaps.length > 0 && (
        <View style={styles.note}>
          <View style={styles.noteLine} />
          <Text style={styles.noteText}>
            {gaps.length === 1 ? `Gap on ${shortDayLabel(gaps[0].day)}` : `${gaps.length} gaps`} = no data received
            (not zero activity)
          </Text>
        </View>
      )}
    </Card>
  );
}

function Comparison({ perCow, range }: { perCow: CowAverage[]; range: AnalyticsRange }) {
  const [metric, setMetric] = useState<Metric>('distance_km');
  const statuses = useHerdStatuses();
  const flagged = new Set(statuses.items.filter((it) => it.data?.label === 'Possible Estrus').map((it) => it.cowId));
  const m = METRIC[metric];
  const rows = [...perCow].sort((a, b) => (b[metric] ?? -1) - (a[metric] ?? -1));
  const max = Math.max(...rows.map((r) => r[metric] ?? 0), 0) || 1;

  return (
    <Card testID="comparison">
      <View style={styles.cardHead}>
        <View style={styles.headText}>
          <Text style={styles.cardTitle}>Cow comparison</Text>
          <Text style={styles.cardSub}>{range === 'today' ? 'Today' : `Average per day · ${range === '7d' ? '7' : '30'} days`}</Text>
        </View>
        <View style={styles.miniSegment} role="tablist">
          {(['distance_km', 'rumination_hr'] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => setMetric(k)}
              role="tab"
              aria-selected={metric === k}
              style={[styles.miniBtn, metric === k && styles.segBtnOn]}>
              <Text style={[styles.miniText, metric === k && styles.segTextOn]}>{METRIC[k].name}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.bars}>
        {rows.length === 0 && <Text style={styles.cardSub}>No cow data in this period.</Text>}
        {rows.map((r) => {
          const v = r[metric];
          const isFlagged = flagged.has(r.cowId);
          const fill = isFlagged ? statusColors.estrus.solid : colors.primary;
          return (
            <Pressable
              key={r.cowId}
              onPress={() => openCow(r.cowId)}
              accessibilityRole="button"
              accessibilityLabel={`${r.cowId}: ${v == null ? 'no data' : `${v.toFixed(m.decimals)} ${m.unit}`}${isFlagged ? ', possible estrus today' : ''}`}
              style={({ pressed }) => [styles.barRow, pressed && styles.pressed]}>
              <Text style={styles.barLabel}>{r.cowId}</Text>
              <View style={styles.barTrack}>
                {v != null && (
                  <View style={[styles.barFill, { width: `${Math.max(2, (v / max) * 100)}%`, backgroundColor: fill }]} />
                )}
              </View>
              <Text style={[styles.barValue, v == null && styles.noData]}>
                {v == null ? 'No data' : `${v.toFixed(m.decimals)} ${m.unit}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        <LegendDot color={colors.primary} text="Other cows" />
        <LegendDot color={statusColors.estrus.solid} text="Possible estrus today" />
      </View>
    </Card>
  );
}

function LegendDot({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
    </View>
  );
}

function EstrusHistory() {
  const history = useEstrusHistory(30);
  const appDay = getAppDay();
  const when = (e: EstrusEvent) => {
    const first = e.day === appDay ? 'Today' : dayMonth(e.day);
    if (e.lastDay === e.day) return first;
    return `${first} – ${e.lastDay === appDay ? 'today' : dayMonth(e.lastDay)}`;
  };

  return (
    <View style={styles.historyWrap}>
      <Card testID="estrus-history">
        <Text style={styles.cardTitle}>Estrus history</Text>
        <Text style={styles.cardSub}>Possible events · last 30 days</Text>
        <View style={styles.events}>
          {history.isPending ? (
            <LoadingState label="Checking the last 30 days…" />
          ) : history.isError ? (
            <ErrorState message={errorMessage(history.error)} onRetry={() => history.refetch()} />
          ) : history.data.length === 0 ? (
            <Text style={styles.cardSub}>No possible estrus in the last 30 days.</Text>
          ) : (
            history.data.map((e) => {
              const low = e.confidence < LOW_CONFIDENCE;
              return (
                <Pressable
                  key={`${e.cowId}-${e.day}`}
                  onPress={() => openCow(e.cowId)}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.cowId}, possible estrus, ${when(e)}, ${Math.round(e.confidence * 100)}% confidence${low ? ', low confidence' : ''}`}
                  style={({ pressed }) => [styles.event, pressed && styles.pressed]}>
                  <View style={styles.eventIcon}>
                    <MaterialCommunityIcons name="heart" size={18} color={colors.onPrimary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.eventCow}>{e.cowId}</Text>
                    <Text style={styles.eventWhen}>
                      {when(e)} · {Math.round(e.confidence * 100)}%{low ? ' (low confidence)' : ''}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={statusColors.estrus.text} />
                </Pressable>
              );
            })
          )}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  noData: { color: colors.textDisabled },
  title: { ...typography.display, color: colors.ink, marginBottom: spacing.lg },

  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    padding: spacing.xs,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm + 2, borderRadius: radii.pill },
  segBtnOn: { backgroundColor: colors.ink },
  segText: { ...typography.bodyStrong, color: colors.textSecondary },
  segTextOn: { color: colors.onInk, fontWeight: '700' },

  stack: { gap: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, ...shadows.card },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, flexWrap: 'wrap' },
  headText: { flexGrow: 1, flexBasis: 170 }, // the toggle wraps below on narrow screens
  cardTitle: { ...typography.title, fontSize: 20, color: colors.ink },
  cardSub: { ...typography.label, color: colors.textMuted, marginTop: spacing.xxs },
  avgChip: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  avgText: { ...typography.label, fontWeight: '700', color: colors.primaryDark },
  chart: { marginTop: spacing.md },
  todayStat: { marginTop: spacing.lg, gap: spacing.xs },
  bigValue: { ...typography.stat, color: colors.ink },
  bigUnit: { ...typography.body, color: colors.textMuted },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  noteLine: { width: 14, height: 2, backgroundColor: colors.textDisabled, borderRadius: 1 },
  noteText: { ...typography.caption, color: colors.textMuted, flex: 1 },

  miniSegment: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, padding: 3 },
  miniBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radii.pill },
  miniText: { ...typography.label, color: colors.textSecondary },
  bars: { marginTop: spacing.lg, gap: spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  barLabel: { ...typography.label, color: colors.textSecondary, width: 56 },
  barTrack: { flex: 1, height: 14, borderRadius: radii.sm, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.sm },
  barValue: { ...typography.label, fontWeight: '700', color: colors.ink, width: 64, textAlign: 'right' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { ...typography.caption, color: colors.textSecondary },

  historyWrap: { marginTop: spacing.lg },
  events: { marginTop: spacing.md, gap: spacing.sm },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: statusColors.estrus.tint,
    borderColor: statusColors.estrus.border,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  eventIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: statusColors.estrus.solid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventCow: { ...typography.bodyStrong, color: colors.ink },
  eventWhen: { ...typography.label, fontWeight: '600', color: statusColors.estrus.text },
});
