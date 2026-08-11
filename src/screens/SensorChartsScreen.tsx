import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  TextStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MetricChipRow from '../components/MetricChipRow';
import ReadingsLineChart from '../components/ReadingsLineChart';
import ReadingsDebugPanel from '../components/ReadingsDebugPanel';
import { useReadings } from '../hooks/useReadings';
import { getMetricMeta } from '../data';
import type { MetricKey } from '../data';
import { colors, spacing, typography } from '../theme';

export default function SensorChartsScreen({ navigation }: { navigation: { goBack: () => void } }) {
  const { readings, isLoading, lastOp, addDay, reset, getStats } = useReadings();
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('temp_c');
  const [isBusy, setIsBusy] = useState(false);

  const stats = getStats(selectedMetric);
  const metric = getMetricMeta(selectedMetric);

  async function handleAddDay() {
    setIsBusy(true);
    try {
      await addDay();
    } finally {
      setIsBusy(false);
    }
  }

  async function handleReset() {
    setIsBusy(true);
    try {
      await reset();
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity onPress={navigation.goBack} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={typography.title as TextStyle}>Sensor Charts</Text>
        </View>
        <Text style={[typography.subtitle, styles.subtitle]}>
          7-day rolling window · mock data
        </Text>

        <MetricChipRow selected={selectedMetric} onSelect={setSelectedMetric} />

        {isLoading || !stats ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.accentDark} />
          </View>
        ) : (
          <View style={styles.chartCard}>
            <ReadingsLineChart readings={readings} metric={metric} stats={stats} />
          </View>
        )}

        <ReadingsDebugPanel
          readings={readings}
          lastOp={lastOp}
          onAddDay={handleAddDay}
          onReset={handleReset}
          isBusy={isBusy}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  subtitle: { marginTop: spacing.xs, marginBottom: spacing.md },
  loadingBox: { paddingVertical: spacing.xl * 2, alignItems: 'center' },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
});
