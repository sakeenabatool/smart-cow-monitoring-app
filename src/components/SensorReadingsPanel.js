import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StatCard from './StatCard';
import TrendChart from './TrendChart';
import PrimaryButton from './PrimaryButton';
import { useSensorReadings } from '../hooks/useSensorReadings';
import { colors, spacing, radius, shadow, typography } from '../theme';

function ChartCard({ title, children }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function SensorReadingsPanel() {
  const { readings, latest, isLoading, error, refetch } = useSensorReadings();

  if (isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator color={colors.accentDark} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerBox}>
        <Text style={typography.error}>Couldn't load sensor readings: {error}</Text>
        <PrimaryButton title="Retry" onPress={refetch} style={styles.retryButton} />
      </View>
    );
  }

  if (!latest) {
    return (
      <View style={styles.centerBox}>
        <Text style={typography.subtitle}>No readings yet.</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.grid}>
        <StatCard
          icon={<MaterialCommunityIcons name="thermometer" size={24} color={colors.chartPrimary} />}
          value={latest.temp_c != null ? `${Number(latest.temp_c).toFixed(1)}°C` : '—'}
          label="Temperature"
          tint={colors.warningSoft}
        />
        <StatCard
          icon={<MaterialCommunityIcons name="water-percent" size={24} color={colors.chartSecondary} />}
          value={latest.humidity != null ? `${Number(latest.humidity).toFixed(0)}%` : '—'}
          label="Humidity"
          tint={colors.infoSoft}
        />
        <StatCard
          icon={<MaterialCommunityIcons name="molecule-co2" size={24} color={colors.chartTertiary} />}
          value={latest.co2_ppm != null ? Math.round(latest.co2_ppm).toString() : '—'}
          label="CO2 (ppm)"
          tint={colors.accentSoft}
        />
        <StatCard
          icon={<MaterialCommunityIcons name="gas-cylinder" size={24} color={colors.chartQuaternary} />}
          value={latest.mq135_v != null ? Number(latest.mq135_v).toFixed(2) : '—'}
          label="Gas Sensor (V)"
          tint={colors.track}
        />
      </View>

      <ChartCard title="Temperature · °C">
        <TrendChart
          data={readings}
          series={[
            { key: 'temp_c', label: 'Primary sensor', color: colors.chartPrimary, unit: '°C' },
            { key: 'scd_temp', label: 'SCD41 sensor', color: colors.chartSecondary, unit: '°C' },
          ]}
        />
      </ChartCard>

      <ChartCard title="Humidity · %">
        <TrendChart
          data={readings}
          series={[
            { key: 'humidity', label: 'Primary sensor', color: colors.chartPrimary, unit: '%' },
            { key: 'scd_humidity', label: 'SCD41 sensor', color: colors.chartSecondary, unit: '%' },
          ]}
        />
      </ChartCard>

      <ChartCard title="CO2 · ppm">
        <TrendChart
          data={readings}
          series={[{ key: 'co2_ppm', label: 'CO2', color: colors.chartTertiary, unit: 'ppm' }]}
          formatValue={(v) => (v == null ? '—' : Math.round(v).toString())}
        />
      </ChartCard>

      <ChartCard title="Gas Sensor · V">
        <TrendChart
          data={readings}
          series={[{ key: 'mq135_v', label: 'MQ135', color: colors.chartQuaternary, unit: 'V' }]}
          formatValue={(v) => (v == null ? '—' : Number(v).toFixed(2))}
        />
      </ChartCard>
    </View>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    minWidth: 140,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
});
