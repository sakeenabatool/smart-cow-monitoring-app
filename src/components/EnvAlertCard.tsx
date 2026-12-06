// Home: barn readings outside their normal range (fixed thresholds from @/lib/envThresholds, no AI).
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LEVEL_TEXT, type EnvCheck, type EnvLevel } from '@/lib/envThresholds';
import { timestampLabel } from '@/lib/dates';
import { colors, radii, shadows, spacing, statusColors, typography } from '@/theme';

/** Colours per level: normal green, outside/warning amber, critical red. */
export const LEVEL_COLORS: Record<EnvLevel, { text: string; soft: string; solid: string; tint: string; border: string }> = {
  normal: statusColors.normal,
  outside: statusColors.monitor,
  warning: statusColors.monitor,
  critical: statusColors.health,
};

/** `alerts` = out-of-range checks, worst first (useEnvironmentAlerts). Renders nothing when empty. */
export function EnvAlertCard({ alerts, latestAt }: { alerts: EnvCheck[]; latestAt?: string }) {
  if (alerts.length === 0) return null;
  const worst = alerts[0].level as EnvLevel;
  const c = LEVEL_COLORS[worst];
  const critical = worst === 'critical';

  return (
    <Pressable
      onPress={() => router.push('/environment')}
      accessibilityRole="button"
      accessibilityHint="Opens the Environment tab"
      testID="env-alert"
      style={({ pressed }) => [styles.card, { backgroundColor: c.tint, borderColor: c.border }, pressed && styles.pressed]}>
      <View role="alert" style={styles.head}>
        <View style={[styles.icon, { backgroundColor: c.soft }]}>
          <MaterialCommunityIcons name={critical ? 'alert-octagon' : 'alert'} size={22} color={c.solid} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: c.text }]}>
            {critical ? 'Barn conditions critical – check the barn' : 'Barn conditions outside normal – check the barn'}
          </Text>
          {latestAt && <Text style={styles.muted}>Latest reading {timestampLabel(latestAt)}</Text>}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
      </View>

      <View style={styles.rows}>
        {alerts.map((a) => {
          const lc = LEVEL_COLORS[a.level as EnvLevel];
          return (
            <View key={a.sensor.key} style={styles.row}>
              <MaterialCommunityIcons
                name={a.direction === 'low' ? 'arrow-down-bold' : 'arrow-up-bold'}
                size={16}
                color={lc.solid}
              />
              <Text style={styles.rowText}>
                <Text style={styles.strong}>{a.sensor.label}</Text> {a.value?.toFixed(a.sensor.decimals)} {a.sensor.unit}
                <Text style={styles.muted}> · normal {a.sensor.normalText}</Text>
              </Text>
              <View style={[styles.chip, { backgroundColor: lc.soft }]}>
                <Text style={[styles.chipText, { color: lc.text }]}>{LEVEL_TEXT[a.level as EnvLevel]}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md, ...shadows.card },
  pressed: { opacity: 0.8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  title: { ...typography.bodyStrong, fontWeight: '700' },
  muted: { ...typography.caption, color: colors.textMuted },
  rows: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowText: { ...typography.body, color: colors.text, flex: 1 },
  strong: { fontWeight: '700' },
  chip: { borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  chipText: { ...typography.caption, fontWeight: '700' },
});
