// Home tab — design 01-home: herd summary, today's alerts, barn environment.
// Alerts follow the Herd tab rule: a cow is flagged only when the model says "Possible Estrus".
// Barn alerts: the latest barn reading outside its normal range (fixed thresholds, no AI).
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EnvAlertCard } from '@/components/EnvAlertCard';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SectionHeader } from '@/components/SectionHeader';
import { useEnvironment, useEnvironmentAlerts, useHerdStatuses, useRefreshAll, type HerdStatusItem } from '@/data/hooks';
import { baselineOf, pctVs } from '@/lib/baseline';
import { getAppDay, USE_DEMO_DAY } from '@/lib/config';
import { longDayLabel, timestampLabel } from '@/lib/dates';
import { LOW_CONFIDENCE } from '@/lib/safety';
import { colors, radii, shadows, spacing, statusColors, typography } from '@/theme';
import { errorMessage } from '@/lib/errors';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const estrus = statusColors.estrus;

const openCow = (id: string) => router.push({ pathname: '/cow/[id]', params: { id } });
const isAlert = (it: HerdStatusItem) => it.data?.label === 'Possible Estrus';

export default function HomeScreen() {
  const herd = useHerdStatuses();
  const env = useEnvironmentAlerts();
  const refreshAll = useRefreshAll();
  const day = getAppDay();

  const ready = herd.items.filter((it) => it.data);
  const alerts = herd.items.filter(isAlert).sort((a, b) => (b.data?.confidence ?? 0) - (a.data?.confidence ?? 0)); // most confident first
  const noData = ready.filter((it) => it.data?.label == null);
  const aiDown = herd.items.filter((it) => it.aiUnavailable);
  const failed = herd.items.filter((it) => it.isError && !it.aiUnavailable);

  return (
    <ScreenContainer>
      <View style={styles.hello}>
        <Text style={styles.greeting}>Welcome back</Text>
        <Text style={styles.title} accessibilityRole="header">
          Today
        </Text>
        <Text style={styles.date}>
          {longDayLabel(day)}
          {USE_DEMO_DAY ? ' (demo day)' : ''}
        </Text>
        <ConnectionPill state={herd.cows.isError ? 'error' : herd.cows.isPending ? 'pending' : 'ok'} />
      </View>

      {env.alerts.length > 0 && (
        <View style={styles.envAlert}>
          <EnvAlertCard alerts={env.alerts} latestAt={env.latest?.created_at} />
        </View>
      )}

      {herd.cows.isError ? (
        <ErrorState title="Couldn't load the herd" message={errorMessage(herd.cows.error)} onRetry={() => refreshAll()} />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat icon="cow" color={colors.primary} value={herd.cows.data?.length} label="Total cows" />
            <Stat
              icon="heart"
              color={estrus.solid}
              value={herd.isPending ? undefined : alerts.length}
              label="Active alerts"
              testID="stat-alerts"
            />
            <Stat
              icon="signal-off"
              color={colors.textMuted}
              value={herd.isPending ? undefined : noData.length}
              label="No data today"
            />
          </View>

          {noData.length > 0 && (
            <Pressable
              onPress={() => router.push('/herd')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
              <View style={styles.bannerIcon}>
                <MaterialCommunityIcons name="help-circle-outline" size={20} color={colors.textMuted} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.bannerTitle}>
                  {noData.length} {noData.length === 1 ? 'cow has' : 'cows have'} no data today
                </Text>
                <Text style={styles.bannerText}>
                  Readings for {noData.map((it) => it.cowId).join(', ')} are unavailable.
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
            </Pressable>
          )}

          <SectionHeader title="Today's alerts" meta="Sorted by confidence" style={styles.section} />
          {herd.isPending ? (
            <LoadingState label="Checking every cow…" />
          ) : (
            <View style={styles.list} testID="alerts">
              {alerts.map((it) => (
                <AlertCard key={it.cowId} item={it} />
              ))}
              {aiDown.length > 0 && (
                <ErrorState
                  title="AI unavailable"
                  message={`The on-device model couldn't run, so ${aiDown.length === 1 ? `${aiDown[0].cowId} wasn't` : `${aiDown.length} cows weren't`} checked. Their readings are still on the Herd tab.`}
                  onRetry={() => aiDown.forEach((it) => it.refetch())}
                />
              )}
              {alerts.length === 0 && failed.length === 0 && aiDown.length === 0 && (
                <View style={[styles.card, styles.calm]} testID="no-alerts">
                  <View style={[styles.avatar, styles.calmAvatar]}>
                    <MaterialCommunityIcons name="check" size={24} color={colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.cardTitle}>No alerts today</Text>
                    <Text style={styles.muted}>No cow shows signs of estrus.</Text>
                  </View>
                </View>
              )}
              {failed.map((it) => (
                <ErrorState
                  key={it.cowId}
                  title={`Couldn't check ${it.cowId}`}
                  message={errorMessage(it.error)}
                  onRetry={() => it.refetch()}
                />
              ))}
            </View>
          )}
        </>
      )}

      <EnvironmentSummary />
    </ScreenContainer>
  );
}

