import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography } from '../theme';

/**
 * Single row inside the "Today's Alerts" card.
 * Static/presentational only — no press handling or navigation.
 */
export default function AlertItem({ icon, title, time, tint, isLast }) {
  return (
    <View style={[styles.row, !isLast && styles.divider]}>
      <View style={[styles.iconWrap, { backgroundColor: `${tint}1A` }]}>
        <View style={[styles.dot, { backgroundColor: tint }]} />
        {icon}
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={typography.cardLabel}>{time}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  dot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: radius.round,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  textWrap: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
});
