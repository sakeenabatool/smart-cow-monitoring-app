// Small helpers the screens rely on: the plain-words baseline (src/lib/baseline.ts) and the app's
// "today" (src/lib/config.ts).
//
// Test IDs in this file (7 tests):
//   BASE-01  baselineOf: a cow's usual range   (new)  3 tests
//   BASE-02  pctVs: % change vs the usual      (new)  2 tests
//   DAY-01   The app's "today"                 (new)  2 tests
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { baselineOf, pctVs } from '@/lib/baseline';
import { DEMO_DAY, getAppDay, USE_DEMO_DAY, utcToday } from '@/lib/config';

// BASE-01 baselineOf: the "usual range" shown on the cow details screen (average ± 1 SD).
describe('baselineOf', () => {
  // BASE-01.1 Fewer than 3 real values → no baseline. Empty and NaN values don't count.
  it('needs at least 3 days', () => {
    expect(baselineOf([4, 5])).toBeNull();
    expect(baselineOf([4, null, undefined, Number.NaN, 5])).toBeNull();
  });

  // BASE-01.2 4, 6, 4, 6 → average 5, range 4–6.
  it('gives the mean ± 1 standard deviation', () => {
    expect(baselineOf([4, 6, 4, 6])).toEqual({ mean: 5, lo: 4, hi: 6, n: 4 });
  });

  // BASE-01.3 The low end of the range is never negative (no "-2 km").
  it('never goes below 0', () => {
    expect(baselineOf([0, 0, 9])!.lo).toBe(0);
  });
});

// BASE-02 pctVs: how far a value is from the cow's usual average, in %.
describe('pctVs', () => {
  const base = baselineOf([4, 4, 4])!;

  // BASE-02.1 6 vs a usual 4 = +50 %; 2 vs 4 = -50 %.
  it('is the % change against the mean', () => {
    expect(pctVs(6, base)).toBeCloseTo(50, 6);
    expect(pctVs(2, base)).toBeCloseTo(-50, 6);
  });

  // BASE-02.2 Missing value, missing baseline or a baseline of 0 → null (nothing shown).
  it('is null when it cannot be worked out', () => {
    expect(pctVs(null, base)).toBeNull();
    expect(pctVs(5, null)).toBeNull();
    expect(pctVs(5, baselineOf([0, 0, 0]))).toBeNull();
  });
});

// DAY-01 The app's "today" (the latest day it may classify).
describe("The app's today", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  // DAY-01.1 Uses the UTC date: 23:30 on 9 Dec in a UTC-5 timezone is already 10 Dec in UTC,
  // which matches how daily_cow_features groups days.
  it('is the UTC date', () => {
    jest.useFakeTimers({ now: new Date('2026-12-09T23:30:00-05:00') }); // already 10 Dec in UTC
    expect(utcToday()).toBe('2026-12-10');
  });

  // DAY-01.2 USE_DEMO_DAY false → real UTC date; true → the fixed DEMO_DAY (2026-10-18).
  it('follows USE_DEMO_DAY', () => {
    expect(getAppDay()).toBe(USE_DEMO_DAY ? DEMO_DAY : utcToday());
  });
});
