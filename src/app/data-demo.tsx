// TEMPORARY debug screen (no tab): shows what each data hook returns. Open /data-demo.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { RoundIconButton } from '@/components/RoundIconButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { StatusBadge } from '@/components/StatusBadge';
import { TrendChart } from '@/components/TrendChart';
import {
  useCowFeatures,
  useCows,
  useCowStatus,
  useDailyActivity,
  useEnvironment,
  useRefreshAll,
} from '@/data/hooks';
import { getAppDay, USE_DEMO_DAY } from '@/lib/config';
import { colors, radii, shadows, spacing, typography } from '@/theme';

const COW = 'cow003';

type QueryLike = { isPending: boolean; isError: boolean; error: unknown; isFetching: boolean; refetch: () => unknown };

/** Card that renders a hook's loading / error / success state. */
function HookCard({ name, q, children }: { name: string; q: QueryLike; children: () => ReactNode }) {
  const state = q.isPending ? 'loading' : q.isError ? 'error' : 'success';
  return (
    <View style={styles.card} testID={`hook-${name}`}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{name}</Text>
        <Text style={[styles.state, styles[state]]} testID={`state-${name}`}>
          {state}
          {q.isFetching && state !== 'loading' ? ' · refreshing' : ''}
        </Text>
      </View>
      {q.isPending ? (
        <LoadingState label="Loading…" />
      ) : q.isError ? (
        <ErrorState
          message={q.error instanceof Error ? q.error.message : String(q.error)}
          onRetry={() => q.refetch()}
        />
      ) : (
        children()
      )}
    </View>
  );
}

export default function DataDemo() {
  const cows = useCows();
  const features = useCowFeatures(COW);
  const status = useCowStatus(COW);
  const env24 = useEnvironment('24h');
  const env7 = useEnvironment('7d');
  const activity = useDailyActivity(COW, '7d');
  const refreshAll = useRefreshAll();

  return (
    <ScreenContainer
      header={
        <RoundIconButton
          icon="arrow-left"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }>
      <Text style={styles.display}>Data hooks</Text>
      <Text style={styles.sub}>
        App day {getAppDay()} ({USE_DEMO_DAY ? 'demo day' : 'today'}) · temporary debug screen
      </Text>
      <Pressable onPress={() => refreshAll()} style={styles.button} accessibilityRole="button" testID="refetch-all">
        <Text style={styles.buttonText}>Refetch all</Text>
      </Pressable>

      <HookCard name="useCows" q={cows}>
        {() => <Text style={styles.body}>{cows.data?.length} cows: {cows.data?.map((c) => c.cow_id).join(', ')}</Text>}
      </HookCard>

      <HookCard name={`useCowFeatures(${COW})`} q={features}>
        {() => (
          <Text style={styles.body}>
            {features.data?.length} daily rows · {features.data?.[0]?.day} → {features.data?.at(-1)?.day}
          </Text>
        )}
      </HookCard>

      <HookCard name={`useCowStatus(${COW})`} q={status}>
        {() =>
          status.data && (
            <View style={styles.gap}>
              <StatusBadge label={status.data.label} />
              <Text style={styles.body}>
                confidence {status.data.confidence == null ? '–' : `${Math.round(status.data.confidence * 100)}%`} ·{' '}
                {status.data.distance_km} km · {status.data.rumination_hr} h · {status.data.historyDays} days history
              </Text>
            </View>
          )
        }
      </HookCard>

      <HookCard name={`useDailyActivity(${COW}, 7d)`} q={activity}>
        {() =>
          activity.data && (
            <TrendChart
              data={activity.data.map((p) => p.distance_km)}
              labels={activity.data.map((p) => p.day.slice(5))}
              highlightLast
              decimals={0}
              unit="km"
            />
          )
        }
      </HookCard>

      <HookCard name="useEnvironment(24h)" q={env24}>
        {() => <Text style={styles.body}>{env24.data?.readings.length} readings</Text>}
      </HookCard>
      <HookCard name="useEnvironment(7d)" q={env7}>
        {() => (
          <Text style={styles.body}>
            {env7.data?.readings.length} readings
            {env7.data?.readings.length === 0 ? ' (no readings in this window)' : ''}
          </Text>
        )}
      </HookCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  display: { ...typography.display, color: colors.ink },
  sub: { ...typography.label, color: colors.textMuted, marginBottom: spacing.lg },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  buttonText: { ...typography.label, color: colors.onInk, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
    ...shadows.card,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { ...typography.bodyStrong, color: colors.ink, flexShrink: 1 },
  state: { ...typography.caption, fontWeight: '700' },
  loading: { color: colors.textMuted },
  error: { color: colors.danger },
  success: { color: colors.primary },
  body: { ...typography.label, color: colors.textSecondary },
  gap: { gap: spacing.sm },
});
