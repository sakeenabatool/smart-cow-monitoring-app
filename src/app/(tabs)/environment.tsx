// Environment tab — design 05-environment. Raw barn sensor values only: no thresholds, no warnings.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrendChart } from '@/components/TrendChart';
import { useEnvironment, type EnvironmentData, type EnvironmentRange, type SensorReading } from '@/data/hooks';
import { hourLabel, shortDayLabel, timestampLabel } from '@/lib/dates';
import { bucketize } from '@/lib/series';
import { colors, radii, shadows, spacing, typography } from '@/theme';
import { errorMessage } from '@/lib/errors';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Key = 'temp_c' | 'humidity' | 'co2_ppm' | 'mq135_v' | 'mq4_v';

const HOUR = 3_600_000;

// Grid per range: 24 h → hourly points; 7 d → 4-hourly points.
const GRID: Record<EnvironmentRange, { bucketMs: number; point: string }> = {
  '24h': { bucketMs: HOUR, point: 'hourly average' },
  '7d': { bucketMs: 4 * HOUR, point: '4-hour average' },
};

const SERIES: { key: Key; title: string; unit: string; decimals: number }[] = [
  { key: 'temp_c', title: 'Temperature (°C)', unit: '°C', decimals: 0 },
  { key: 'humidity', title: 'Humidity (%)', unit: '%', decimals: 0 },
  { key: 'co2_ppm', title: 'CO₂ (ppm)', unit: 'ppm', decimals: 0 },
  { key: 'mq135_v', title: 'MQ135 raw output (V)', unit: 'V', decimals: 1 },
  { key: 'mq4_v', title: 'MQ4 raw output (V)', unit: 'V', decimals: 1 },
];

