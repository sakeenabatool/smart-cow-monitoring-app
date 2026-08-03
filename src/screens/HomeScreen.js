import React from 'react';
import { View, Text, ScrollView, Image, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';

import StatCard from '../components/StatCard';
import AlertItem from '../components/AlertItem';
import QuickActionButton from '../components/QuickActionButton';
import SummaryCard from '../components/SummaryCard';
import HealthProgressRing from '../components/HealthProgressRing';
import BottomNavBar from '../components/BottomNavBar';
import { colors, spacing, radius, shadow, typography } from '../theme';

// ---------------------------------------------------------------------------
// Static placeholder data only. No API calls, no state management — this
// screen is UI/design only, per spec.
// ---------------------------------------------------------------------------

const OVERVIEW_STATS = [
  {
    key: 'healthy',
    value: '38/40',
    label: 'Healthy Cows',
    tint: colors.accentSoft,
    icon: <MaterialCommunityIcons name="cow" size={24} color={colors.accentDark} />,
  },
  {
    key: 'alerts',
    value: '2',
    label: 'Alerts Today',
    tint: colors.dangerSoft,
    icon: <Ionicons name="alert-circle" size={24} color={colors.danger} />,
  },
  {
    key: 'milk',
    value: '17.4 L',
    label: 'Average Milk',
    tint: colors.infoSoft,
    icon: <MaterialCommunityIcons name="cup-water" size={24} color={colors.info} />,
  },
  {
    key: 'weather',
    value: '31°C',
    label: 'Weather · Sunny',
    tint: colors.warningSoft,
    icon: <Ionicons name="sunny" size={24} color={colors.warning} />,
  },
];

const ALERTS = [
  {
    key: 'a1',
    title: 'Cow #12 – Possible Lameness',
    time: '8:42 AM',
    tint: colors.danger,
    icon: <MaterialCommunityIcons name="walk" size={18} color={colors.danger} />,
  },
  {
    key: 'a2',
    title: 'Cow #7 – Heat Detected',
    time: '7:15 AM',
    tint: colors.warning,
    icon: <MaterialCommunityIcons name="thermometer" size={18} color={colors.warning} />,
  },
  {
    key: 'a3',
    title: 'Cow #15 – Outside Safe Zone',
    time: '6:03 AM',
    tint: colors.info,
    icon: <Ionicons name="location" size={18} color={colors.info} />,
  },
];

const QUICK_ACTIONS = [
  { key: 'locate', label: 'Locate Cow', icon: <Ionicons name="locate" size={22} color={colors.accentDark} /> },
  {
    key: 'health',
    label: 'Health Report',
    icon: <MaterialCommunityIcons name="clipboard-pulse-outline" size={22} color={colors.accentDark} />,
  },
  {
    key: 'milk',
    label: 'Milk Records',
    icon: <MaterialCommunityIcons name="cup-water" size={22} color={colors.accentDark} />,
  },
  {
    key: 'treatment',
    label: 'Add Treatment',
    icon: <Ionicons name="medkit-outline" size={22} color={colors.accentDark} />,
  },
  {
    key: 'herd',
    label: 'View Herd',
    icon: <MaterialCommunityIcons name="cow" size={22} color={colors.accentDark} />,
  },
  {
    key: 'analytics',
    label: 'Analytics',
    icon: <Feather name="bar-chart-2" size={22} color={colors.accentDark} />,
  },
];

const SUMMARY_STATS = [
  {
    key: 'grazing',
    value: '5.2 hrs',
    label: 'Grazing Time',
    icon: <MaterialCommunityIcons name="grass" size={20} color={colors.accentDark} />,
  },
  {
    key: 'walking',
    value: '3.4 km',
    label: 'Walking Distance',
    icon: <MaterialCommunityIcons name="shoe-print" size={20} color={colors.accentDark} />,
  },
  {
    key: 'rumination',
    value: '7.1 hrs',
    label: 'Rumination',
    icon: <MaterialCommunityIcons name="clock-outline" size={20} color={colors.accentDark} />,
  },
];

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Header */}
        <View style={styles.header}>
          <View>
            <Text style={typography.greeting}>Good Morning, Ahmed 👋</Text>
            <Text style={styles.farmName}>🌿 Green Valley Dairy Farm</Text>
          </View>
          <Image
            source={{ uri: 'https://i.pravatar.cc/100?img=12' }}
            style={styles.avatar}
          />
        </View>

        {/* 2. Farm Overview */}
        <SectionHeader title="Farm Overview" />
        <View style={styles.grid}>
          {OVERVIEW_STATS.map((stat) => (
            <StatCard key={stat.key} icon={stat.icon} value={stat.value} label={stat.label} tint={stat.tint} />
          ))}
        </View>

        {/* 3. Overall Herd Health */}
        <SectionHeader title="Overall Herd Health" />
        <View style={styles.healthCard}>
          <HealthProgressRing value={92} label="Excellent" />
          <View style={styles.healthTextWrap}>
            <Text style={styles.healthTitle}>Herd is in great shape</Text>
            <Text style={styles.healthSubtitle}>
              92% of your herd is showing excellent vitals today. Keep up the routine
              checkups and feeding schedule.
            </Text>
            <View style={styles.healthBadge}>
              <Ionicons name="trending-up" size={14} color={colors.accentDark} />
              <Text style={styles.healthBadgeText}>+4% vs last week</Text>
            </View>
          </View>
        </View>

        {/* 4. Today's Alerts */}
        <SectionHeader title="Today's Alerts" actionLabel="See all" />
        <View style={styles.card}>
          {ALERTS.map((alert, index) => (
            <AlertItem
              key={alert.key}
              icon={alert.icon}
              title={alert.title}
              time={alert.time}
              tint={alert.tint}
              isLast={index === ALERTS.length - 1}
            />
          ))}
        </View>

        {/* 5. Quick Actions */}
        <SectionHeader title="Quick Actions" />
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((action) => (
            <QuickActionButton key={action.key} icon={action.icon} label={action.label} />
          ))}
        </View>

        {/* 6. Today's Summary */}
        <SectionHeader title="Today's Summary" />
        <View style={styles.summaryRow}>
          {SUMMARY_STATS.map((item) => (
            <SummaryCard key={item.key} icon={item.icon} value={item.value} label={item.label} />
          ))}
        </View>
      </ScrollView>

      {/* 7. Bottom Navigation Bar (design only) */}
      <BottomNavBar activeKey="Home" />
    </SafeAreaView>
  );
}

function SectionHeader({ title, actionLabel }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={typography.sectionTitle}>{title}</Text>
      {actionLabel ? <Text style={typography.sectionLink}>{actionLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  farmName: {
    ...typography.farmName,
    marginTop: spacing.xs,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.round,
    borderWidth: 2,
    borderColor: colors.accentSoft,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  healthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    ...shadow.card,
  },
  healthTextWrap: {
    flex: 1,
    marginLeft: spacing.md,
  },
  healthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  healthSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  healthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  healthBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.accentDark,
    marginLeft: 4,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
