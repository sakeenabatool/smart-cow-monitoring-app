// Cow details — design 03-cow-details. Shows cow_id only (never names or tags).
// Wording is advisory, never a diagnosis.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { RoundIconButton } from '@/components/RoundIconButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { StatusBadge, statusKeyFor } from '@/components/StatusBadge';
import { TrendChart } from '@/components/TrendChart';
import { useCowFeatures, useCowStatus, useDailyActivity, type CowStatus } from '@/data/hooks';
import type { DailyRow } from '@/features';
import { baselineOf, pctVs, type Baseline } from '@/lib/baseline';
import { longDayLabel, shortDayLabel } from '@/lib/dates';
import { LOW_CONFIDENCE, MIN_HISTORY_DAYS } from '@/lib/safety';
import { colors, radii, shadows, spacing, statusColors, typography, type StatusKey } from '@/theme';
import { errorMessage } from '@/lib/errors';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];


const back = () => (router.canGoBack() ? router.back() : router.replace('/herd'));
const fmt = (v: number, d = 1) => v.toFixed(d);
const signedPct = (p: number) => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(Math.round(p))}%`;

// Advisory copy per result. Never a diagnosis.
const ALERT: Partial<Record<StatusKey, { icon: IconName; title: string; body: string }>> = {
  estrus: {
    icon: 'heart',
    title: 'Possible estrus – check the cow',
    body: 'Activity today looks different from this cow’s usual pattern. This is an early sign only — please check the cow in person.',
  },
  health: {
    icon: 'alert-circle',
    title: 'Health concern – check this cow',
    body: 'Today’s activity and rumination are unusual for this cow. This is not a diagnosis — please check the cow in person.',
  },
  monitor: {
    icon: 'eye',
    title: 'Monitor – keep an eye on this cow',
    body: 'Some readings moved away from this cow’s usual pattern. Nothing urgent; check again later today.',
  },
};

type Baselines = { distance: Baseline | null; rumination: Baseline | null };

export default function CowDetailsScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const cowId = Array.isArray(params.id) ? params.id[0] : params.id;

  const status = useCowStatus(cowId);
  const features = useCowFeatures(cowId);

  const header = (
    <View style={styles.header}>
      <RoundIconButton icon="arrow-left" accessibilityLabel="Back" onPress={back} />
      <Text style={styles.headerTitle} accessibilityRole="header">
        Cow details
      </Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  let body: ReactNode;
  if (status.isPending) {
    body = <LoadingState label={`Loading ${cowId}…`} />;
  } else if (status.aiUnavailable && status.readings && features.data) {
    body = (
      <CowDetails
        cowId={cowId}
        status={status.readings}
        rows={features.data}
        aiUnavailable
        onRetry={() => status.refetch()}
      />
    );
  } else if (status.isError || !status.data || !features.data) {
    body = (
      <ErrorState
        title={`Couldn't load ${cowId}`}
        message={errorMessage(status.error ?? features.error ?? 'No data returned')}
        onRetry={() => status.refetch()}
      />
    );
  } else {
    const rows = features.data;
    const hasReadings = rows.some((r) => r.distance_km != null || r.rumination_hr != null);
    body = hasReadings ? (
      <CowDetails cowId={cowId} status={status.data} rows={rows} />
    ) : (
      <LearningStage cowId={cowId} />
    );
  }

  return <ScreenContainer header={header}>{body}</ScreenContainer>;
}

/** No readings yet: no model result is shown. */
function LearningStage({ cowId }: { cowId: string }) {
  return (
    <View style={styles.gap}>
      <ProfileCard cowId={cowId} statusKey="unknown" />
      <View style={[styles.card, styles.learningCard]} testID="learning-stage">
        <View style={[styles.alertIcon, { backgroundColor: colors.infoSoft }]}>
          <MaterialCommunityIcons name="brain" size={22} color={colors.info} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.alertTitle, { color: colors.info }]}>Learning stage, not enough data</Text>
          <Text style={styles.alertBody}>
            No collar readings for {cowId} yet. CowPulse needs at least {MIN_HISTORY_DAYS} days of data to learn this
            cow’s normal pattern before it shows a status.
          </Text>
        </View>
      </View>
    </View>
  );
}

