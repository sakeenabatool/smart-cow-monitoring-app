// TEMPORARY preview of shared components (no tab). Open /components-demo.
// Uses static sample values shaped like real 2026-10-18 outputs — no Supabase or model calls.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CowCard, type CowCardProps } from '@/components/CowCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { ScreenBackground } from '@/components/ScreenBackground';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { colors, layout, spacing, typography } from '@/theme';

const SAMPLE_COWS: CowCardProps[] = [
  {
    cowId: 'cow003', label: 'Possible Estrus', confidence: 0.5, distanceKm: 10.53, ruminationHr: 7.63,
    distanceChangePct: 184, ruminationChangePct: 3, trend: [3.4, 3.9, 3.6, 3.8, 4.1, 3.7, 10.53],
  },
  {
    cowId: 'cow011', label: 'Health Concern', confidence: 0.93, distanceKm: 0.9, ruminationHr: 2.4,
    distanceChangePct: -64, ruminationChangePct: -52, trend: [2.6, 2.4, 2.5, 2.2, 1.6, 1.2, 0.9],
  },
  {
    cowId: 'cow012', label: 'Monitor', confidence: 0.81, distanceKm: 2.1, ruminationHr: 4.2,
    distanceChangePct: -38, ruminationChangePct: -31, trend: [3.1, 3.3, 3.0, null, 2.6, 2.4, 2.1],
  },
  {
    cowId: 'cow000', label: 'Normal', confidence: 0.98, distanceKm: 2.14, ruminationHr: 8.03,
    distanceChangePct: -23, ruminationChangePct: 5, trend: [2.4, 2.9, 2.2, 2.6, 2.8, 2.3, 2.14],
  },
  {
    cowId: 'cow002', label: 'Normal', confidence: 0.64, distanceKm: 3.16, ruminationHr: 7.02,
    distanceChangePct: 11, ruminationChangePct: -4, learningBaseline: true, trend: [null, null, 2.9, 3.0, 3.16],
  },
  { cowId: 'cow021', label: null, distanceKm: null, ruminationHr: null },
];

export default function ComponentsDemo() {
  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.display}>Components</Text>
          <Text style={styles.note}>Temporary preview · sample data</Text>

          <SectionHeader title="StatusBadge" icon="tag-outline" />
          <View style={styles.wrapRow}>
            <StatusBadge label="Normal" />
            <StatusBadge label="Possible Estrus" />
            <StatusBadge label="Health Concern" />
            <StatusBadge label="Monitor" />
            <StatusBadge label={null} />
          </View>
          <View style={[styles.wrapRow, styles.gapTop]}>
            <StatusBadge label="Normal" size="sm" />
            <StatusBadge label="Possible Estrus" size="sm" />
            <StatusBadge label="Health Concern" size="sm" iconOnly />
            <StatusBadge label="Monitor" size="sm" iconOnly />
          </View>

          <SectionHeader title="CowCard · grid" meta="Sorted by severity" style={styles.section} />
          <View style={styles.grid}>
            {SAMPLE_COWS.map((c) => (
              <CowCard key={c.cowId} {...c} style={styles.gridItem} onPress={() => {}} />
            ))}
          </View>

          <SectionHeader title="CowCard · full width" actionLabel="See all" onAction={() => {}} style={styles.section} />
          <CowCard {...SAMPLE_COWS[1]} />

          <SectionHeader title="EmptyState" style={styles.section} />
          <EmptyState
            icon="cow"
            title="No cows yet"
            message="Add a cow and pair a collar to start monitoring."
            actionLabel="Add cow"
            onAction={() => {}}
          />

          <SectionHeader title="LoadingState" style={styles.section} />
          <LoadingState label="Loading herd…" skeletonCount={2} />

          <SectionHeader title="ErrorState" style={styles.section} />
          <ErrorState
            title="Couldn't load the herd"
            message="Failed to load cows: Could not find the table 'public.cow_list' in the schema cache"
            onRetry={() => {}}
          />
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    padding: layout.screenGutter,
    paddingBottom: spacing.xxxl * 3,
  },
  display: { ...typography.display, color: colors.ink },
  note: { ...typography.label, color: colors.textMuted, marginBottom: spacing.xxl },
  section: { marginTop: spacing.xxxl },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gapTop: { marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridItem: { flexGrow: 1, flexBasis: 160, maxWidth: '100%' },
});
