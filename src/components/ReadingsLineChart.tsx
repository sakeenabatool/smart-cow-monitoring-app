import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TextStyle } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import type { MetricMeta, Reading } from '../data';
import type { MetricStats } from '../hooks/useReadings';
import { colors, radius, spacing, typography } from '../theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const POINT_SPACING = 14;

type Props = {
  readings: Reading[];
  metric: MetricMeta;
  stats: MetricStats;
};

export default function ReadingsLineChart({ readings, metric, stats }: Props) {
  const chartData = useMemo(
    () =>
      readings.map((row, index) => {
        const date = new Date(row.created_at);
        const isDayStart = index === 0 || date.getUTCHours() === 0;
        return {
          value: row[metric.key],
          label: isDayStart ? WEEKDAYS[date.getUTCDay()] : '',
          dataPointText: '',
        };
      }),
    [readings, metric.key]
  );

  // Auto-scale the y-axis to this metric's own min/max, padded ~10% either side.
  const { yMin, yMax } = useMemo(() => {
    const range = stats.max - stats.min || Math.abs(stats.max) || 1;
    const pad = range * 0.1;
    return { yMin: Math.max(0, stats.min - pad), yMax: stats.max + pad };
  }, [stats]);

  return (
    <View>
      <View style={styles.headerRow}>
        <Text style={typography.sectionTitle as TextStyle}>
          {metric.label} <Text style={styles.unit}>({metric.unit})</Text>
        </Text>
        <Text style={[styles.latest, { color: metric.color }]}>
          {stats.latest.toFixed(metric.decimals)} {metric.unit}
        </Text>
      </View>

      <LineChart
        data={chartData}
        height={200}
        spacing={POINT_SPACING}
        initialSpacing={spacing.sm}
        thickness={2}
        color={metric.color}
        hideDataPoints
        curved={false}
        yAxisOffset={yMin}
        maxValue={yMax - yMin}
        noOfSections={4}
        rulesColor={colors.border}
        rulesType="solid"
        xAxisColor={colors.border}
        yAxisColor={colors.border}
        xAxisLabelTextStyle={styles.axisLabel}
        yAxisTextStyle={styles.axisLabel}
        yAxisLabelWidth={44}
        rotateLabel
        labelsExtraHeight={16}
        formatYLabel={(label: string) => Number(label).toFixed(metric.decimals)}
        pointerConfig={{
          pointerStripHeight: 200,
          pointerStripColor: colors.border,
          pointerColor: metric.color,
          radius: 5,
          activatePointersOnLongPress: true,
          pointerLabelComponent: (items: { value: number }[]) => {
            const value = items[0]?.value;
            return (
              <View style={styles.tooltip}>
                <Text style={styles.tooltipText}>
                  {value?.toFixed(metric.decimals)} {metric.unit}
                </Text>
              </View>
            );
          },
        }}
      />

      <View style={styles.statsRow}>
        <StatPill label="Min" value={stats.min} metric={metric} />
        <StatPill label="Mean" value={stats.mean} metric={metric} />
        <StatPill label="Max" value={stats.max} metric={metric} />
      </View>
    </View>
  );
}

function StatPill({ label, value, metric }: { label: string; value: number; metric: MetricMeta }) {
  return (
    <View style={styles.statPill}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {value.toFixed(metric.decimals)} {metric.unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: spacing.sm,
  },
  unit: { color: colors.textMuted, fontWeight: '500' },
  latest: { fontSize: 18, fontWeight: '800' },
  axisLabel: { color: colors.textMuted, fontSize: 11 },
  tooltip: {
    backgroundColor: colors.text,
    borderRadius: radius.field,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  tooltipText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  statPill: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.track,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    marginHorizontal: spacing.xs / 2,
  },
  statLabel: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  statValue: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 2 },
});
