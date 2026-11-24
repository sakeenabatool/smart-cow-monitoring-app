// A cow's own recent baseline, used to explain a result in plain words (not by the model).

export type Baseline = { mean: number; lo: number; hi: number; n: number };

/** Mean ± 1 SD of the non-null values; null when fewer than 3 days are available. */
export function baselineOf(values: (number | null | undefined)[]): Baseline | null {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x));
  if (v.length < 3) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { mean, lo: Math.max(0, mean - sd), hi: mean + sd, n: v.length };
}

/** % change of `value` vs the baseline mean; null when either is missing. */
export function pctVs(value: number | null | undefined, base: Baseline | null) {
  if (value == null || !base || base.mean === 0) return null;
  return ((value - base.mean) / base.mean) * 100;
}
