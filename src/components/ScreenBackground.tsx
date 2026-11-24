import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

const BANDS = 32;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};

const [TOP, BOTTOM] = colors.backgroundGradient;
const BAND_COLORS = Array.from({ length: BANDS }, (_, i) => mix(TOP, BOTTOM, i / (BANDS - 1)));

/** The design's cream → mint vertical gradient, drawn with plain Views (web + native, no deps). */
export function ScreenBackground({ children }: { children: ReactNode }) {
  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {BAND_COLORS.map((c, i) => (
          // static list: index keys are fine (adjacent bands can round to the same colour)
          <View key={i} style={[styles.band, { backgroundColor: c }]} />
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  band: { flex: 1 },
});
