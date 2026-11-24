import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  label?: string;
  /** Number of placeholder cards to show under the spinner (e.g. a herd grid). */
  skeletonCount?: number;
  style?: StyleProp<ViewStyle>;
};

export function LoadingState({ label = 'Loading…', skeletonCount = 0, style }: Props) {
  return (
    <View style={[styles.wrap, style]} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.row}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.label}>{label}</Text>
      </View>
      {skeletonCount > 0 && (
        <View style={styles.grid}>
          {Array.from({ length: skeletonCount }, (_, i) => (
            <View key={i} style={styles.skeleton}>
              <View style={styles.skAvatar} />
              <View style={[styles.skLine, { width: '55%' }]} />
              <View style={[styles.skLine, { width: '40%', height: 18 }]} />
              <View style={[styles.skLine, { width: '80%' }]} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg, paddingVertical: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeleton: {
    flexGrow: 1,
    flexBasis: '40%', // always 2 columns, like the herd grid
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    opacity: 0.7,
  },
  skAvatar: { width: 44, height: 44, borderRadius: radii.pill, backgroundColor: colors.divider },
  skLine: { height: 12, borderRadius: radii.sm, backgroundColor: colors.divider },
});
