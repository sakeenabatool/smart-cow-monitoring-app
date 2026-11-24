import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AuthError } from '@/auth/api';
import { useSession } from '@/auth/SessionProvider';
import { AuthLayout, FormError, SubmitButton } from '@/components/AuthLayout';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { colors, typography } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

type Field = 'email' | 'name' | 'password' | 'confirm';

export default function SignupScreen() {
  const { signup } = useSession();
  const [values, setValues] = useState<Record<Field, string>>({ email: '', name: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<TextFieldRef>(null);
  const passwordRef = useRef<TextFieldRef>(null);
  const confirmRef = useRef<TextFieldRef>(null);
  const set = (f: Field) => (v: string) => setValues((s) => ({ ...s, [f]: v }));

  const submit = async () => {
    const { email, name, password, confirm } = values;
    const next: Partial<Record<Field, string>> = {};
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!name.trim()) next.name = 'Enter your name.';
    if (password.length < MIN_PASSWORD) next.password = `Password must be at least ${MIN_PASSWORD} characters.`;
    if (!confirm) next.confirm = 'Enter your password again.';
    else if (confirm !== password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await signup(name.trim(), email.trim(), password); // signed in right away; the guard opens the app
    } catch (e) {
      const err = e instanceof AuthError ? e : new AuthError('UNKNOWN', 'Something went wrong. Please try again.');
      if (err.code === 'EMAIL_TAKEN' || err.code === 'INVALID_EMAIL') setErrors({ email: err.message });
      else if (err.code === 'WEAK_PASSWORD') setErrors({ password: err.message });
      else if (err.code === 'INVALID_NAME') setErrors({ name: err.message });
      else setFormError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up CowPulse for your farm."
      footer={
        <Text style={styles.footer}>
          Already have an account?{' '}
          <Link href="/login" replace style={styles.link}>
            Log in
          </Link>
        </Text>
      }>
      {formError && <FormError message={formError} icon="cloud-off-outline" />}
      <TextField
        label="Email"
        value={values.email}
        onChangeText={set('email')}
        error={errors.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => nameRef.current?.focus()}
      />
      <TextField
        ref={nameRef}
        label="Name"
        value={values.name}
        onChangeText={set('name')}
        error={errors.name}
        placeholder="Your name"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        password
        value={values.password}
        onChangeText={set('password')}
        error={errors.password}
        placeholder={`At least ${MIN_PASSWORD} characters`}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <TextField
        ref={confirmRef}
        label="Confirm password"
        password
        value={values.confirm}
        onChangeText={set('confirm')}
        error={errors.confirm}
        placeholder="Type it again"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <SubmitButton label="Create account" busy={busy} onPress={submit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { ...typography.body, color: colors.textSecondary },
  link: { color: colors.primary, fontWeight: '700' },
});
