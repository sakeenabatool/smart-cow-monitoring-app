import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import StatCard from './StatCard';
import PrimaryButton from './PrimaryButton';
import { useCowTracker } from '../hooks/useCowTracker';
import { colors, spacing, radius, shadow, typography } from '../theme';

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function CowTrackerPanel() {
  const { readings, latest, isLoading, error, refetch } = useCowTracker();

  if (isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator color={colors.accentDark} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerBox}>
        <Text style={typography.error}>Couldn't load cow tracker data: {error}</Text>
        <PrimaryButton title="Retry" onPress={refetch} style={styles.retryButton} />
      </View>
    );
  }

  if (!latest) {
    return (
      <View style={styles.centerBox}>
        <Text style={typography.subtitle}>No readings yet.</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.grid}>
        <StatCard
          icon={
            <MaterialCommunityIcons
              name="walk"
              size={24}
              color={latest.walking ? colors.accentDark : colors.placeholder}
            />
          }
          value={latest.walking ? 'Walking' : 'Resting'}
          label="Activity"
          tint={latest.walking ? colors.accentSoft : colors.track}
        />
        <StatCard
          icon={<MaterialCommunityIcons name="volume-high" size={24} color={colors.info} />}
          value={latest.sound_level != null ? Math.round(latest.sound_level).toString() : '—'}
          label="Sound Level"
          tint={colors.infoSoft}
        />
        <StatCard
          icon={
            <Ionicons
              name={latest.gps_fix ? 'navigate' : 'navigate-outline'}
              size={24}
              color={latest.gps_fix ? colors.accent : colors.danger}
            />
          }
          value={latest.gps_fix ? 'Locked' : 'No Fix'}
          label={`GPS · ${latest.satellites ?? 0} sats`}
          tint={latest.gps_fix ? colors.accentSoft : colors.dangerSoft}
        />
        <StatCard
          icon={<Ionicons name="time-outline" size={24} color={colors.warning} />}
          value={formatTime(latest.created_at)}
          label="Last Updated"
          tint={colors.warningSoft}
        />
      </View>

      <View style={styles.card}>
        {readings.map((reading, index) => (
          <View
            key={reading.id}
            style={[styles.row, index !== readings.length - 1 && styles.divider]}
          >
            <View style={styles.rowLeft}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: reading.walking ? colors.accent : colors.placeholder },
                ]}
              />
              <Text style={styles.rowTitle}>
                {reading.walking ? 'Walking' : 'Resting'} · {reading.latitude?.toFixed(5)},{' '}
                {reading.longitude?.toFixed(5)}
              </Text>
            </View>
            <Text style={typography.cardLabel}>{formatTime(reading.created_at)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    minWidth: 140,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    ...shadow.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.round,
    marginRight: spacing.sm,
  },
  rowTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.text,
    flexShrink: 1,
  },
});
