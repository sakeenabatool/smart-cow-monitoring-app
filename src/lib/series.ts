// Turn irregular timestamped readings into a fixed time grid for charts.

export type Bucketed = { values: (number | null)[]; starts: number[] };

/**
 * Average `pick(r)` per bucket of `bucketMs` from `fromIso` to `toIso`.
 * Empty buckets are null (a gap, never a zero).
 */
export function bucketize<T extends { created_at: string }>(
  rows: T[],
  pick: (r: T) => number | null,
  fromIso: string,
  toIso: string,
  bucketMs: number,
): Bucketed {
  const from = new Date(fromIso).getTime();
  const n = Math.max(0, Math.round((new Date(toIso).getTime() - from) / bucketMs));
  const sum = new Array<number>(n).fill(0);
  const count = new Array<number>(n).fill(0);
  for (const r of rows) {
    const v = pick(r);
    if (v == null || !Number.isFinite(v)) continue;
    const i = Math.floor((new Date(r.created_at).getTime() - from) / bucketMs);
    if (i < 0 || i >= n) continue;
    sum[i] += v;
    count[i] += 1;
  }
  return {
    values: sum.map((s, i) => (count[i] ? s / count[i] : null)),
    starts: sum.map((_, i) => from + i * bucketMs),
  };
}
