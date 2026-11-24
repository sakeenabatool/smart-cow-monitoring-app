import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { CLASSES } from '@/features';
import { radii, spacing, statusColors, typography, type StatusKey } from '@/theme';

export type CowLabel = (typeof CLASSES)[number];
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const KEY_BY_LABEL: Record<CowLabel, StatusKey> = {
  Normal: 'normal',
  'Possible Estrus': 'estrus',
  'Health Concern': 'health',
  Monitor: 'monitor',
};

/** Map a model label (or null = no data) to a theme status key. */
export const statusKeyFor = (label: CowLabel | null): StatusKey =>
  label ? KEY_BY_LABEL[label] : 'unknown';

// Short badge text. Advisory wording only — never a diagnosis.
export const STATUS_META: Record<StatusKey, { icon: IconName; text: string }> = {
  normal: { icon: 'check-circle', text: 'Normal' },
  estrus: { icon: 'heart', text: 'Possible estrus' },
  health: { icon: 'alert-circle', text: 'Health concern' },
  monitor: { icon: 'eye', text: 'Monitor' },
  unknown: { icon: 'help-circle', text: 'No data' },
};

type Props = {
  label: CowLabel | null;
  size?: 'sm' | 'md';
  /** Icon-only dot badge (text still read by screen readers). */
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function StatusBadge({ label, size = 'md', iconOnly = false, style }: Props) {
  const key = statusKeyFor(label);
  const c = statusColors[key];
  const { icon, text } = STATUS_META[key];
  const small = size === 'sm';

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Status: ${text}`}
      style={[
        styles.badge,
        { backgroundColor: c.soft },
        small && styles.small,
        iconOnly && styles.iconOnly,
        style,
      ]}>
      <MaterialCommunityIcons name={icon} size={small ? 13 : 15} color={c.solid} />
      {!iconOnly && (
        <Text style={[styles.text, small && styles.smallText, { color: c.text }]}>{text}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 1,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  small: { paddingHorizontal: spacing.sm, paddingVertical: 3 },
  iconOnly: { paddingHorizontal: spacing.xs + 1 },
  text: typography.badge,
  smallText: { fontSize: 12, lineHeight: 14 },
});
