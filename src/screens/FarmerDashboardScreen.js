import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../components/PrimaryButton';
import CowTrackerPanel from '../components/CowTrackerPanel';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, radius, shadow, typography } from '../theme';

export default function FarmerDashboardScreen({ navigation }) {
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
        <TouchableOpacity
          style={styles.chartsLink}
          onPress={() => navigation.navigate('SensorCharts')}
        >
          <View style={styles.chartsLinkIcon}>
            <Ionicons name="analytics-outline" size={22} color={colors.accentDark} />
          </View>
          <View style={styles.chartsLinkText}>
            <Text style={styles.chartsLinkTitle}>View 7-day charts</Text>
            <Text style={typography.cardLabel}>Temp, humidity, CO2 and more</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
        </TouchableOpacity>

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
  chartsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    ...shadow.card,
  },
  chartsLinkIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  chartsLinkText: { flex: 1 },
  chartsLinkTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  logoutButton: { marginTop: spacing.lg },
});
