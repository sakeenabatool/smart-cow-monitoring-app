import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export type TextFieldRef = ComponentRef<typeof TextInput>;

type Props = Omit<TextInputProps, 'style'> & {
  ref?: Ref<TextFieldRef>;
  label: string;
  /** Shown under the field in red; also marks the field invalid. */
  error?: string | null;
  /** Password field with a show/hide toggle. */
  password?: boolean;
};

/** Labelled input from the designs (07-add-cow): white pill-ish box, red border + message on error. */
export function TextField({ ref, label, error, password, ...input }: Props) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, error ? styles.boxError : null]}>
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textDisabled}
          secureTextEntry={password && hidden}
          aria-invalid={!!error}
          accessibilityLabel={label}
          style={styles.input}
          {...input}
        />
        {password && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={8}>
            <MaterialCommunityIcons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <MaterialCommunityIcons name="alert-circle" size={14} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  label: { ...typography.bodyStrong, color: colors.ink },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  boxError: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  input: { flex: 1, ...typography.body, color: colors.text, paddingVertical: spacing.sm + 2 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  errorText: { ...typography.caption, fontWeight: '600', color: colors.danger, flex: 1 },
});
