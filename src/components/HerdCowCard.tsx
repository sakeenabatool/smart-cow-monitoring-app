// Herd grid card (design 02-herd). Shows only cow_id — never names or tags.
// The status badge + confidence appear only when the model says "Possible Estrus";
// every other result shows no badge.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { StatusBadge, type CowLabel } from '@/components/StatusBadge';
import { LOW_CONFIDENCE } from '@/lib/safety';
import { colors, radii, shadows, spacing, statusColors, typography } from '@/theme';


export type HerdCowCardProps = {
  cowId: string;
  /** Model label for the day; null = no data for the day. */
  label: CowLabel | null;
  confidence: number | null;
  distanceKm: number | null;
  ruminationHr: number | null;
  learningBaseline: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function HerdCowCard({
  cowId,
  label,
  confidence,
  distanceKm,
  ruminationHr,
  learningBaseline,
  onPress,
  style,
}: HerdCowCardProps) {
  const estrus = label === 'Possible Estrus';
  const noData = label == null;
  const c = estrus ? statusColors.estrus : noData ? statusColors.unknown : null;
  const lowConf = confidence != null && confidence < LOW_CONFIDENCE;

  const a11y = [
    cowId,
    estrus ? `Possible estrus – check the cow${confidence != null ? `, ${Math.round(confidence * 100)}% confidence` : ''}${lowConf ? ', low confidence' : ''}` : null,
    noData ? 'No data for this day' : null,
    learningBaseline ? 'Learning baseline' : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.card,
        estrus && { backgroundColor: statusColors.estrus.tint, borderColor: statusColors.estrus.border },
        pressed && styles.pressed,
        style,
      ]}>
      <View style={styles.header}>
        <CowAvatar color={c?.solid ?? colors.primary} soft={c?.soft ?? colors.primarySoft} />
        {estrus && confidence != null && <ConfidenceMeter value={confidence} />}
      </View>

      <Text style={styles.cowId} numberOfLines={1}>
        {cowId}
      </Text>
      {estrus && <StatusBadge label={label} size="sm" style={styles.badge} />}

      <View style={styles.metrics}>
        <Metric label="Distance" value={distanceKm} unit="km" />
        <Metric label="Rumin." value={ruminationHr} unit="h" />
      </View>

      {learningBaseline && (
        <View style={styles.learning}>
          <MaterialCommunityIcons name="brain" size={13} color={colors.info} />
          <Text style={styles.learningText}>Learning baseline</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Placeholder card while a cow's status is loading (never shows a label). */
export function HerdCowCardLoading({ cowId, style }: { cowId: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]} accessibilityLabel={`${cowId}, loading`}>
      <View style={styles.header}>
        <CowAvatar color={colors.textDisabled} soft={colors.surfaceMuted} />
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
      <Text style={[styles.cowId, styles.muted]}>{cowId}</Text>
      <View style={styles.metrics}>
        <View style={[styles.skLine, { width: '40%' }]} />
        <View style={[styles.skLine, { width: '30%' }]} />
      </View>
    </View>
  );
}

/** Compact per-card error with retry (one failing cow never hides the others). */
export function HerdCowCardError({
  cowId,
  message,
  onRetry,
  onPress,
  ai,
  style,
}: {
  cowId: string;
  message: string;
  onRetry: () => void;
  /** Open the cow anyway (its readings can still be shown). */
  onPress?: () => void;
  /** The readings loaded but the on-device model can't run. */
  ai?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View testID={ai ? 'ai-unavailable' : undefined} style={[styles.card, ai ? styles.aiCard : styles.errorCard, style]}>
      <View style={styles.header}>
        {ai ? (
          <CowAvatar color={colors.textMuted} soft={colors.surfaceMuted} />
        ) : (
          <CowAvatar color={colors.danger} soft={colors.dangerSoft} />
        )}
        <MaterialCommunityIcons
          name={ai ? 'robot-off-outline' : 'alert-circle-outline'}
          size={18}
          color={ai ? colors.textMuted : colors.danger}
        />
      </View>
      <Text style={styles.cowId}>{cowId}</Text>
      <Text style={styles.errorText} numberOfLines={3}>
        {message}
      </Text>
      <View style={styles.actions}>
        {onPress && (
          <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={styles.retry}>
            <MaterialCommunityIcons name="chart-line" size={15} color={colors.primary} />
            <Text style={styles.retryText}>Readings</Text>
          </Pressable>
        )}
        <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8} style={styles.retry}>
          <MaterialCommunityIcons name="refresh" size={15} color={colors.primary} />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CowAvatar({ color, soft }: { color: string; soft: string }) {
  return (
    <View style={[styles.avatar, { backgroundColor: soft }]}>
      <MaterialCommunityIcons name="cow" size={22} color={color} />
    </View>
  );
}

/** Signal-style 4-bar meter + %, as in the design's top-right corner. */
function ConfidenceMeter({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const low = value < LOW_CONFIDENCE;
  const color = low ? statusColors.monitor.text : colors.primary;
  const filled = Math.max(1, Math.ceil(value * 4));
  return (
    <View style={styles.meter} accessibilityLabel={`Confidence ${pct}%${low ? ', low confidence' : ''}`}>
      <View style={styles.meterBars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.meterBar, { height: 4 + i * 3, backgroundColor: i < filled ? color : colors.border }]}
          />
        ))}
      </View>
      <Text style={[styles.meterText, { color }]}>{pct}%</Text>
      {low && <Text style={[styles.lowText, { color }]}>low</Text>}
    </View>
  );
}

function Metric({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, value == null && styles.noData]}>
        {value == null ? 'No data' : `${value.toFixed(1)} ${unit}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.card,
  },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cowId: { ...typography.cardTitle, color: colors.text, marginTop: spacing.md },
  muted: { color: colors.textDisabled },
  badge: { marginTop: spacing.sm },
  metrics: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  metric: { flex: 1, gap: spacing.xxs },
  metricLabel: { ...typography.caption, color: colors.textMuted },
  metricValue: { ...typography.label, fontWeight: '700', color: colors.text },
  noData: { color: colors.textDisabled },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  meterBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  meterBar: { width: 3, borderRadius: 1 },
  meterText: { ...typography.caption, fontWeight: '700', lineHeight: 14 },
  lowText: { ...typography.caption, lineHeight: 14 },
  learning: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.infoSoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    marginTop: spacing.md,
  },
  learningText: { ...typography.caption, color: colors.info, fontWeight: '600' },
  skLine: { height: 12, borderRadius: radii.sm, backgroundColor: colors.divider },
  errorCard: { borderColor: statusColors.health.border },
  aiCard: { borderColor: colors.border },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  errorText: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  retry: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  retryText: { ...typography.label, fontWeight: '700', color: colors.primary },
});
