import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, spacing, statusColors, typography } from '@/theme';

type Props = {
  title?: string;
  /** The real error message — shown as-is so problems aren't hidden. */
  message: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
};

const c = statusColors.health;

export function ErrorState({ title = 'Something went wrong', message, onRetry, style }: Props) {
  return (
    <View style={[styles.card, style]} accessibilityRole="alert">
      <View style={styles.header}>
        <MaterialCommunityIcons name="alert-circle" size={20} color={c.solid} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.message} selectable>
        {message}
      </Text>
      {onRetry && (
        <Pressable onPress={onRetry} style={styles.button} accessibilityRole="button">
          <MaterialCommunityIcons name="refresh" size={16} color={colors.onPrimary} />
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: c.border,
    backgroundColor: c.tint,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.bodyStrong, color: c.text },
  message: { ...typography.label, color: c.text },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.xs,
    backgroundColor: colors.danger,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  buttonText: { ...typography.label, color: colors.onPrimary, fontWeight: '700' },
});
