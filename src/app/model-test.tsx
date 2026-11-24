// Hidden debug screen (no tab): open /model-test to check the model on this platform.
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { runRaw } from '@/classify';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

const TOLERANCE = 0.01;

const TESTS: { name: string; x: number[]; expected: number[] }[] = [
  {
    name: 'Normal',
    x: [3.24, 7.38, 0.9792, 30.6452, 42.7466, -0.064, 0.9184, 77.4194, 47.5822, -3.5019, 36.7505],
    expected: [0.997, 0.001, 0.001, 0.001],
  },
  {
    name: 'Estrus',
    x: [6.58, 6.23, 1.0, 141.9118, -14.4231, 6.0, -2.1585, 3.3088, 1.7931, -23.5294, 0.4138],
    expected: [0, 0.99, 0, 0.009],
  },
  {
    name: 'Health',
    x: [1.54, 4.08, 1.0, -47.619, -38.9222, -1.5458, -1.947, -47.3016, -27.7108, -47.3016, -47.2776],
    expected: [0, 0, 1, 0],
  },
  {
    name: 'Monitor',
    x: [2.42, 6.15, 1.0, -11.0294, -15.9836, -0.6583, -2.1529, 12.1324, 4.6479, -1.0949, 5.2482],
    expected: [0.12, 0.021, 0.044, 0.814],
  },
];

type Result = { name: string; expected: number[]; out: number[] | null; pass: boolean; error?: string };

const passes = (out: number[], expected: number[]) =>
  out.length === expected.length && out.every((v, i) => Math.abs(v - expected[i]) <= TOLERANCE);

export default function ModelTestScreen() {
  const [results, setResults] = useState<Result[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const check = async (t: (typeof TESTS)[number], mode: string): Promise<Result> => {
      const name = `${t.name} (${mode})`;
      try {
        const out = await runRaw(t.x);
        return { name, expected: t.expected, out, pass: passes(out, t.expected) };
      } catch (e) {
        return { name, expected: t.expected, out: null, pass: false, error: String(e) };
      }
    };
    (async () => {
      const rs: Result[] = [];
      // one at a time
      for (const t of TESTS) rs.push(await check(t, 'sequential'));
      // all at once, like the herd screen: catches shared-output-buffer bugs
      rs.push(...(await Promise.all(TESTS.map((t) => check(t, 'parallel')))));
      if (!cancelled) setResults(rs);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView>
          <ThemedText type="title">Model test ({Platform.OS})</ThemedText>
          {!results && <ThemedText>Running model...</ThemedText>}
          {results?.map((r) => (
            <ThemedView key={r.name} style={styles.row}>
              <Text style={[styles.status, { color: r.pass ? '#2e9e44' : '#d93025' }]}>
                {r.pass ? 'PASS' : 'FAIL'} {r.name}
              </Text>
              <ThemedText type="code">
                got:      {r.out ? `[${r.out.map((v) => v.toFixed(3)).join(', ')}]` : r.error}
              </ThemedText>
              <ThemedText type="code">expected: [{r.expected.join(', ')}]</ThemedText>
            </ThemedView>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, padding: 16 },
  row: { marginTop: 16, gap: 2 },
  status: { fontWeight: '700', fontSize: 16 },
});
