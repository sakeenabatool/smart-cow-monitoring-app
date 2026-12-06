import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { StatusBadge, statusKeyFor, type CowLabel } from '@/components/StatusBadge';
import { LOW_CONFIDENCE } from '@/lib/safety';
import { colors, radii, shadows, spacing, statusColors, typography, type StatusKey } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];


// Call-to-action line for statuses that need a person to look. Advisory wording only.
const ACTION: Partial<Record<StatusKey, string>> = {
  estrus: 'Possible estrus – check the cow',
  health: 'Health concern – check this cow',
};

export type CowCardProps = {
  cowId: string;
  /** Model label for the day, or null when there is no data for that day. */
  label: CowLabel | null;
  confidence?: number | null;
  distanceKm: number | null;
  ruminationHr: number | null;
  /** % change vs the cow's own recent baseline (shown as ↑/↓). */
  distanceChangePct?: number | null;
  ruminationChangePct?: number | null;
  /** Recent daily distances, oldest → newest; the last bar is "today". */
  trend?: (number | null)[];
  learningBaseline?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function CowCard({
  cowId,
  label,
  confidence,
  distanceKm,
  ruminationHr,
  distanceChangePct,
  ruminationChangePct,
  trend,
  learningBaseline,
  onPress,
  style,
}: CowCardProps) {
  const key = statusKeyFor(label);
  const c = statusColors[key];
  const action = ACTION[key];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.tint, borderColor: c.border },
        pressed && styles.pressed,
        style,
      ]}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: c.soft }]}>
          <MaterialCommunityIcons name="cow" size={24} color={c.solid} />
        </View>
        {label && confidence != null && <ConfidenceMeter value={confidence} />}
      </View>

      <Text style={styles.cowId} numberOfLines={1}>
        {cowId}
      </Text>
      <StatusBadge label={label} style={styles.badge} />

      <View style={styles.metrics}>
        <Metric icon="map-marker-distance" value={distanceKm} unit="km" changePct={distanceChangePct} />
        <Metric icon="grass" value={ruminationHr} unit="h" changePct={ruminationChangePct} />
      </View>

      {trend && trend.length > 1 && <Sparkbars values={trend} color={c.solid} />}

      {learningBaseline && (
        <View style={styles.learning}>
          <MaterialCommunityIcons name="brain" size={13} color={colors.info} />
          <Text style={styles.learningText}>Learning baseline</Text>
        </View>
      )}

      {action && (
        <View style={styles.action}>
          <Text style={[styles.actionText, { color: c.text }]}>{action}</Text>
          <MaterialCommunityIcons name="chevron-right" size={18} color={c.text} />
        </View>
      )}
    </Pressable>
  );
}

/** 4-bar meter + %, like the signal indicator in the herd design. */
function ConfidenceMeter({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const low = value < LOW_CONFIDENCE;
  const color = low ? statusColors.monitor.text : colors.primary;
  const filled = Math.max(1, Math.ceil(value * 4));
  return (
    <View
      style={styles.meter}
      accessibilityLabel={`Confidence ${pct}%${low ? ', low confidence' : ''}`}>
      <View style={styles.meterBars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.meterBar,
              { height: 4 + i * 3, backgroundColor: i < filled ? color : colors.border },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.meterText, { color }]}>
        {pct}%{low ? ' low' : ''}
      </Text>
    </View>
  );
}

function Metric({
  icon,
  value,
  unit,
  changePct,
}: {
  icon: IconName;
  value: number | null;
  unit: string;
  changePct?: number | null;
}) {
  const hasChange = value != null && changePct != null && Math.round(changePct) !== 0;
  const up = (changePct ?? 0) > 0;
  return (
    <View style={styles.metric}>
      <MaterialCommunityIcons name={icon} size={16} color={colors.textMuted} />
      {value == null ? (
        <Text style={[styles.metricValue, styles.noData]}>–</Text>
      ) : (
        <Text style={styles.metricValue}>
          {value.toFixed(1)}
          <Text style={styles.metricUnit}> {unit}</Text>
        </Text>
      )}
      {hasChange && (
        <View style={styles.change}>
          <MaterialCommunityIcons
            name={up ? 'arrow-up' : 'arrow-down'}
            size={12}
            color={colors.textSecondary}
          />
          <Text style={styles.changeText}>{Math.abs(Math.round(changePct))}%</Text>
        </View>
      )}
    </View>
  );
}

/** Tiny bar chart built from Views (no SVG dependency). Gaps = no data. */
function Sparkbars({ values, color }: { values: (number | null)[]; color: string }) {
  const nums = values.filter((v): v is number => v != null);
  const max = Math.max(...nums, 0) || 1;
  return (
    <View style={styles.spark} accessibilityLabel="Recent distance trend">
      {values.map((v, i) => {
        const last = i === values.length - 1;
        return (
          <View key={i} style={styles.sparkSlot}>
            {v != null && (
              <View
                style={[
                  styles.sparkBar,
                  {
                    height: `${Math.max(8, (v / max) * 100)}%`,
                    backgroundColor: last ? color : colors.border,
                  },
                ]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    ...shadows.card,
  },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cowId: { ...typography.cardTitle, color: colors.text, marginTop: spacing.sm },
  badge: { marginTop: spacing.xs },
  metrics: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.md, flexWrap: 'wrap' },
  metric: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metricValue: { ...typography.value, color: colors.text },
  metricUnit: { ...typography.label, color: colors.textSecondary },
  noData: { color: colors.textDisabled },
  change: { flexDirection: 'row', alignItems: 'center' },
  changeText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  meterBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  meterBar: { width: 3, borderRadius: 1 },
  meterText: { ...typography.label, fontWeight: '600', lineHeight: 14 },
  spark: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 28,
    marginTop: spacing.sm,
  },
  sparkSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  sparkBar: { borderRadius: 3, width: '100%' },
  learning: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.infoSoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    marginTop: spacing.sm,
  },
  learningText: { ...typography.caption, color: colors.info, fontWeight: '600' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  actionText: { ...typography.label, fontWeight: '700', flexShrink: 1 },
});