function CowDetails({
  cowId,
  status,
  rows,
  aiUnavailable,
  onRetry,
}: {
  cowId: string;
  status: CowStatus;
  rows: DailyRow[];
  /** The model couldn't run: show the readings with no status. */
  aiUnavailable?: boolean;
  onRetry?: () => void;
}) {
  const key = statusKeyFor(status.label);
  const today = rows.find((r) => r.day === status.day);
  const history = rows.filter((r) => r.day < status.day);
  const base: Baselines = {
    distance: baselineOf(history.map((r) => r.distance_km)),
    rumination: baselineOf(history.map((r) => r.rumination_hr)),
  };
  const distPct = pctVs(status.distance_km, base.distance);
  const rumPct = pctVs(status.rumination_hr, base.rumination);
  const alert = ALERT[key];
  const learning = status.historyDays < MIN_HISTORY_DAYS;

  return (
    <View style={styles.gap}>
      <ProfileCard
        cowId={cowId}
        statusKey={key}
        status={status}
        readingsToday={today?.n_readings ?? 0}
        aiUnavailable={aiUnavailable}
      />

      {aiUnavailable ? (
        <View style={styles.gap} testID="ai-unavailable">
          <Notice icon="robot-off-outline" title="AI unavailable" color={statusColors.unknown}>
            The on-device model couldn’t run, so there is no status for {cowId} right now. The collar readings below are
            still shown.
          </Notice>
          {onRetry && (
            <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retryRow}>
              <MaterialCommunityIcons name="refresh" size={16} color={colors.primary} />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          )}
        </View>
      ) : status.label == null ? (
        <Notice icon="help-circle-outline" title="No data for this day" color={statusColors.unknown}>
          No collar data was received for {cowId} on {longDayLabel(status.day)}, so there is no result.
        </Notice>
      ) : alert ? (
        <View
          style={[
            styles.card,
            { backgroundColor: statusColors[key].tint, borderColor: statusColors[key].border },
            styles.alertCard,
          ]}
          testID="alert-card">
          <View style={styles.row}>
            <View style={[styles.alertIcon, { backgroundColor: statusColors[key].solid }]}>
              <MaterialCommunityIcons name={alert.icon} size={20} color={colors.onPrimary} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.alertTitle, { color: statusColors[key].text }]}>{alert.title}</Text>
              <Text style={[styles.alertMeta, { color: statusColors[key].text }]}>
                {longDayLabel(status.day)}
                {status.confidence != null ? ` · ${Math.round(status.confidence * 100)}% confidence` : ''}
                {status.confidence != null && status.confidence < LOW_CONFIDENCE ? ' (low confidence)' : ''}
              </Text>
              <Text style={[styles.alertBody, { color: statusColors[key].text }]}>{alert.body}</Text>
            </View>
          </View>
          <View style={styles.chips}>
            {distPct != null && <ChangeChip label="Distance" pct={distPct} color={statusColors[key].text} />}
            {rumPct != null && <ChangeChip label="Rumination" pct={rumPct} color={statusColors[key].text} />}
          </View>
        </View>
      ) : null}

      {learning && (
        <Notice
          icon="brain"
          title="Learning baseline"
          color={{ text: colors.info, soft: colors.infoSoft, solid: colors.info }}>
          Only {status.historyDays} day{status.historyDays === 1 ? '' : 's'} of history so far. Results get more
          reliable after {MIN_HISTORY_DAYS} days.
        </Notice>
      )}

      <Text style={styles.section}>Today</Text>
      <View style={styles.tiles}>
        <Tile icon="map-marker-distance" value={status.distance_km} unit="km" label="Distance travelled" />
        <Tile icon="clock-outline" value={status.rumination_hr} unit="h" label="Rumination" />
        <Tile icon="signal-cellular-3" value={today?.n_readings ?? null} decimals={0} label="Readings received" />
        <ActivityTile pct={distPct} />
      </View>

      <TrendCard cowId={cowId} highlight={key === 'unknown' ? undefined : statusColors[key].solid} />

      {alert && <Reasons statusKey={key} status={status} base={base} distPct={distPct} rumPct={rumPct} />}

      <Text style={styles.section}>Data</Text>
      <View style={[styles.card, styles.list]}>
        <ListRow label="Cow ID" value={cowId} />
        <ListRow label="Result for" value={longDayLabel(status.day)} />
        <ListRow label="Days of history" value={`${status.historyDays}`} />
        <ListRow
          label="Model confidence"
          value={status.confidence == null ? '–' : `${Math.round(status.confidence * 100)}%`}
          last
        />
      </View>
    </View>
  );
}