function ConnectionPill({ state }: { state: 'ok' | 'pending' | 'error' }) {
  const meta = {
    ok: { dot: colors.primary, text: 'Connected · data up to date' },
    pending: { dot: colors.textDisabled, text: 'Connecting…' },
    error: { dot: colors.danger, text: "Can't reach the server" },
  }[state];
  return (
    <View style={styles.pill}>
      <View style={[styles.dot, { backgroundColor: meta.dot }]} />
      <Text style={styles.pillText}>{meta.text}</Text>
    </View>
  );
}

function Stat({
  icon,
  color,
  value,
  label,
  testID,
}: {
  icon: IconName;
  color: string;
  value: number | undefined;
  label: string;
  testID?: string;
}) {
  return (
    <View style={[styles.card, styles.stat]} testID={testID}>
      <MaterialCommunityIcons name={icon} size={22} color={color} />
      <Text style={styles.statValue}>{value ?? '–'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function AlertCard({ item }: { item: HerdStatusItem }) {
  const s = item.data;
  if (!s) return null;
  const history = (item.rows ?? []).filter((r) => r.day < s.day);
  const distPct = pctVs(s.distance_km, baselineOf(history.map((r) => r.distance_km)));
  const rumPct = pctVs(s.rumination_hr, baselineOf(history.map((r) => r.rumination_hr)));
  const low = s.confidence != null && s.confidence < LOW_CONFIDENCE;
  const conf = s.confidence == null ? '' : ` · ${Math.round(s.confidence * 100)}%${low ? ' (low confidence)' : ''}`;

  return (
    <Pressable
      onPress={() => openCow(item.cowId)}
      accessibilityRole="button"
      accessibilityLabel={`${item.cowId}. Possible estrus – check the cow${conf}. View details`}
      style={({ pressed }) => [
        styles.card,
        styles.alert,
        { backgroundColor: estrus.tint, borderColor: estrus.border },
        pressed && styles.pressed,
      ]}>
      <View style={styles.row}>
        <View style={[styles.avatar, { borderColor: estrus.solid }]}>
          <MaterialCommunityIcons name="cow" size={24} color={estrus.solid} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{item.cowId}</Text>
          <Text style={[styles.alertSub, { color: estrus.text }]}>Possible estrus – check the cow{conf}</Text>
        </View>
        <View style={[styles.tag, { backgroundColor: estrus.soft }]}>
          <MaterialCommunityIcons name="heart" size={13} color={estrus.solid} />
          <Text style={[styles.tagText, { color: estrus.text }]}>Estrus</Text>
        </View>
      </View>

      <View style={styles.metrics}>
        <MetricBox label="Distance" value={s.distance_km} unit="km" pct={distPct} color={estrus.text} />
        <MetricBox label="Rumination" value={s.rumination_hr} unit="h" pct={rumPct} color={estrus.text} />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: estrus.text }]}>View details</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={estrus.text} />
      </View>
    </Pressable>
  );
}

