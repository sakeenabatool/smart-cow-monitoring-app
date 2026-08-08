import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import CowTrackerPanel from '../components/CowTrackerPanel';
import SensorReadingsPanel from '../components/SensorReadingsPanel';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, typography } from '../theme';

export default function FarmerDashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={typography.title}>Farmer Dashboard</Text>
        <Text style={[typography.subtitle, styles.subtitle]}>
          Welcome, {user?.username}.
        </Text>

        <Text style={[typography.sectionTitle, styles.sectionTitle]}>Cow Tracker</Text>
        <CowTrackerPanel />

        <Text style={[typography.sectionTitle, styles.sectionTitle]}>Sensor Readings</Text>
        <SensorReadingsPanel />

        <PrimaryButton title="Log Out" onPress={logout} style={styles.logoutButton} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  subtitle: { marginTop: spacing.xs, marginBottom: spacing.lg },
  sectionTitle: { marginBottom: spacing.sm },
  logoutButton: { marginTop: spacing.lg },
});
