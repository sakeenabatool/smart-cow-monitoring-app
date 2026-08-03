import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FormField from '../components/FormField';
import PasswordField from '../components/PasswordField';
import PrimaryButton from '../components/PrimaryButton';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, typography } from '../theme';

export default function LoginScreen({ navigation }) {
  const login = useAuthStore((s) => s.login);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  function validate() {
    const next = {};
    if (!username.trim()) next.username = 'Username is required.';
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleLogin() {
    setFormError('');
    if (!validate()) return;
    try {
      const user = await login({ username: username.trim(), password });
      navigation.reset({
        index: 0,
        routes: [{ name: user.role === 'admin' ? 'AdminDashboard' : 'FarmerDashboard' }],
      });
    } catch (err) {
      setFormError(err.message || "We couldn't sign you in. Please check your details and try again.");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={typography.title}>Welcome back</Text>
          <Text style={[typography.subtitle, styles.subtitle]}>
            Log in to continue.
          </Text>

          <FormField
            label="Username"
            placeholder="Enter your username"
            value={username}
            onChangeText={(v) => {
              setUsername(v);
              if (errors.username) setErrors((e) => ({ ...e, username: null }));
            }}
            autoCapitalize="none"
            autoCorrect={false}
            error={errors.username}
          />

          <PasswordField
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (errors.password) setErrors((e) => ({ ...e, password: null }));
            }}
            autoCapitalize="none"
            error={errors.password}
          />

          {formError ? <Text style={[typography.error, styles.formError]}>{formError}</Text> : null}

          <PrimaryButton
            title="Log In"
            onPress={handleLogin}
            loading={isLoading}
            disabled={isLoading}
            style={styles.submitButton}
          />

          <View style={styles.footer}>
            <Text style={typography.subtitle}>Don't have an account? </Text>
            <Pressable onPress={() => navigation.navigate('SignUp')} hitSlop={8}>
              <Text style={typography.link}>Sign Up</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  subtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  formError: {
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  submitButton: {
    marginTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
});