function MetricBox({
  label,
  value,
  unit,
  pct,
  color,
}: {
  label: string;
  value: number | null;
  unit: string;
  pct: number | null;
  color: string;
}) {
  return (
    <View style={styles.metricBox}>
      <Text style={styles.metricLabel}>{label}</Text>
      <View style={styles.metricLine}>
        <Text style={[styles.metricValue, value == null && styles.noData]}>
          {value == null ? 'No data' : `${value.toFixed(1)} ${unit}`}
        </Text>
        {value != null && pct != null && Math.round(pct) !== 0 && (
          <View style={styles.change}>
            <MaterialCommunityIcons name={pct > 0 ? 'arrow-up' : 'arrow-down'} size={13} color={color} />
            <Text style={[styles.changeText, { color }]}>{Math.abs(Math.round(pct))}%</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function EnvironmentSummary() {
  const env = useEnvironment('24h');
  const latest = env.data?.readings.at(-1);

  return (
    <View style={[styles.card, styles.env]} testID="env-summary">
      <View style={styles.envHead}>
        <Text style={styles.cardTitle}>Barn environment</Text>
        {latest && <Text style={styles.muted}>Latest {timestampLabel(latest.created_at)}</Text>}
      </View>

      {env.isPending ? (
        <LoadingState label="Loading barn sensors…" />
      ) : env.isError ? (
        <ErrorState message={errorMessage(env.error)} onRetry={() => env.refetch()} />
      ) : latest ? (
        <View style={styles.envRow}>
          <EnvValue icon="thermometer" value={latest.temp_c} unit="°C" decimals={1} label="Temp" />
          <EnvValue icon="water" value={latest.humidity} unit="%" decimals={0} label="Humidity" />
          <EnvValue icon="weather-fog" value={latest.co2_ppm} unit=" ppm" decimals={0} label="CO₂" />
        </View>
      ) : (
        <View style={styles.envEmpty}>
          <MaterialCommunityIcons name="thermometer-off" size={26} color={colors.textDisabled} />
          <Text style={styles.muted}>No barn readings yet.</Text>
        </View>
      )}

      <Pressable
        onPress={() => router.push('/environment')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.envButton, pressed && styles.pressed]}>
        <Text style={styles.envButtonText}>View Environment</Text>
        <MaterialCommunityIcons name="arrow-right" size={18} color={colors.ink} />
      </Pressable>
    </View>
  );
}

function EnvValue({
  icon,
  value,
  unit,
  decimals,
  label,
}: {
  icon: IconName;
  value: number | null;
  unit: string;
  decimals: number;
  label: string;
}) {
  return (
    <View style={styles.envValue}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.textMuted} />
      <Text style={[styles.envNumber, value == null && styles.noData]}>
        {value == null ? '–' : `${value.toFixed(decimals)}${unit}`}
      </Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.85 },
  muted: { ...typography.label, color: colors.textMuted },
  noData: { color: colors.textDisabled },

  hello: { marginBottom: spacing.lg },
  envAlert: { marginBottom: spacing.lg },
  greeting: { ...typography.body, color: colors.textSecondary },
  title: { ...typography.display, color: colors.ink },
  date: { ...typography.label, color: colors.textMuted, marginTop: spacing.xxs },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    marginTop: spacing.md,
  },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
  pillText: { ...typography.label, color: colors.ink },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.surface,
    ...shadows.card,
  },
  cardTitle: { ...typography.cardTitle, color: colors.ink },

  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: spacing.xs },
  statValue: { ...typography.stat, color: colors.ink, marginTop: spacing.xs },
  statLabel: { ...typography.caption, color: colors.textSecondary },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { ...typography.bodyStrong, color: colors.ink },
  bannerText: { ...typography.label, color: colors.textSecondary },

  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  list: { gap: spacing.md },
  alert: { gap: spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  alertSub: { ...typography.label, fontWeight: '600', marginTop: spacing.xxs },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  tagText: { ...typography.badge },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metricBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.xxs,
  },
  metricLabel: { ...typography.caption, color: colors.textMuted },
  metricLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs, flexWrap: 'wrap' },
  metricValue: { ...typography.value, color: colors.ink },
  change: { flexDirection: 'row', alignItems: 'center' },
  changeText: { ...typography.caption, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerText: { ...typography.label, fontWeight: '700' },
  calm: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  calmAvatar: { borderColor: colors.primarySoft, backgroundColor: colors.primarySoft },

  env: { marginTop: spacing.xxl, gap: spacing.lg, backgroundColor: colors.surface },
  envHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  envRow: { flexDirection: 'row' },
  envValue: { flex: 1, alignItems: 'center', gap: spacing.xs },
  envNumber: { ...typography.value, fontSize: 20, lineHeight: 26, color: colors.ink },
  envEmpty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  envButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: spacing.md,
  },
  envButtonText: { ...typography.bodyStrong, color: colors.ink },
});
