import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenContainer } from '@/components/ScreenContainer';
import { colors, radii, shadows, spacing, typography } from '@/theme';

/** Shared frame for login / signup: logo, title, white form card. */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenContainer contentStyle={styles.content}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <MaterialCommunityIcons name="cow" size={34} color={colors.onPrimary} />
          </View>
          <Text style={styles.appName}>CowPulse</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.card}>{children}</View>
        <View style={styles.footer}>{footer}</View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

/** Form-level error (wrong password, can't reach server…). */
export function FormError({ message, icon = 'alert-circle' }: { message: string; icon?: 'alert-circle' | 'cloud-off-outline' }) {
  return (
    <View style={styles.formError} role="alert" testID="form-error">
      <MaterialCommunityIcons name={icon} size={18} color={colors.danger} />
      <Text style={styles.formErrorText}>{message}</Text>
    </View>
  );
}

export function SubmitButton({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      style={({ pressed }) => [styles.submit, (pressed || busy) && styles.dim]}>
      {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.submitText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { justifyContent: 'center', flexGrow: 1, maxWidth: 440, alignSelf: 'center' },
  brand: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.raised,
  },
  appName: { ...typography.title, color: colors.ink },
  title: { ...typography.display, fontSize: 28, lineHeight: 34, color: colors.ink, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.lg,
    marginTop: spacing.xl,
    ...shadows.card,
  },
  footer: { marginTop: spacing.lg, alignItems: 'center' },
  formError: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  formErrorText: { ...typography.label, color: colors.danger, flex: 1 },
  submit: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    minHeight: 52,
  },
  submitText: { ...typography.bodyStrong, fontWeight: '700', color: colors.onPrimary },
  dim: { opacity: 0.8 },
});
