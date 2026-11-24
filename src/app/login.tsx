import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AuthError } from '@/auth/api';
import { useSession } from '@/auth/SessionProvider';
import { AuthLayout, FormError, SubmitButton } from '@/components/AuthLayout';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { colors, typography } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<{ message: string; network: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextFieldRef>(null);

  const submit = async () => {
    const next: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await login(email.trim(), password); // on success the route guard moves to the app
    } catch (e) {
      const err = e instanceof AuthError ? e : new AuthError('UNKNOWN', 'Something went wrong. Please try again.');
      setFormError({ message: err.message, network: err.code === 'NETWORK' });
      if (err.code === 'INVALID_CREDENTIALS') setPassword('');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to check on your herd."
      footer={
        <Text style={styles.footer}>
          New to CowPulse?{' '}
          <Link href="/signup" replace style={styles.link}>
            Create an account
          </Link>
        </Text>
      }>
      {formError && (
        <FormError message={formError.message} icon={formError.network ? 'cloud-off-outline' : 'alert-circle'} />
      )}
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="Your password"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <SubmitButton label="Log in" busy={busy} onPress={submit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { ...typography.body, color: colors.textSecondary },
  link: { color: colors.primary, fontWeight: '700' },
});
