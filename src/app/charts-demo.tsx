// TEMPORARY preview of TrendChart (no tab). Open /charts-demo.
// Synthetic, deterministic data — no Supabase or model calls.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RoundIconButton } from '@/components/RoundIconButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SectionHeader } from '@/components/SectionHeader';
import { TrendChart } from '@/components/TrendChart';
import { DEMO_DAY } from '@/lib/config';
import { colors, palette, radii, shadows, spacing, typography } from '@/theme';

const DAYS = 7;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// The 7 UTC days ending on DEMO_DAY.
const days = Array.from({ length: DAYS }, (_, i) => {
  const d = new Date(DEMO_DAY + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (DAYS - 1 - i));
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()}`;
});

// 168 hourly barn temperatures: daily cycle + slow drift + deterministic wobble,
// with a 5-hour sensor gap on day 4 (null = no data, drawn as a gap).
const hourly: (number | null)[] = Array.from({ length: DAYS * 24 }, (_, h) => {
  if (h >= 3 * 24 + 10 && h < 3 * 24 + 15) return null;
  const hourOfDay = h % 24;
  const daily = 4.5 * Math.sin(((hourOfDay - 9) / 24) * 2 * Math.PI);
  return Math.round((25 + daily + 0.15 * (h / 24) + 0.6 * Math.sin(h * 1.7)) * 10) / 10;
});
const hourlyLabels = hourly.map((_, h) => (h % 24 === 12 ? days[Math.floor(h / 24)] : '')); // one label per day

const dailyAvg = days.map((_, d) => {
  const v = hourly.slice(d * 24, d * 24 + 24).filter((x): x is number => x != null);
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
});

const distance = [3.8, 4.1, 3.6, null, 4.0, 3.9, 5.8]; // km/day, one missing day, spike today

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {note && <Text style={styles.note}>{note}</Text>}
      <View style={styles.chart}>{children}</View>
    </View>
  );
}

export default function ChartsDemo() {
  return (
    <ScreenContainer
      header={<RoundIconButton icon="arrow-left" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <Text style={styles.display}>Charts</Text>
      <Text style={styles.sub}>Temporary preview · synthetic data · 7 days to {DEMO_DAY}</Text>

      <SectionHeader title="Line" icon="chart-line" />
      <Card title="Barn temperature (°C)" note="Hourly · 168 points · gap = no data">
        <TrendChart data={hourly} labels={hourlyLabels} decimals={0} unit="°C" color={palette.gray900} />
      </Card>
      <Card title="Distance (km)" note="Daily · today highlighted · missing day = gap">
        <TrendChart data={distance} labels={days} decimals={0} unit="km" highlightLast />
      </Card>

      <SectionHeader title="Bar" icon="chart-bar" style={styles.section} />
      <Card title="Barn temperature (°C)" note="Same hourly series as bars">
        <TrendChart mode="bar" data={hourly} labels={hourlyLabels} unit="°C" color={palette.amber500} />
      </Card>
      <Card title="Daily average (°C)" note="7 bars · today highlighted">
        <TrendChart mode="bar" data={dailyAvg} labels={days} unit="°C" highlightLast decimals={0} />
      </Card>

      <SectionHeader title="Empty" icon="chart-line" style={styles.section} />
      <Card title="Rumination (h)">
        <TrendChart data={[null, null, null]} labels={['a', 'b', 'c']} />
      </Card>
      <Card title="No rows at all">
        <TrendChart data={[]} mode="bar" emptyMessage="No readings yet" />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  display: { ...typography.display, color: colors.ink },
  sub: { ...typography.label, color: colors.textMuted, marginBottom: spacing.xxl },
  section: { marginTop: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  cardTitle: { ...typography.bodyStrong, color: colors.ink },
  note: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  chart: { marginTop: spacing.md },
});