function ProfileCard({
  cowId,
  statusKey,
  status,
  readingsToday,
  aiUnavailable,
}: {
  cowId: string;
  statusKey: StatusKey;
  status?: CowStatus;
  readingsToday?: number;
  aiUnavailable?: boolean;
}) {
  const c = statusColors[statusKey];
  const low = status?.confidence != null && status.confidence < LOW_CONFIDENCE;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.avatar, { borderColor: c.solid, backgroundColor: c.tint }]}>
          <MaterialCommunityIcons name="cow" size={30} color={c.solid} />
        </View>
        <View style={[styles.flex, styles.profileText]}>
          <Text style={styles.cowId} testID="cow-id">
            {cowId}
          </Text>
          {status ? (
            <>
              <Text style={styles.muted}>Result for {longDayLabel(status.day)}</Text>
              <View style={styles.badgeRow}>
                {aiUnavailable ? (
                  <Text style={styles.lowConf}>AI unavailable</Text>
                ) : (
                  <StatusBadge label={status.label} size="sm" />
                )}
                {low && <Text style={styles.lowConf}>low confidence</Text>}
              </View>
            </>
          ) : (
            <Text style={styles.muted}>No readings yet</Text>
          )}
        </View>
      </View>
      {status && (
        <View style={styles.pills}>
          <InfoPill
            icon="signal-cellular-3"
            title={readingsToday ? `${readingsToday} readings` : 'No readings'}
            sub="on this day"
            ok={!!readingsToday}
          />
          <InfoPill
            icon="calendar-check"
            title={`${status.historyDays} days`}
            sub={status.historyDays < MIN_HISTORY_DAYS ? 'learning baseline' : 'of history'}
            ok={status.historyDays >= MIN_HISTORY_DAYS}
          />
        </View>
      )}
    </View>
  );
}

function InfoPill({ icon, title, sub, ok }: { icon: IconName; title: string; sub: string; ok: boolean }) {
  const color = ok ? colors.primary : colors.textMuted;
  return (
    <View style={[styles.pill, { backgroundColor: ok ? colors.primarySoft : colors.surfaceMuted }]}>
      <MaterialCommunityIcons name={icon} size={18} color={color} />
      <View>
        <Text style={[styles.pillTitle, { color: ok ? colors.primaryDark : colors.textSecondary }]}>{title}</Text>
        <Text style={styles.pillSub}>{sub}</Text>
      </View>
    </View>
  );
}

function ChangeChip({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <View style={[styles.chip, { borderColor: color }]}>
      <MaterialCommunityIcons name={pct >= 0 ? 'arrow-up' : 'arrow-down'} size={13} color={color} />
      <Text style={[styles.chipText, { color }]}>
        {label} {signedPct(pct)}
      </Text>
    </View>
  );
}

