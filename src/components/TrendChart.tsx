/**
 * TrendChart — line or bar trend for a numeric series, themed from @/theme.
 *
 * Library choice: react-native-gifted-charts (SVG via react-native-svg, gradient via
 * expo-linear-gradient). Chosen over victory-native because victory-native renders with
 * Skia, which on web needs the ~6 MB CanvasKit WASM loaded before any chart can render;
 * gifted-charts uses plain SVG, so it works on web through react-native-web with no
 * setup and on Android with the Expo SDK's react-native-svg.
 */
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { colors, palette, spacing, typography } from '@/theme';

export type TrendChartProps = {
  /** Values oldest → newest. `null` = no data (drawn as a gap, never as zero). */
  data: (number | null)[];
  /** X-axis labels, same length as `data`. Use '' to skip a tick (e.g. label only midnights). */
  labels?: string[];
  mode?: 'line' | 'bar';
  /** Plot height in px (axis labels add ~20px). */
  height?: number;
  color?: string;
  /** Highlight the newest value (e.g. "today") in this colour. */
  highlightLast?: boolean;
  highlightColor?: string;
  /** Decimals for y-axis labels. */
  decimals?: number;
  /** Short unit for screen readers, e.g. "km". */
  unit?: string;
  emptyMessage?: string;
  accessibilityLabel?: string;
  /** Normal range [low, high], drawn as a translucent green band (line mode only). The y-axis grows to show it. */
  band?: [number, number];
};

const Y_LABEL_WIDTH = 34;
const SECTIONS = 4;
const X_LABEL_WIDTH = 44;
const EDGE = X_LABEL_WIDTH / 2; // room for the first/last point's dot and its centred label

/** Decimal places needed to print `n` exactly (0.25 → 2, 0.5 → 1, 2 → 0). */
function decimalsOf(n: number) {
  for (let d = 0; d < 4; d++) if (Math.abs(Math.round(n * 10 ** d) - n * 10 ** d) < 1e-9) return d;
  return 4;
}

