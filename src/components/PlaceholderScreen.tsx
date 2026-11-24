import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { ScreenContainer } from '@/components/ScreenContainer';
import { colors, spacing, typography } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  title: string;
  icon: IconName;
  message?: string;
  header?: ReactNode;
  children?: ReactNode;
};

/** Temporary screen used until each tab/route is built. */
export function PlaceholderScreen({ title, icon, message = 'Coming soon.', header, children }: Props) {
  return (
    <ScreenContainer header={header}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <EmptyState icon={icon} title={title} message={message} />
      {children}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.display, color: colors.ink, marginBottom: spacing.xl },
});
