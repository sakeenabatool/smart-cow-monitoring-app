// The 11 model inputs built from a cow's daily rows (src/features.ts). Everything the web model and
// the Android rules see comes from here, so a mistake here changes every result in the app.
import { describe, expect, it } from '@jest/globals';
import { buildFeatures, type DailyRow, FEATURES } from '@/features';

const DAY = '2026-11-20';

/** 'YYYY-MM-DD' n days before DAY. */
const before = (n: number) => {
  const t = new Date(DAY + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
};

const row = (day: string, distance_km: number | null, rumination_hr: number | null, n_readings = 48): DailyRow => ({
  day,
  distance_km,
  rumination_hr,
  n_readings,
});

/** `n` previous days with the given values, plus `today` on DAY. */
const history = (n: number, dist: number, rum: number, today: DailyRow = row(DAY, dist, rum)) => [
  ...Array.from({ length: n }, (_, i) => row(before(n - i), dist, rum)),
  today,
];

/** Named view of a feature vector, so tests read by name instead of index. */
const named = (x: number[] | null) => {
  if (!x) throw new Error('expected features');
  return Object.fromEntries(FEATURES.map((k, i) => [k, x[i]])) as Record<(typeof FEATURES)[number], number>;
};

describe('APP-03 days with no data', () => {
  it('returns null when the day has no row ("No data", not a label)', () => {
    expect(buildFeatures(history(14, 4, 8).slice(0, -1), DAY)).toBeNull();
  });

  it('returns null when distance or rumination is missing', () => {
    expect(buildFeatures(history(14, 4, 8, row(DAY, null, 8)), DAY)).toBeNull();
    expect(buildFeatures(history(14, 4, 8, row(DAY, 4, null)), DAY)).toBeNull();
  });
});

describe('Feature vector', () => {
  it('has the 11 inputs in model order', () => {
    const x = buildFeatures(history(14, 4, 8, row(DAY, 5, 7, 24)), DAY);
    expect(x).toHaveLength(11);
    expect(FEATURES).toHaveLength(11);
    expect(named(x)).toMatchObject({ distance_km: 5, rumination_hr: 7, coverage: 0.5 });
  });

  it.each([
    [48, 1],
    [24, 0.5],
    [0, 0],
    [60, 1.1], // clipped
  ])('coverage of %p readings is %p', (n, expected) => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 4, 8, n)), DAY)).coverage).toBeCloseTo(expected, 6);
  });
});

describe('APP-02 short history (learning baseline)', () => {
  it('leaves % changes at 0 with fewer than 3 previous days', () => {
    const f = named(buildFeatures(history(2, 4, 8, row(DAY, 12, 2)), DAY));
    expect(f.dist_pct).toBe(0);
    expect(f.rum_pct).toBe(0);
  });

  it('computes % changes from 3 previous days', () => {
    expect(named(buildFeatures(history(3, 4, 8, row(DAY, 8, 8)), DAY)).dist_pct).toBeCloseTo(100, 6);
  });

  it('leaves z-scores at 0 with fewer than 5 of the previous 14 days', () => {
    const f = named(buildFeatures(history(4, 4, 8, row(DAY, 12, 2)), DAY));
    expect(f.dist_z).toBe(0);
    expect(f.rum_z).toBe(0);
  });

  it('a brand-new cow gets all-zero comparisons', () => {
    const f = named(buildFeatures([row(DAY, 9, 3)], DAY));
    expect([f.dist_pct, f.rum_pct, f.dist_z, f.rum_z, f.dist_pct_l1, f.rum_pct_l1, f.dist_pct_l2, f.rum_pct_l2]).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });
});

describe('% change vs the median of the previous 7 days', () => {
  it('walking twice as much is +100 %, chewing 25 % less is -25 %', () => {
    const f = named(buildFeatures(history(14, 4, 8, row(DAY, 8, 6)), DAY));
    expect(f.dist_pct).toBeCloseTo(100, 6);
    expect(f.rum_pct).toBeCloseTo(-25, 6);
  });

  it('uses the median, so one odd day does not move the baseline', () => {
    const rows = history(7, 4, 8, row(DAY, 4, 8));
    rows[3] = row(rows[3].day, 40, 8); // one extreme day
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });

  it('only looks at the last 7 days', () => {
    const old = Array.from({ length: 7 }, (_, i) => row(before(14 - i), 100, 8)); // 8–14 days back
    const rows = [...old, ...history(7, 4, 8, row(DAY, 4, 8))];
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });

  it('is clipped to 200 %', () => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 40, 8)), DAY)).dist_pct).toBe(200);
  });

  it('gives -100 % for a day with no movement', () => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 0, 8)), DAY)).dist_pct).toBe(-100);
  });

  it('handles a baseline of 0 without Infinity or NaN', () => {
    expect(named(buildFeatures(history(14, 0, 8, row(DAY, 1, 8)), DAY)).dist_pct).toBe(200);
    expect(named(buildFeatures(history(14, 0, 8, row(DAY, 0, 8)), DAY)).dist_pct).toBe(0);
  });

  it('skips missing days instead of counting them as 0', () => {
    const rows = history(7, 4, 8, row(DAY, 4, 8)).filter((r, i) => i % 2 === 0 || r.day === DAY); // gaps
    rows.push(row(before(2), null, null)); // a day with a row but no values
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });
});

describe('z-score vs the previous 14 days', () => {
  it('is 0 for an average day', () => {
    const rows = [...Array.from({ length: 14 }, (_, i) => row(before(14 - i), i % 2 ? 4 : 6, 8)), row(DAY, 5, 8)];
    expect(named(buildFeatures(rows, DAY)).dist_z).toBeCloseTo(0, 6);
  });

  it('uses a minimum spread of 0.05 so a very steady cow does not give huge scores', () => {
    expect(named(buildFeatures(history(14, 5, 8, row(DAY, 5.1, 8)), DAY)).dist_z).toBeCloseTo(2, 6);
  });

  it('is clipped to -6 … 6', () => {
    const f = named(buildFeatures(history(14, 5, 8, row(DAY, 50, 0)), DAY));
    expect(f.dist_z).toBe(6);
    expect(f.rum_z).toBe(-6);
  });
});

describe('Lag features (yesterday and the day before)', () => {
  it('are the % changes of the two previous days', () => {
    const rows = history(14, 4, 8);
    rows[rows.length - 2] = row(before(1), 8, 4); // yesterday: +100 % walking, -50 % chewing
    rows[rows.length - 3] = row(before(2), 6, 8); // day before: +50 % walking
    const f = named(buildFeatures(rows, DAY));
    expect(f.dist_pct_l1).toBeCloseTo(100, 6);
    expect(f.rum_pct_l1).toBeCloseTo(-50, 6);
    expect(f.dist_pct_l2).toBeCloseTo(50, 6);
    expect(f.rum_pct_l2).toBeCloseTo(0, 6);
  });

  it('are 0 when those days have no data', () => {
    const rows = history(14, 4, 8).filter((r) => r.day !== before(1) && r.day !== before(2));
    const f = named(buildFeatures(rows, DAY));
    expect(f.dist_pct_l1).toBe(0);
    expect(f.dist_pct_l2).toBe(0);
  });
});

it('ignores rows after the day being classified', () => {
  const rows = history(14, 4, 8, row(DAY, 8, 6));
  const withFuture = [...rows, row('2026-11-21', 50, 0), row('2026-11-22', 50, 0)];
  expect(buildFeatures(withFuture, DAY)).toEqual(buildFeatures(rows, DAY));
});
