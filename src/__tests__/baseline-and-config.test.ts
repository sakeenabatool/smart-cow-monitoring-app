// Small helpers the screens rely on: the plain-words baseline (src/lib/baseline.ts) and the app's
// "today" (src/lib/config.ts).
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { baselineOf, pctVs } from '@/lib/baseline';
import { DEMO_DAY, getAppDay, USE_DEMO_DAY, utcToday } from '@/lib/config';

describe('baselineOf', () => {
  it('needs at least 3 days', () => {
    expect(baselineOf([4, 5])).toBeNull();
    expect(baselineOf([4, null, undefined, Number.NaN, 5])).toBeNull();
  });

  it('gives the mean ± 1 standard deviation', () => {
    expect(baselineOf([4, 6, 4, 6])).toEqual({ mean: 5, lo: 4, hi: 6, n: 4 });
  });

  it('never goes below 0', () => {
    expect(baselineOf([0, 0, 9])!.lo).toBe(0);
  });
});

describe('pctVs', () => {
  const base = baselineOf([4, 4, 4])!;

  it('is the % change against the mean', () => {
    expect(pctVs(6, base)).toBeCloseTo(50, 6);
    expect(pctVs(2, base)).toBeCloseTo(-50, 6);
  });

  it('is null when it cannot be worked out', () => {
    expect(pctVs(null, base)).toBeNull();
    expect(pctVs(5, null)).toBeNull();
    expect(pctVs(5, baselineOf([0, 0, 0]))).toBeNull();
  });
});

describe("The app's today", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('is the UTC date', () => {
    jest.useFakeTimers({ now: new Date('2026-12-09T23:30:00-05:00') }); // already 10 Dec in UTC
    expect(utcToday()).toBe('2026-12-10');
  });

  it('follows USE_DEMO_DAY', () => {
    expect(getAppDay()).toBe(USE_DEMO_DAY ? DEMO_DAY : utcToday());
  });
});
