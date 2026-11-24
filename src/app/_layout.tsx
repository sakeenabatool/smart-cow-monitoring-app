import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { SessionProvider, useSession } from '@/auth/SessionProvider';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { ScreenBackground } from '@/components/ScreenBackground';
import { QueryProvider } from '@/data/QueryProvider';
import { colors, radii, spacing, typography } from '@/theme';

SplashScreen.preventAutoHideAsync();

// Light design only for now (components have no dark variant yet).
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};

export default function RootLayout() {
  return (
    <SessionProvider>
      <QueryProvider>
        <ThemeProvider value={navTheme}>
          <AnimatedSplashOverlay />
          <RootStack />
        </ThemeProvider>
      </QueryProvider>
    </SessionProvider>
  );
}

function RootStack() {
  const { status } = useSession();
  // Signed-out users only see login/signup; everyone else sees the app. While the saved session is
  // being checked (or the server can't be reached) the app stays mounted under an overlay, so a
  // page refresh keeps the current route.
  const signedOut = status === 'signedOut';

  return (
    <View style={styles.flex}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!signedOut}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="cow/[id]" />
          <Stack.Screen name="add-cow" options={{ presentation: 'modal' }} />
          {/* hidden debug routes, open by URL */}
          <Stack.Screen name="model-test" />
          <Stack.Screen name="components-demo" />
          <Stack.Screen name="charts-demo" />
          <Stack.Screen name="data-demo" />
        </Stack.Protected>
        <Stack.Protected guard={signedOut}>
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
        </Stack.Protected>
      </Stack>
      <OfflineIndicator />
      <SessionGate />
    </View>
  );
}

/** Covers the app while the session is restored, or when the auth server can't be reached. */
function SessionGate() {
  const { status, restoreError, retry, logout } = useSession();
  if (status !== 'loading' && status !== 'unreachable') return null;

  return (
    <View style={styles.overlay}>
      <ScreenBackground>
        <View style={styles.center} testID="session-gate">
          {status === 'loading' ? (
            <>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.muted}>Signing you in…</Text>
            </>
          ) : (
            <View style={styles.card} role="alert">
              <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.danger} />
              <Text style={styles.title}>Can&apos;t reach the server</Text>
              <Text style={styles.muted}>{restoreError}</Text>
              <Pressable onPress={retry} accessibilityRole="button" style={[styles.btn, styles.btnPrimary]}>
                <Text style={styles.btnPrimaryText}>Try again</Text>
              </Pressable>
              <Pressable onPress={() => logout()} accessibilityRole="button" style={styles.btn}>
                <Text style={styles.btnText}>Log out</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScreenBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
  },
  title: { ...typography.title, color: colors.ink, textAlign: 'center' },
  muted: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  btn: { alignSelf: 'stretch', alignItems: 'center', borderRadius: radii.pill, paddingVertical: spacing.md },
  btnPrimary: { backgroundColor: colors.primary, marginTop: spacing.md },
  btnPrimaryText: { ...typography.bodyStrong, fontWeight: '700', color: colors.onPrimary },
  btnText: { ...typography.bodyStrong, color: colors.textSecondary },
});
