export type DailyRow = {
  day: string; // 'YYYY-MM-DD' (UTC day)
  distance_km: number | null;
  rumination_hr: number | null;
  n_readings: number;
};

type Key = 'distance_km' | 'rumination_hr';

export const FEATURES = [
  'distance_km', 'rumination_hr', 'coverage',
  'dist_pct', 'rum_pct', 'dist_z', 'rum_z',
  'dist_pct_l1', 'rum_pct_l1', 'dist_pct_l2', 'rum_pct_l2',
] as const;

export const CLASSES = ['Normal', 'Possible Estrus', 'Health Concern', 'Monitor'] as const;

const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

const addDays = (day: string, n: number) => {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

const sampleSd = (v: number[]) => {
  const m = mean(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
};

type ByDay = Map<string, DailyRow>;

// values of `key` on the n calendar days BEFORE `day` (missing days are skipped)
function previous(byDay: ByDay, day: string, key: Key, n: number): number[] {
  const out: number[] = [];
  for (let i = 1; i <= n; i++) {
    const v = byDay.get(addDays(day, -i))?.[key];
    if (v != null) out.push(v);
  }
  return out;
}

// % change vs the median of the previous 7 days (needs >= 3 of them), clipped to -100..200
function pct(byDay: ByDay, day: string, key: Key): number {
  const today = byDay.get(day)?.[key];
  if (today == null) return 0;
  const prev = previous(byDay, day, key, 7);
  if (prev.length < 3) return 0;
  const m = median(prev);
  const raw = ((today - m) / m) * 100; // m = 0 gives Infinity, clipped to 200
  return Number.isNaN(raw) ? 0 : clip(raw, -100, 200);
}

// z-score vs the previous 14 days (needs >= 5 of them), clipped to -6..6
function z(byDay: ByDay, day: string, key: Key): number {
  const today = byDay.get(day)?.[key];
  if (today == null) return 0;
  const prev = previous(byDay, day, key, 14);
  if (prev.length < 5) return 0;
  return clip((today - mean(prev)) / Math.max(sampleSd(prev), 0.05), -6, 6);
}

/** Returns the 11 model inputs for `day`, or null if that day has no usable distance/rumination.
 *  `rows` = this cow's daily rows (the 16 days before `day`, plus `day`). */
export function buildFeatures(rows: DailyRow[], day: string): number[] | null {
  const byDay: ByDay = new Map(rows.map((r) => [r.day, r]));
  const t = byDay.get(day);
  if (!t || t.distance_km == null || t.rumination_hr == null) return null;
  const d1 = addDays(day, -1), d2 = addDays(day, -2);
  return [
    t.distance_km,
    t.rumination_hr,
    clip(t.n_readings / 48, 0, 1.1),
    pct(byDay, day, 'distance_km'), pct(byDay, day, 'rumination_hr'),
    z(byDay, day, 'distance_km'), z(byDay, day, 'rumination_hr'),
    pct(byDay, d1, 'distance_km'), pct(byDay, d1, 'rumination_hr'),
    pct(byDay, d2, 'distance_km'), pct(byDay, d2, 'rumination_hr'),
  ];
}