// Tests for the 11 model inputs (src/features.ts). Expected values are worked out by hand in the comments.
import { buildFeatures, FEATURES, type DailyRow } from '@/features';

const D = '2026-10-18';

/** 'YYYY-MM-DD' n days before D. */
const back = (n: number) => {
  const t = new Date(`${D}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
};

const row = (n: number, distance_km: number | null, rumination_hr: number | null, n_readings = 48): DailyRow => ({
  day: back(n),
  distance_km,
  rumination_hr,
  n_readings,
});

/** Feature by name, so tests read like the spec. */
const f = (x: number[] | null, name: (typeof FEATURES)[number]) => {
  if (!x) throw new Error('features were null');
  return x[FEATURES.indexOf(name)];
};

describe('feature vector shape', () => {
  it('has the 11 features in the model order', () => {
    expect(FEATURES).toEqual([
      'distance_km', 'rumination_hr', 'coverage',
      'dist_pct', 'rum_pct', 'dist_z', 'rum_z',
      'dist_pct_l1', 'rum_pct_l1', 'dist_pct_l2', 'rum_pct_l2',
    ]);
    expect(buildFeatures([row(0, 3, 7)], D)).toHaveLength(11);
  });

  it('passes today’s raw distance and rumination through', () => {
    const x = buildFeatures([row(0, 3.25, 7.5)], D);
    expect(f(x, 'distance_km')).toBe(3.25);
    expect(f(x, 'rumination_hr')).toBe(7.5);
  });
});

describe('coverage = readings / 48', () => {
  it.each([
    [48, 1],
    [24, 0.5], // a day with 24 of 48 readings
    [12, 0.25],
    [0, 0], // zero readings
    [60, 1.1], // 1.25, clipped to 1.1
  ])('%i readings → %f', (n, expected) => {
    expect(f(buildFeatures([row(0, 3, 7, n)], D), 'coverage')).toBeCloseTo(expected, 10);
  });
});

describe('days with no usable data return null ("No data")', () => {
  it('no row for the day', () => {
    expect(buildFeatures([row(1, 3, 7)], D)).toBeNull();
  });
  it('distance missing', () => {
    expect(buildFeatures([row(0, null, 7)], D)).toBeNull();
  });
  it('rumination missing', () => {
    expect(buildFeatures([row(0, 3, null)], D)).toBeNull();
  });
  it('zero readings and no values', () => {
    expect(buildFeatures([row(0, null, null, 0)], D)).toBeNull();
  });
  it('an empty history', () => {
    expect(buildFeatures([], D)).toBeNull();
  });
});

describe('percent change vs the 7-day median', () => {
  // previous 7 days: distance [2,2,2,4,4,4,10] → median 4; rumination all 8 → median 8
  const prev7 = [2, 2, 2, 4, 4, 4, 10].map((d, i) => row(i + 1, d, 8));

  it('today 6 km vs median 4 → +50 %; 6 h vs median 8 → −25 %', () => {
    const x = buildFeatures([...prev7, row(0, 6, 6)], D);
    expect(f(x, 'dist_pct')).toBeCloseTo(50, 10);
    expect(f(x, 'rum_pct')).toBeCloseTo(-25, 10);
  });

  it('uses the median, not the mean (an outlier of 10 km does not move it)', () => {
    const x = buildFeatures([...prev7.slice(0, 6), row(7, 1000, 8), row(0, 6, 6)], D);
    expect(f(x, 'dist_pct')).toBeCloseTo(50, 10);
  });

  it('ignores days older than 7 days', () => {
    const x = buildFeatures([...prev7, row(8, 500, 1), row(9, 500, 1), row(0, 6, 6)], D);
    expect(f(x, 'dist_pct')).toBeCloseTo(50, 10);
  });

  it('needs at least 3 of the previous 7 days: 2 → 0, 3 → computed', () => {
    const two = buildFeatures([row(1, 4, 8), row(2, 4, 8), row(0, 6, 6)], D);
    expect(f(two, 'dist_pct')).toBe(0);
    expect(f(two, 'rum_pct')).toBe(0);
    const three = buildFeatures([row(1, 2, 8), row(3, 4, 8), row(6, 6, 8), row(0, 6, 6)], D); // gaps are skipped
    expect(f(three, 'dist_pct')).toBeCloseTo(50, 10); // median of [2,4,6] = 4
  });

  it('is clipped to −100 … +200', () => {
    expect(f(buildFeatures([...prev7, row(0, 20, 8)], D), 'dist_pct')).toBe(200); // +400 %
    expect(f(buildFeatures([...prev7, row(0, 0, 8)], D), 'dist_pct')).toBe(-100);
  });

  it('a zero median gives +200 for any movement and 0 for none', () => {
    const zeros = [1, 2, 3].map((n) => row(n, 0, 8));
    expect(f(buildFeatures([...zeros, row(0, 1, 8)], D), 'dist_pct')).toBe(200);
    expect(f(buildFeatures([...zeros, row(0, 0, 8)], D), 'dist_pct')).toBe(0);
  });
});

describe('z-score vs the previous 14 days', () => {
  // 14 previous days alternating 1, 3 km → mean 2, sample SD = sqrt(14/13) ≈ 1.03775
  const prev14 = Array.from({ length: 14 }, (_, i) => row(i + 1, i % 2 ? 3 : 1, 8));

  it('today 4 km → (4 − 2) / 1.03775 ≈ 1.9272', () => {
    const x = buildFeatures([...prev14, row(0, 4, 8)], D);
    expect(f(x, 'dist_z')).toBeCloseTo(2 / Math.sqrt(14 / 13), 6);
    expect(f(x, 'dist_z')).toBeCloseTo(1.9272, 3);
  });

  it('ignores day 15 and older', () => {
    const x = buildFeatures([...prev14, row(15, 100, 0), row(16, 100, 0), row(0, 4, 8)], D);
    expect(f(x, 'dist_z')).toBeCloseTo(1.9272, 3);
  });

  it('needs at least 5 of the previous 14 days: 4 → 0, 5 → computed', () => {
    const four = [1, 2, 3, 4].map((n) => row(n, n % 2 ? 1 : 3, 8));
    expect(f(buildFeatures([...four, row(0, 4, 8)], D), 'dist_z')).toBe(0);
    const five = [1, 2, 3, 4, 5].map((n) => row(n, 2, 8)).concat(row(6, 2, 8));
    // flat history: SD 0 is floored at 0.05 → (2.1 − 2) / 0.05 = 2
    expect(f(buildFeatures([...five, row(0, 2.1, 8)], D), 'dist_z')).toBeCloseTo(2, 6);
  });

  it('floors the SD at 0.05 and clips to −6 … +6', () => {
    const flat = Array.from({ length: 14 }, (_, i) => row(i + 1, 2, 8));
    const x = buildFeatures([...flat, row(0, 3, 6)], D); // (3−2)/0.05 = 20 → 6; (6−8)/0.05 = −40 → −6
    expect(f(x, 'dist_z')).toBe(6);
    expect(f(x, 'rum_z')).toBe(-6);
  });
});

describe('the two prior-day changes', () => {
  // 17-day window, every day 4 km / 8 h except yesterday 6 km and the day before 2 km.
  const window = Array.from({ length: 17 }, (_, n) => row(n, n === 1 ? 6 : n === 2 ? 2 : 4, 8));

  it('yesterday: 6 vs median(2,4,4,4,4,4,4)=4 → +50 %', () => {
    expect(f(buildFeatures(window, D), 'dist_pct_l1')).toBeCloseTo(50, 10);
  });
  it('the day before: 2 vs median 4 → −50 %', () => {
    expect(f(buildFeatures(window, D), 'dist_pct_l2')).toBeCloseTo(-50, 10);
  });
  it('today: 4 vs median(6,2,4,4,4,4,4)=4 → 0 %', () => {
    expect(f(buildFeatures(window, D), 'dist_pct')).toBeCloseTo(0, 10);
  });
  it('unchanged rumination gives 0 for every rumination change', () => {
    const x = buildFeatures(window, D);
    expect([f(x, 'rum_pct'), f(x, 'rum_pct_l1'), f(x, 'rum_pct_l2')]).toEqual([0, 0, 0]);
  });
  it('a missing prior day gives 0 for that day’s change', () => {
    const x = buildFeatures(window.filter((r) => r.day !== back(1)), D);
    expect(f(x, 'dist_pct_l1')).toBe(0);
  });
});

describe('17 days of data (the day + 16 before) are enough and needed', () => {
  // varied history so every feature depends on it
  const series = (n: number) => 3 + Math.sin(n * 1.7) * 1.5;
  const rows = (from: number) => Array.from({ length: from + 1 }, (_, n) => row(n, series(n), 7 + Math.cos(n) * 1.2, 40 + (n % 9)));

  it('days older than 16 days never change the result', () => {
    const seventeen = buildFeatures(rows(16), D);
    const thirty = buildFeatures([...rows(30)].map((r, i) => (i > 16 ? { ...r, distance_km: 99, rumination_hr: 0 } : r)), D);
    expect(thirty).toEqual(seventeen);
  });

  it('the oldest day that matters is 14 days back (z-score window)', () => {
    const base = buildFeatures(rows(16), D);
    const changed14 = buildFeatures(rows(16).map((r) => (r.day === back(14) ? { ...r, distance_km: 50 } : r)), D);
    const changed15 = buildFeatures(rows(16).map((r) => (r.day === back(15) ? { ...r, distance_km: 50 } : r)), D);
    expect(f(changed14, 'dist_z')).not.toBeCloseTo(f(base, 'dist_z'), 6);
    expect(changed15).toEqual(base);
  });

  it('with fewer than 17 days the history features fall back to 0', () => {
    const x = buildFeatures(rows(2), D); // only 2 previous days
    expect(x?.slice(3)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('with the full window every history feature is computed', () => {
    const x = buildFeatures(rows(16), D) as number[];
    x.slice(3).forEach((v) => expect(v).not.toBe(0));
  });
});