/** Round a raw step up to 1, 2, 2.5 or 5 × 10^n so the y-axis has tidy labels. */
function niceStep(raw: number) {
  if (!(raw > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

/** Y-axis window: bars start at 0; lines zoom to the data (like the designs). */
function yRange(values: number[], mode: 'line' | 'bar') {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (mode === 'bar' || min >= 0 && min < (max - min) * 0.25) min = Math.min(0, min);
  if (max === min) {
    // flat series (e.g. a single reading): centre it in a window ~±5% of its size
    const pad = Math.max(Math.abs(min) * 0.05, 0.5);
    min = mode === 'bar' ? Math.min(0, min) : min - pad;
    max = max + pad;
  }
  const step = niceStep((max - min) / SECTIONS);
  const lo = Math.floor(min / step) * step;
  let sections = Math.ceil((max - lo) / step);
  if (sections < 1) sections = 1;
  return { offset: lo, step, sections };
}

export function TrendChart({
  data,
  labels,
  mode = 'line',
  height = 160,
  color = colors.primary,
  highlightLast = false,
  highlightColor = palette.heather500,
  decimals = 0,
  unit,
  emptyMessage = 'No data for this period',
  accessibilityLabel,
  band,
}: TrendChartProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const values = data.filter((v): v is number => v != null && Number.isFinite(v));
  const a11y =
    accessibilityLabel ??
    (values.length
      ? `Trend of ${data.length} values, latest ${values.at(-1)?.toFixed(decimals)}${unit ? ' ' + unit : ''}`
      : emptyMessage);

  if (values.length === 0) {
    return (
      <View style={[styles.empty, { height: height + 20 }]} accessibilityLabel={a11y}>
        <MaterialCommunityIcons name="chart-line" size={28} color={colors.textDisabled} />
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  }

  const n = data.length;
  const showBand = mode === 'line' && band != null;
  // the band always fits on the axis, so the normal range is visible even when every value is inside it
  const { offset, step, sections } = yRange(showBand ? [...values, ...band] : values, mode);
  // enough decimals that every tick is exact (step 0.25 → 2), but never fewer than requested
  const axisDecimals = Math.max(decimals, decimalsOf(step));
  const plotWidth = Math.max(0, width - Y_LABEL_WIDTH - spacing.sm);
  const lastIndex = data.length - 1;

  // Explicit x positions (relative to the plot area) so our own label row lines up exactly.
  let xs: number[];
  let lineSpacing = 0;
  let bar = { width: 0, gap: 0, initial: 0 };
  if (mode === 'line') {
    lineSpacing = n > 1 ? (plotWidth - 2 * EDGE) / (n - 1) : 0;
    xs = data.map((_, i) => EDGE + i * lineSpacing);
  } else {
    const slot = plotWidth / Math.max(n, 1);
    const w = Math.max(1, Math.min(28, slot * 0.6));
    const gap = Math.max(0.5, slot - w);
    bar = { width: w, gap, initial: gap / 2 };
    xs = data.map((_, i) => bar.initial + i * (w + gap) + w / 2);
  }

  const common = {
    height,
    width: plotWidth,
    parentWidth: plotWidth,
    disableScroll: true,
    isAnimated: false,
    noOfSections: sections,
    stepValue: step,
    yAxisOffset: offset,
    // never draw sections below the axis floor (missing values would otherwise add some)
    noOfSectionsBelowXAxis: 0,
    yAxisLabelWidth: Y_LABEL_WIDTH,
    // full-precision tick values from the library (without this it truncates fractional steps),
    // then rounded to exactly the decimals the step needs
    showFractionalValues: true,
    roundToDigits: 6,
    formatYLabel: (label: string) => Number(label).toFixed(axisDecimals),
    yAxisTextStyle: styles.yLabel,
    yAxisThickness: 0,
    xAxisThickness: 1,
    xAxisColor: colors.border,
    rulesColor: colors.divider,
    rulesType: 'solid' as const,
    xAxisLabelsHeight: 0, // labels are drawn below by XLabels
  };

  // The band is drawn as a thick reference line: the library puts its bottom edge at `position`
  // and draws `thickness` px upwards, so it lines up exactly with the y-axis.
  const top = offset + step * sections;
  const bandLo = showBand ? Math.max(band[0], offset) : 0;
  const bandHi = showBand ? Math.min(band[1], top) : 0;
  const bandPx = ((bandHi - bandLo) / (step * sections)) * height;
  const bandProps =
    showBand && bandPx >= 1
      ? {
          showReferenceLine1: true,
          referenceLine1Position: bandLo,
          referenceLine1Config: { thickness: bandPx, width: plotWidth, color: colors.normalBand, type: 'solid' as const, zIndex: 0 },
        }
      : {};

  return (
    <View onLayout={onLayout} style={styles.wrap} accessible accessibilityLabel={a11y} accessibilityRole="image">
      {width > 0 && (
        <>
          {mode === 'line' ? (
            <LineChart
              {...common}
              {...bandProps}
              data={data.map((v, i) => {
                const last = highlightLast && i === lastIndex && v != null;
                return {
                  value: v ?? undefined,
                  // dense series: line only — but a point with no neighbours has no line, so keep its dot
                  hideDataPoint: !last && n > 14 && !(v != null && data[i - 1] == null && data[i + 1] == null),
                  dataPointColor: last ? highlightColor : color,
                  dataPointRadius: last ? 5 : 3,
                };
              })}
              spacing={lineSpacing}
              initialSpacing={EDGE}
              endSpacing={EDGE}
              interpolateMissingValues={false}
              curved={n <= 31}
              color={color}
              thickness={2}
              areaChart
              startFillColor={color}
              endFillColor={color}
              startOpacity={0.12}
              endOpacity={0.12}
            />
          ) : (
            <BarChart
              {...common}
              data={data.map((v, i) => ({
                value: v ?? 0,
                frontColor: v == null ? 'transparent' : highlightLast && i === lastIndex ? highlightColor : color,
              }))}
              barWidth={bar.width}
              spacing={bar.gap}
              initialSpacing={bar.initial}
              endSpacing={0}
              barBorderRadius={Math.min(4, bar.width / 2)}
            />
          )}
          {labels && <XLabels labels={labels} xs={xs} plotWidth={plotWidth} />}
        </>
      )}
    </View>
  );
}

/** Centre each label under its point, keep it inside the plot, and drop any that would overlap. */
function placeLabels(labels: string[], xs: number[], plotWidth: number) {
  const placed: { i: number; left: number }[] = [];
  let prevRight = -Infinity;
  labels.forEach((text, i) => {
    if (!text || xs[i] == null) return;
    const left = Math.min(Math.max(xs[i] - X_LABEL_WIDTH / 2, 0), plotWidth - X_LABEL_WIDTH);
    if (left < prevRight + 2) return; // too close to the previous label on narrow screens
    placed.push({ i, left });
    prevRight = left + X_LABEL_WIDTH;
  });
  return placed;
}

/** X-axis labels centred under their points, kept inside the plot (library labels clip when dense). */
function XLabels({ labels, xs, plotWidth }: { labels: string[]; xs: number[]; plotWidth: number }) {
  return (
    <View style={[styles.xLabels, { width: plotWidth }]} importantForAccessibility="no-hide-descendants">
      {placeLabels(labels, xs, plotWidth).map(({ i, left }) => (
        <Text key={i} numberOfLines={1} style={[styles.xLabelText, { left }]}>
          {labels[i]}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden' },
  yLabel: { ...typography.caption, color: colors.textMuted },
  xLabels: { height: 18, marginLeft: Y_LABEL_WIDTH, marginTop: spacing.xs },
  xLabelText: {
    ...typography.caption,
    color: colors.textMuted,
    position: 'absolute',
    width: X_LABEL_WIDTH,
    textAlign: 'center',
  },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  emptyText: { ...typography.label, color: colors.textMuted },
});
