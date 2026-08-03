import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, typography } from '../theme';

export default function FarmerDashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={typography.title}>Farmer Dashboard</Text>
        <Text style={[typography.subtitle, styles.subtitle]}>
          Welcome, {user?.username}.
        </Text>
        <PrimaryButton title="Log Out" onPress={logout} style={styles.logoutButton} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  subtitle: { marginTop: spacing.xs, marginBottom: spacing.lg },
  logoutButton: { marginTop: spacing.md },
});
