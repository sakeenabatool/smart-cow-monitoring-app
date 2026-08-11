import React from 'react';
import { ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { METRICS } from '../data';
import type { MetricKey } from '../data';
import { colors, radius, spacing } from '../theme';

type Props = {
  selected: MetricKey;
  onSelect: (key: MetricKey) => void;
};

export default function MetricChipRow({ selected, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {METRICS.map((metric) => {
        const isSelected = metric.key === selected;
        return (
          <TouchableOpacity
            key={metric.key}
            onPress={() => onSelect(metric.key)}
            style={[
              styles.chip,
              isSelected && { backgroundColor: metric.color, borderColor: metric.color },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: metric.color }]} />
            <Text style={[styles.label, isSelected && styles.labelSelected]}>{metric.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: spacing.xs, gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    backgroundColor: colors.surface,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.round,
    marginRight: spacing.xs,
    overflow: 'hidden',
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  labelSelected: { color: colors.white },
});
