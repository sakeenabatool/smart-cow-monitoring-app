import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder } from 'react-native';
import Svg, { Path, Circle, Line as SvgLine } from 'react-native-svg';
import { colors, spacing, typography } from '../theme';

const CHART_HEIGHT = 130;
const H_PAD = 10;
const V_PAD = 18;

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function buildLinePath(points) {
  const present = points.filter((p) => p.y != null);
  if (present.length === 0) return '';
  return present.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/**
 * Single-axis line chart for 1–2 time series sharing the same unit.
 * Touch-drag scrubs a crosshair; the readout row above the plot always
 * shows a value (latest reading by default, scrubbed point while dragging)
 * so every value stays reachable without a hover.
 */
export default function TrendChart({ data, xKey = 'created_at', series, formatValue }) {
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(null);
  const layoutRef = useRef({ width: 0, count: data.length });

  const format = formatValue || ((v) => (v == null ? '—' : Number(v).toFixed(1)));

  const chart = useMemo(() => {
    if (!width || data.length === 0) return null;

    const values = [];
    data.forEach((row) => {
      series.forEach((s) => {
        if (row[s.key] != null) values.push(row[s.key]);
      });
    });
    if (values.length === 0) return null;

    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const pad = (max - min) * 0.15;
    min -= pad;
    max += pad;

    const innerWidth = width - H_PAD * 2;
    const innerHeight = CHART_HEIGHT - V_PAD * 2;
    const stepX = data.length > 1 ? innerWidth / (data.length - 1) : 0;
    const scaleY = (v) => V_PAD + innerHeight - ((v - min) / (max - min)) * innerHeight;

    const seriesPoints = series.map((s) => ({
      ...s,
      points: data.map((row, i) => ({
        x: H_PAD + i * stepX,
        y: row[s.key] != null ? scaleY(row[s.key]) : null,
      })),
    }));

    return { min, max, stepX, seriesPoints, top: V_PAD, bottom: V_PAD + innerHeight };
  }, [data, width, series]);

  layoutRef.current = { width, count: data.length };

  const updateActiveFromX = (x) => {
    const { width: w, count } = layoutRef.current;
    if (!w || count === 0) return;
    const innerWidth = w - H_PAD * 2;
    const stepX = count > 1 ? innerWidth / (count - 1) : 0;
    const rawIndex = stepX > 0 ? Math.round((x - H_PAD) / stepX) : 0;
    setActiveIndex(Math.max(0, Math.min(count - 1, rawIndex)));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => updateActiveFromX(e.nativeEvent.locationX),
      onPanResponderMove: (e) => updateActiveFromX(e.nativeEvent.locationX),
      onPanResponderRelease: () => setActiveIndex(null),
      onPanResponderTerminate: () => setActiveIndex(null),
    })
  ).current;

  const readoutIndex = activeIndex != null ? activeIndex : data.length - 1;
  const readoutRow = data[readoutIndex];

  return (
    <View>
      {series.length > 1 && (
        <View style={styles.legend}>
          {series.map((s) => (
            <View key={s.key} style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: s.color }]} />
              <Text style={styles.legendLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.readoutRow}>
        <Text style={styles.readoutTime}>{formatTime(readoutRow?.[xKey])}</Text>
        <View style={styles.readoutValues}>
          {series.map((s) => (
            <View key={s.key} style={styles.readoutValueItem}>
              <View style={[styles.legendSwatch, { backgroundColor: s.color }]} />
              <Text style={styles.readoutValue}>
                {format(readoutRow?.[s.key])}
                {s.unit ?? ''}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View
        style={styles.plotArea}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...panResponder.panHandlers}
      >
        {!chart ? (
          <View style={styles.emptyBox}>
            <Text style={typography.subtitle}>Not enough data yet.</Text>
          </View>
        ) : (
          <Svg width={width} height={CHART_HEIGHT}>
            <SvgLine
              x1={H_PAD}
              y1={chart.top}
              x2={width - H_PAD}
              y2={chart.top}
              stroke={colors.chartGrid}
              strokeWidth={1}
            />
            <SvgLine
              x1={H_PAD}
              y1={chart.bottom}
              x2={width - H_PAD}
              y2={chart.bottom}
              stroke={colors.chartGrid}
              strokeWidth={1}
            />

            {chart.seriesPoints.map((s) => (
              <Path
                key={s.key}
                d={buildLinePath(s.points)}
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}

            {activeIndex != null && (
              <SvgLine
                x1={H_PAD + activeIndex * chart.stepX}
                y1={chart.top}
                x2={H_PAD + activeIndex * chart.stepX}
                y2={chart.bottom}
                stroke={colors.border}
                strokeWidth={1}
              />
            )}

            {chart.seriesPoints.map((s) => {
              const idx = activeIndex != null ? activeIndex : s.points.length - 1;
              const p = s.points[idx];
              if (!p || p.y == null) return null;
              return (
                <React.Fragment key={`${s.key}-dot`}>
                  <Circle cx={p.x} cy={p.y} r={6} fill={colors.surface} />
                  <Circle cx={p.x} cy={p.y} r={4} fill={s.color} />
                </React.Fragment>
              );
            })}
          </Svg>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  readoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  readoutTime: {
    fontSize: 11.5,
    color: colors.placeholder,
  },
  readoutValues: {
    flexDirection: 'row',
  },
  readoutValueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.md,
  },
  readoutValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text,
  },
  plotArea: {
    width: '100%',
  },
  emptyBox: {
    height: CHART_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
