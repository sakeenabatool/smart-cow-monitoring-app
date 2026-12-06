// Herd tab — design 02-herd. Grid of cow cards (cow_id only), search by cow_id, add-cow button.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { HerdCowCard, HerdCowCardError, HerdCowCardLoading } from '@/components/HerdCowCard';
import { LoadingState } from '@/components/LoadingState';
import { ScreenContainer, useScreenBottomPadding } from '@/components/ScreenContainer';
import { useCows, useCowStatus, useRefreshAll } from '@/data/hooks';
import { MIN_HISTORY_DAYS } from '@/lib/safety';
import { colors, radii, shadows, spacing, typography } from '@/theme';
import { errorMessage } from '@/lib/errors';

// keeps the last card half-width when the count is odd
const SPACER = { cow_id: '__spacer__' };


function HerdCell({ cowId }: { cowId: string }) {
  const status = useCowStatus(cowId);

  const open = () => router.push({ pathname: '/cow/[id]', params: { id: cowId } });
  if (status.isPending) return <HerdCowCardLoading cowId={cowId} style={styles.cell} />;
  if (status.aiUnavailable) {
    return (
      <HerdCowCardError
        ai
        cowId={cowId}
        message="AI unavailable – no status right now"
        onRetry={() => status.refetch()}
        onPress={open}
        style={styles.cell}
      />
    );
  }
  if (status.isError || !status.data) {
    return (
      <HerdCowCardError
        cowId={cowId}
        message={errorMessage(status.error)}
        onRetry={() => status.refetch()}
        style={styles.cell}
      />
    );
  }
  const s = status.data;
  return (
    <HerdCowCard
      style={styles.cell}
      cowId={cowId}
      label={s.label}
      confidence={s.confidence}
      distanceKm={s.distance_km}
      ruminationHr={s.rumination_hr}
      learningBaseline={s.historyDays < MIN_HISTORY_DAYS}
      onPress={open}
    />
  );
}

export default function HerdScreen() {
  const cows = useCows();
  const refreshAll = useRefreshAll();
  const bottom = useScreenBottomPadding();
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const all = useMemo(() => cows.data ?? [], [cows.data]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => (q ? all.filter((c) => c.cow_id.toLowerCase().includes(q)) : all), [all, q]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  };

  let body;
  if (cows.isPending) {
    body = <LoadingState label="Loading herd…" skeletonCount={4} />;
  } else if (cows.isError) {
    body = <ErrorState title="Couldn't load the herd" message={errorMessage(cows.error)} onRetry={() => cows.refetch()} />;
  } else {
    body = (
      <FlatList
        data={shown.length % 2 ? [...shown, SPACER] : shown}
        numColumns={2}
        keyExtractor={(c) => c.cow_id}
        renderItem={({ item }) =>
          item === SPACER ? <View style={styles.cell} /> : <HerdCell cowId={item.cow_id} />
        }
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: bottom + FAB_SIZE }]}
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          all.length > 0 ? (
            <Text style={styles.count} testID="herd-count">
              Showing {shown.length} of {all.length} cows
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          all.length === 0 ? (
            <EmptyState
              icon="cow"
              title="No cows yet"
              message="Cows appear here once their collars send data."
              actionLabel="Add cow"
              onAction={() => router.push('/add-cow')}
            />
          ) : (
            <EmptyState
              icon="magnify"
              title="No matching cows"
              message={`No cow ID contains "${query.trim()}".`}
              actionLabel="Clear search"
              onAction={() => setQuery('')}
            />
          )
        }
      />
    );
  }

  return (
    <ScreenContainer scroll={false} contentStyle={styles.noBottom}>
      <Text style={styles.title} accessibilityRole="header">
        Herd
      </Text>

      <View style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by cow ID"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search by cow ID"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.flex}>{body}</View>

      <Pressable
        onPress={() => router.push('/add-cow')}
        accessibilityRole="button"
        accessibilityLabel="Add cow"
        style={({ pressed }) => [styles.fab, { bottom: bottom - spacing.sm }, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="plus" size={28} color={colors.onPrimary} />
      </Pressable>
    </ScreenContainer>
  );
}

const FAB_SIZE = 56;

const styles = StyleSheet.create({
  noBottom: { paddingBottom: 0 }, // the list pads itself so it scrolls under the tab bar
  flex: { flex: 1 },
  title: { ...typography.display, color: colors.ink, marginBottom: spacing.lg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    height: 48,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.text, height: '100%' },
  count: { ...typography.label, color: colors.textMuted, marginBottom: spacing.xs },
  list: { gap: spacing.md },
  row: { gap: spacing.md },
  cell: { flex: 1 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.raised,
  },
  pressed: { opacity: 0.85 },
});
