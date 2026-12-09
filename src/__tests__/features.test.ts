// The 11 model inputs built from a cow's daily rows (src/features.ts). Everything the web model and
// the Android rules see comes from here, so a mistake here changes every result in the app.
//
// Test IDs in this file (24 tests):
//   FEAT-01  Days with no data                (report APP-03)   2 tests
//   FEAT-02  Feature vector and coverage      (new)             5 tests
//   FEAT-03  Short history / learning baseline (report APP-02)  4 tests
//   FEAT-04  % change vs the last 7 days      (new)             7 tests
//   FEAT-05  z-score vs the last 14 days      (new)             3 tests
//   FEAT-06  Yesterday and the day before     (new)             2 tests
//   FEAT-07  No look-ahead past the day       (new)             1 test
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

// FEAT-01 (report APP-03) A day without data must give no features, so the app shows "No data".
describe('APP-03 days with no data', () => {
  // FEAT-01.1 The cow has history but no row for the day itself.
  it('returns null when the day has no row ("No data", not a label)', () => {
    expect(buildFeatures(history(14, 4, 8).slice(0, -1), DAY)).toBeNull();
  });

  // FEAT-01.2 The day has a row but distance or rumination is empty.
  it('returns null when distance or rumination is missing', () => {
    expect(buildFeatures(history(14, 4, 8, row(DAY, null, 8)), DAY)).toBeNull();
    expect(buildFeatures(history(14, 4, 8, row(DAY, 4, null)), DAY)).toBeNull();
  });
});

// FEAT-02 The shape of the output and the "coverage" input (how complete the day's data is).
describe('Feature vector', () => {
  // FEAT-02.1 Exactly 11 numbers, in the order the model was trained on.
  it('has the 11 inputs in model order', () => {
    const x = buildFeatures(history(14, 4, 8, row(DAY, 5, 7, 24)), DAY);
    expect(x).toHaveLength(11);
    expect(FEATURES).toHaveLength(11);
    expect(named(x)).toMatchObject({ distance_km: 5, rumination_hr: 7, coverage: 0.5 });
  });

  // FEAT-02.2 – FEAT-02.5: coverage = readings ÷ 48, one test per row
  it.each([
    [48, 1], //   FEAT-02.2  full day
    [24, 0.5], // FEAT-02.3  half a day
    [0, 0], //    FEAT-02.4  no readings
    [60, 1.1], // FEAT-02.5  more than 48 readings is capped at 1.1
  ])('coverage of %p readings is %p', (n, expected) => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 4, 8, n)), DAY)).coverage).toBeCloseTo(expected, 6);
  });
});

// FEAT-03 (report APP-02) A cow without enough history gets neutral (0) comparisons, so she is
// not flagged while the app is still learning her baseline.
describe('APP-02 short history (learning baseline)', () => {
  // FEAT-03.1 Only 2 previous days → % changes are not worked out (stay 0).
  it('leaves % changes at 0 with fewer than 3 previous days', () => {
    const f = named(buildFeatures(history(2, 4, 8, row(DAY, 12, 2)), DAY));
    expect(f.dist_pct).toBe(0);
    expect(f.rum_pct).toBe(0);
  });

  // FEAT-03.2 3 previous days is enough for % changes (8 km vs a usual 4 km = +100 %).
  it('computes % changes from 3 previous days', () => {
    expect(named(buildFeatures(history(3, 4, 8, row(DAY, 8, 8)), DAY)).dist_pct).toBeCloseTo(100, 6);
  });

  // FEAT-03.3 Only 4 previous days → z-scores are not worked out (stay 0).
  it('leaves z-scores at 0 with fewer than 5 of the previous 14 days', () => {
    const f = named(buildFeatures(history(4, 4, 8, row(DAY, 12, 2)), DAY));
    expect(f.dist_z).toBe(0);
    expect(f.rum_z).toBe(0);
  });

  // FEAT-03.4 A cow on her first day: every comparison is 0, even with extreme values.
  it('a brand-new cow gets all-zero comparisons', () => {
    const f = named(buildFeatures([row(DAY, 9, 3)], DAY));
    expect([f.dist_pct, f.rum_pct, f.dist_z, f.rum_z, f.dist_pct_l1, f.rum_pct_l1, f.dist_pct_l2, f.rum_pct_l2]).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });
});

