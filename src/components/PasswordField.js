import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, radius, typography } from '../theme';

export default function PasswordField({ label, error, style, ...inputProps }) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={[styles.container, style]}>
      <Text style={typography.label}>{label}</Text>
      <View style={[styles.inputRow, error && styles.inputError]}>
        <TextInput
          style={styles.input}
          secureTextEntry={!visible}
          placeholderTextColor={colors.placeholder}
          {...inputProps}
        />
        <Pressable onPress={() => setVisible((v) => !v)} hitSlop={8}>
          <Text style={styles.toggle}>{visible ? 'Hide' : 'Show'}</Text>
        </Pressable>
      </View>
      {error ? <Text style={typography.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  inputRow: {
    marginTop: spacing.xs,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.field,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  inputError: {
    borderColor: colors.error,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    height: '100%',
  },
  toggle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    paddingLeft: spacing.sm,
  },
});