export default function EnvironmentScreen() {
  const [range, setRange] = useState<EnvironmentRange>('24h');
  const latestQ = useEnvironment('24h'); // the tiles always show the newest reading
  const history = useEnvironment(range);
  const latest = latestQ.data?.readings.at(-1);

  return (
    <ScreenContainer>
      <Text style={styles.title} accessibilityRole="header">
        Environment
      </Text>
      <View style={styles.pill}>
        <View style={[styles.dot, { backgroundColor: latest ? colors.primary : colors.textDisabled }]} />
        <Text style={styles.pillText}>
          Barn sensors ·{' '}
          {latestQ.isPending
            ? 'loading…'
            : latestQ.isError
              ? 'unavailable'
              : latest
                ? `Latest ${timestampLabel(latest.created_at)}`
                : 'no readings yet'}
        </Text>
      </View>

      {latestQ.isPending ? (
        <LoadingState label="Loading barn sensors…" skeletonCount={4} />
      ) : latestQ.isError ? (
        <ErrorState
          title="Couldn't load barn sensors"
          message={errorMessage(latestQ.error)}
          onRetry={() => latestQ.refetch()}
        />
      ) : (
        <View style={styles.tiles} testID="env-tiles">
          <Tile icon="thermometer" label="Temperature" value={latest?.temp_c} unit="°C" decimals={1} />
          <Tile icon="water" label="Humidity" value={latest?.humidity} unit="%" decimals={0} />
          <Tile icon="weather-fog" label="CO₂" value={latest?.co2_ppm} unit="ppm" decimals={0} />
          <Tile icon="chip" label="MQ135" raw value={latest?.mq135_v} unit="V" decimals={2} />
          <Tile icon="chip" label="MQ4" raw value={latest?.mq4_v} unit="V" decimals={2} />
          <Tile
            icon="counter"
            label="Readings (24 h)"
            value={latestQ.data?.readings.length}
            decimals={0}
          />
        </View>
      )}

      <View style={styles.note}>
        <MaterialCommunityIcons name="information" size={16} color={colors.info} />
        <Text style={styles.noteText}>
          MQ135 and MQ4 show raw sensor voltage. They are not calibrated air-quality or methane values.
        </Text>
      </View>

      <View style={styles.historyHead}>
        <Text style={styles.section}>History</Text>
        <View style={styles.segment} role="tablist">
          {(['24h', '7d'] as const).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              role="tab"
              aria-selected={range === r}
              style={[styles.segBtn, range === r && styles.segBtnOn]}>
              <Text style={[styles.segText, range === r && styles.segTextOn]}>{r === '24h' ? '24 Hours' : '7 Days'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {history.isPending ? (
        <LoadingState label="Loading history…" />
      ) : history.isError ? (
        <ErrorState message={errorMessage(history.error)} onRetry={() => history.refetch()} />
      ) : (
        <History data={history.data} range={range} />
      )}
    </ScreenContainer>
  );
}

function History({ data, range }: { data: EnvironmentData; range: EnvironmentRange }) {
  const { bucketMs, point } = GRID[range];
  const grid = bucketize(data.readings, () => null, data.from, data.to, bucketMs);
  const labels = grid.starts.map((ms) => {
    const h = new Date(ms).getUTCHours();
    if (range === '24h') return h % 4 === 0 ? hourLabel(ms) : '';
    return h === 12 ? shortDayLabel(new Date(ms).toISOString().slice(0, 10)) : '';
  });

  return (
    <View style={styles.charts} testID="env-history">
      <Text style={styles.caption}>
        {data.latestAt
          ? `${range === '24h' ? '24 hours' : '7 days'} up to the latest reading (${timestampLabel(data.latestAt)}) · ${data.readings.length} reading${data.readings.length === 1 ? '' : 's'} · each point = ${point} · times in UTC`
          : 'No barn readings yet.'}
      </Text>
      {SERIES.map((s) => (
        <ChartCard key={s.key} title={s.title}>
          <TrendChart
            data={bucketize(data.readings, (r: SensorReading) => r[s.key], data.from, data.to, bucketMs).values}
            labels={labels}
            unit={s.unit}
            decimals={s.decimals}
            color={colors.textSecondary}
            height={140}
            emptyMessage="No readings in this period"
            accessibilityLabel={`${s.title}, ${range === '24h' ? 'last 24 hours' : 'last 7 days'}`}
          />
        </ChartCard>
      ))}
    </View>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <View style={styles.chart}>{children}</View>
    </View>
  );
}

function Tile({
  icon,
  label,
  value,
  unit,
  decimals,
  raw,
}: {
  icon: IconName;
  label: string;
  value: number | null | undefined;
  unit?: string;
  decimals: number;
  raw?: boolean;
}) {
  return (
    <View style={[styles.card, styles.tile]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.textMuted} />
      <View style={styles.tileLabelRow}>
        <Text style={styles.tileLabel}>{label}</Text>
        {raw && <Text style={styles.rawTag}>RAW</Text>}
      </View>
      <Text style={[styles.tileValue, value == null && styles.noData]}>
        {value == null ? 'No data' : value.toFixed(decimals)}
        {value != null && unit ? <Text style={styles.tileUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.display, color: colors.ink },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
  pillText: { ...typography.label, color: colors.ink },

  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, ...shadows.card },
  cardTitle: { ...typography.bodyStrong, fontWeight: '700', color: colors.ink },
  chart: { marginTop: spacing.md },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexBasis: '45%', flexGrow: 1, gap: spacing.xs },
  tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  tileLabel: { ...typography.label, color: colors.textSecondary },
  rawTag: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.xs,
  },
  tileValue: { ...typography.stat, color: colors.ink },
  tileUnit: { ...typography.body, color: colors.textMuted },
  noData: { ...typography.value, color: colors.textDisabled },

  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.infoSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  noteText: { ...typography.caption, color: colors.info, flex: 1 },

  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  section: { ...typography.title, color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 3 },
  segBtn: { paddingHorizontal: spacing.md + 2, paddingVertical: spacing.xs + 3, borderRadius: radii.pill },
  segBtnOn: { backgroundColor: colors.ink },
  segText: { ...typography.label, color: colors.textSecondary },
  segTextOn: { color: colors.onInk, fontWeight: '700' },

  charts: { gap: spacing.md },
  caption: { ...typography.caption, color: colors.textMuted },
});