function Notice({
  icon,
  title,
  color,
  children,
}: {
  icon: IconName;
  title: string;
  color: { text: string; soft: string; solid: string };
  children: ReactNode;
}) {
  return (
    <View style={[styles.card, styles.row]}>
      <View style={[styles.alertIcon, { backgroundColor: color.soft }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color.solid} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.noticeTitle, { color: color.text }]}>{title}</Text>
        <Text style={styles.alertBody}>{children}</Text>
      </View>
    </View>
  );
}

function Tile({
  icon,
  value,
  unit,
  label,
  decimals = 1,
}: {
  icon: IconName;
  value: number | null;
  unit?: string;
  label: string;
  decimals?: number;
}) {
  return (
    <View style={[styles.card, styles.tile]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.tileValue, value == null && styles.noData]}>
        {value == null ? 'No data' : value.toFixed(decimals)}
        {value != null && unit ? <Text style={styles.tileUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

/** Today's distance vs the cow's own baseline: High / Normal / Low. */
function ActivityTile({ pct }: { pct: number | null }) {
  const level = pct == null ? null : pct > 25 ? 'High' : pct < -25 ? 'Low' : 'Normal';
  return (
    <View style={[styles.card, styles.tile]}>
      <MaterialCommunityIcons name="lightning-bolt" size={20} color={colors.primary} />
      <Text style={[styles.tileValue, level == null && styles.noData]}>{level ?? 'No data'}</Text>
      <Text style={styles.tileLabel}>Activity level{pct != null ? ` (${signedPct(pct)} vs usual)` : ''}</Text>
    </View>
  );
}

type Metric = 'distance' | 'rumination';

function TrendCard({ cowId, highlight }: { cowId: string; highlight?: string }) {
  const [metric, setMetric] = useState<Metric>('distance');
  const activity = useDailyActivity(cowId, '7d');
  const points = activity.data ?? [];
  const values = points.map((p) => (metric === 'distance' ? p.distance_km : p.rumination_hr));

  return (
    <View style={styles.card} testID="trend-card">
      <View style={styles.trendHead}>
        <Text style={styles.cardTitle}>7-day trend</Text>
        <View style={styles.segment} accessibilityRole="tablist">
          {(['distance', 'rumination'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setMetric(m)}
              role="tab"
              aria-selected={metric === m}
              style={[styles.segBtn, metric === m && styles.segBtnOn]}>
              <Text style={[styles.segText, metric === m && styles.segTextOn]}>
                {m === 'distance' ? 'Distance' : 'Rumination'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {activity.isPending ? (
        <LoadingState label="Loading trend…" />
      ) : activity.isError ? (
        <ErrorState message={errorMessage(activity.error)} onRetry={() => activity.refetch()} />
      ) : (
        <>
          <TrendChart
            data={values}
            labels={points.map((p) => shortDayLabel(p.day))}
            unit={metric === 'distance' ? 'km' : 'h'}
            decimals={0}
            highlightLast={!!highlight}
            highlightColor={highlight}
            emptyMessage="No readings in the last 7 days"
            accessibilityLabel={`${metric === 'distance' ? 'Distance (km)' : 'Rumination (hours)'} per day, last 7 days`}
          />
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: colors.primary }]} />
              <Text style={styles.legendText}>
                {cowId} · {metric === 'distance' ? 'km per day' : 'hours per day'}
              </Text>
            </View>
            {highlight && (
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: highlight }]} />
                <Text style={styles.legendText}>Today</Text>
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
}

function Reasons({
  statusKey,
  status,
  base,
  distPct,
  rumPct,
}: {
  statusKey: StatusKey;
  status: CowStatus;
  base: Baselines;
  distPct: number | null;
  rumPct: number | null;
}) {
  const c = statusColors[statusKey];
  const items: { icon: IconName; title: string; text: string }[] = [];
  if (distPct != null && base.distance && Math.abs(distPct) >= 15 && status.distance_km != null) {
    items.push({
      icon: distPct > 0 ? 'trending-up' : 'trending-down',
      title: distPct > 0 ? 'Walking more than usual' : 'Walking less than usual',
      text: `${fmt(status.distance_km)} km today. Usual range is ${fmt(base.distance.lo)}–${fmt(base.distance.hi)} km.`,
    });
  }
  if (rumPct != null && base.rumination && Math.abs(rumPct) >= 10 && status.rumination_hr != null) {
    items.push({
      icon: rumPct > 0 ? 'trending-up' : 'trending-down',
      title: rumPct > 0 ? 'Chewing cud more than usual' : 'Chewing cud less than usual',
      text: `${fmt(status.rumination_hr)} h today. Usual range is ${fmt(base.rumination.lo)}–${fmt(base.rumination.hi)} h.`,
    });
  }
  items.push({
    icon: 'pulse',
    title: 'Pattern differs from the last 16 days',
    text: 'The model compares today with this cow’s own recent days (changes in distance and rumination).',
  });

  return (
    <>
      <Text style={styles.section}>Why was this flagged?</Text>
      <View style={[styles.card, styles.reasons]}>
        {items.map((it) => (
          <View key={it.title} style={styles.row}>
            <View style={[styles.reasonIcon, { backgroundColor: c.soft }]}>
              <MaterialCommunityIcons name={it.icon} size={18} color={c.solid} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.reasonTitle}>{it.title}</Text>
              <Text style={styles.reasonText}>{it.text}</Text>
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

function ListRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.listRow, !last && styles.listDivider]}>
      <Text style={styles.listLabel}>{label}</Text>
      <Text style={styles.listValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: spacing.lg },
  retryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
  retryText: { ...typography.label, color: colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { ...typography.bodyStrong, color: colors.ink },
  headerSpacer: { width: 44 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...shadows.card,
  },
  cardTitle: { ...typography.cardTitle, color: colors.ink },
  section: { ...typography.title, color: colors.ink, marginTop: spacing.sm },
  muted: { ...typography.label, color: colors.textMuted },
  noData: { color: colors.textDisabled },

  avatar: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: { gap: spacing.xxs },
  cowId: { ...typography.title, color: colors.ink },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  lowConf: { ...typography.caption, color: statusColors.monitor.text, fontWeight: '600' },
  pills: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  pillTitle: { ...typography.label, fontWeight: '700' },
  pillSub: { ...typography.caption, color: colors.textMuted },

  alertCard: { gap: spacing.md },
  learningCard: { flexDirection: 'row', gap: spacing.md, borderColor: colors.infoSoft },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { ...typography.bodyStrong, fontWeight: '700' },
  alertMeta: { ...typography.caption, fontWeight: '600', marginTop: spacing.xxs },
  alertBody: { ...typography.label, color: colors.textSecondary, marginTop: spacing.sm },
  noticeTitle: { ...typography.bodyStrong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderWidth: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
  },
  chipText: { ...typography.caption, fontWeight: '700' },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexBasis: '45%', flexGrow: 1, gap: spacing.xs },
  tileValue: { ...typography.stat, color: colors.ink, marginTop: spacing.xs },
  tileUnit: { ...typography.body, color: colors.textMuted },
  tileLabel: { ...typography.caption, color: colors.textMuted },

  trendHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, padding: 3 },
  segBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radii.pill },
  segBtnOn: { backgroundColor: colors.ink },
  segText: { ...typography.label, color: colors.textSecondary },
  segTextOn: { color: colors.onInk, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendLine: { width: 14, height: 3, borderRadius: 2 },
  legendDot: { width: 9, height: 9, borderRadius: radii.pill },
  legendText: { ...typography.caption, color: colors.textSecondary },

  reasons: { gap: spacing.lg },
  reasonIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonTitle: { ...typography.bodyStrong, color: colors.ink },
  reasonText: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xxs },

  list: { paddingVertical: spacing.xs },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.md },
  listDivider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  listLabel: { ...typography.body, color: colors.textSecondary },
  listValue: { ...typography.bodyStrong, color: colors.ink },
});