// FEAT-04 % change of today against the median of the cow's previous 7 days.
describe('% change vs the median of the previous 7 days', () => {
  // FEAT-04.1 Basic maths: 8 vs 4 km = +100 %, 6 vs 8 h = -25 %.
  it('walking twice as much is +100 %, chewing 25 % less is -25 %', () => {
    const f = named(buildFeatures(history(14, 4, 8, row(DAY, 8, 6)), DAY));
    expect(f.dist_pct).toBeCloseTo(100, 6);
    expect(f.rum_pct).toBeCloseTo(-25, 6);
  });

  // FEAT-04.2 One extreme day (40 km) in the history does not shift the baseline (median, not mean).
  it('uses the median, so one odd day does not move the baseline', () => {
    const rows = history(7, 4, 8, row(DAY, 4, 8));
    rows[3] = row(rows[3].day, 40, 8); // one extreme day
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });

  // FEAT-04.3 Days 8–14 back (here 100 km) are ignored for % change.
  it('only looks at the last 7 days', () => {
    const old = Array.from({ length: 7 }, (_, i) => row(before(14 - i), 100, 8)); // 8–14 days back
    const rows = [...old, ...history(7, 4, 8, row(DAY, 4, 8))];
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });

  // FEAT-04.4 10× the usual walking (+900 %) is capped at +200 %.
  it('is clipped to 200 %', () => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 40, 8)), DAY)).dist_pct).toBe(200);
  });

  // FEAT-04.5 No walking at all is -100 %.
  it('gives -100 % for a day with no movement', () => {
    expect(named(buildFeatures(history(14, 4, 8, row(DAY, 0, 8)), DAY)).dist_pct).toBe(-100);
  });

  // FEAT-04.6 A usual value of 0 would divide by zero: gives 200 or 0, never Infinity or NaN.
  it('handles a baseline of 0 without Infinity or NaN', () => {
    expect(named(buildFeatures(history(14, 0, 8, row(DAY, 1, 8)), DAY)).dist_pct).toBe(200);
    expect(named(buildFeatures(history(14, 0, 8, row(DAY, 0, 8)), DAY)).dist_pct).toBe(0);
  });

  // FEAT-04.7 Gaps in the history (and empty rows) are skipped, not treated as 0 km.
  it('skips missing days instead of counting them as 0', () => {
    const rows = history(7, 4, 8, row(DAY, 4, 8)).filter((r, i) => i % 2 === 0 || r.day === DAY); // gaps
    rows.push(row(before(2), null, null)); // a day with a row but no values
    expect(named(buildFeatures(rows, DAY)).dist_pct).toBeCloseTo(0, 6);
  });
});

// FEAT-05 z-score: how unusual today is compared with the cow's previous 14 days.
describe('z-score vs the previous 14 days', () => {
  // FEAT-05.1 A day exactly at her average scores 0.
  it('is 0 for an average day', () => {
    const rows = [...Array.from({ length: 14 }, (_, i) => row(before(14 - i), i % 2 ? 4 : 6, 8)), row(DAY, 5, 8)];
    expect(named(buildFeatures(rows, DAY)).dist_z).toBeCloseTo(0, 6);
  });

  // FEAT-05.2 A cow with identical days has no spread; a minimum of 0.05 stops a tiny change
  // (5.1 vs 5 km) from giving a huge score. Expected: 0.1 ÷ 0.05 = 2.
  it('uses a minimum spread of 0.05 so a very steady cow does not give huge scores', () => {
    expect(named(buildFeatures(history(14, 5, 8, row(DAY, 5.1, 8)), DAY)).dist_z).toBeCloseTo(2, 6);
  });

  // FEAT-05.3 Extreme days are capped at +6 and -6.
  it('is clipped to -6 … 6', () => {
    const f = named(buildFeatures(history(14, 5, 8, row(DAY, 50, 0)), DAY));
    expect(f.dist_z).toBe(6);
    expect(f.rum_z).toBe(-6);
  });
});

// FEAT-06 The lag inputs: the % changes of yesterday (l1) and the day before (l2).
describe('Lag features (yesterday and the day before)', () => {
  // FEAT-06.1 Yesterday +100 % walking / -50 % chewing; the day before +50 % walking.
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

  // FEAT-06.2 If yesterday and the day before have no data, their lag inputs are 0.
  it('are 0 when those days have no data', () => {
    const rows = history(14, 4, 8).filter((r) => r.day !== before(1) && r.day !== before(2));
    const f = named(buildFeatures(rows, DAY));
    expect(f.dist_pct_l1).toBe(0);
    expect(f.dist_pct_l2).toBe(0);
  });
});

// FEAT-07 Rows after the day being classified (the future) must not change its result.
// Backs the app rule "never classify a day after getAppDay()".
it('ignores rows after the day being classified', () => {
  const rows = history(14, 4, 8, row(DAY, 8, 6));
  const withFuture = [...rows, row('2026-11-21', 50, 0), row('2026-11-22', 50, 0)];
  expect(buildFeatures(withFuture, DAY)).toEqual(buildFeatures(rows, DAY));
});
