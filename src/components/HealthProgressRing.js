import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '../theme';

const SIZE = 132;
const STROKE = 13;

/**
 * Static circular progress indicator built from plain Views (no SVG
 * dependency). It is a fixed visual placeholder — it does not compute
 * the ring sweep from `value`, it only renders the score as text.
 */
export default function HealthProgressRing({ value = 92, label = 'Excellent' }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.track} />
      <View style={styles.progressArc} />
      <View style={styles.center}>
        <Text style={styles.value}>{value}%</Text>
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: STROKE,
    borderColor: colors.accentSoft,
  },
  // Decorative ring sweep: three green sides + one soft-green side,
  // rotated to visually read as a near-complete "92%" progress ring.
  progressArc: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: STROKE,
    borderTopColor: colors.accent,
    borderRightColor: colors.accent,
    borderBottomColor: colors.accent,
    borderLeftColor: colors.accentSoft,
    transform: [{ rotate: '-60deg' }],
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  label: {
    ...typography.cardLabel,
    color: colors.accentDark,
    fontWeight: '700',
    marginTop: 2,
  },
});
