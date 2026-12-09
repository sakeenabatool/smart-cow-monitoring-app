// Barn environment limits: the boundary tests from Table 7.3 of the FYP-1 report (ENV-01 to ENV-06).
// Report names → code names: Safe = 'normal', Watch = 'outside', Warning = 'warning', Critical = 'critical'.
//
// Test IDs in this file (45 tests):
//   ENV-01  Temperature limits                 (report Table 7.3)       10 tests
//   ENV-02  Humidity limits                    (report Table 7.3)        7 tests
//   ENV-03  CO2 limits                         (report Table 7.3)        8 tests
//   ENV-04  MQ-135 limits (Rs/R0)              (report Table 7.3)        4 tests
//   ENV-05  MQ-4 limits (Rs/R0, as implemented; report version differs)  4 tests
//   ENV-06  MQ-135 voltage → Rs/R0             (report Table 7.3)        5 tests
//   ENV-07  MQ normal-air baseline             (new, not in report)      4 tests
//   ENV-08  Checking a whole reading           (new, not in report)      3 tests
import { describe, expect, it } from '@jest/globals';
import type { SensorReading } from '@/data/environment';
import {
  checkReading,
  DEMO_MQ_NORMAL_V,
  envSensors,
  type EnvKey,
  type EnvLevel,
  levelOf,
  MIN_BASELINE_READINGS,
  type MqBaselines,
  mqBaselinesFrom,
  mqRatio,
  mqVoltageForRatio,
  outOfRange,
} from '@/lib/envThresholds';

const DEMO_BASELINES: MqBaselines = {
  mq135_v: { volts: DEMO_MQ_NORMAL_V.mq135_v, source: 'demo', readings: 0 },
  mq4_v: { volts: DEMO_MQ_NORMAL_V.mq4_v, source: 'demo', readings: 0 },
};

const limitsOf = (key: EnvKey, baselines: MqBaselines | null = DEMO_BASELINES) =>
  envSensors(baselines).find((s) => s.key === key)!.limits;

const levelFor = (key: EnvKey, value: number, baselines?: MqBaselines | null) =>
  levelOf(value, limitsOf(key, baselines)).level;

/** Level of an MQ reading given as an Rs/R0 ratio (converted to the voltage the sensor would output). */
const mqLevelForRatio = (key: 'mq135_v' | 'mq4_v', ratio: number) =>
  levelFor(key, mqVoltageForRatio(ratio, DEMO_BASELINES[key].volts));

type Case = [value: number, expected: EnvLevel];

// ENV-01 Temperature: normal 20–26 °C, warning < 18 or > 28, critical < 10 or > 35.
describe('ENV-01 temperature (°C)', () => {
  // ENV-01.1 – ENV-01.9: one test per row (input → expected level)
  it.each<Case>([
    [22, 'normal'], //   ENV-01.1  comfortable → Safe
    [19, 'outside'], //  ENV-01.2  a little cold → Watch
    [27, 'outside'], //  ENV-01.3  a little warm → Watch
    [17, 'warning'], //  ENV-01.4  cold → Warning
    [29, 'warning'], //  ENV-01.5  hot → Warning
    [9, 'critical'], //  ENV-01.6  very cold → Critical
    [36, 'critical'], // ENV-01.7  very hot → Critical
    [20, 'normal'], //   ENV-01.8  lower edge of normal → still Safe
    [26, 'normal'], //   ENV-01.9  upper edge of normal → still Safe
  ])('%p °C → %s', (value, expected) => {
    expect(levelFor('temp_c', value)).toBe(expected);
  });

  // ENV-01.10 Says whether the problem is "too low" or "too high" (used in the Home alert text).
  it('reports the direction of the problem', () => {
    expect(levelOf(9, limitsOf('temp_c')).direction).toBe('low');
    expect(levelOf(36, limitsOf('temp_c')).direction).toBe('high');
    expect(levelOf(22, limitsOf('temp_c')).direction).toBeNull();
  });
});

// ENV-02 Humidity: normal 30–60 %, warning < 25 or > 65, critical < 20 or > 75.
describe('ENV-02 humidity (%)', () => {
  // ENV-02.1 – ENV-02.7: one test per row
  it.each<Case>([
    [45, 'normal'], //   ENV-02.1  comfortable → Safe
    [27, 'outside'], //  ENV-02.2  a little dry → Watch
    [62, 'outside'], //  ENV-02.3  a little humid → Watch
    [22, 'warning'], //  ENV-02.4  dry → Warning
    [70, 'warning'], //  ENV-02.5  humid → Warning
    [15, 'critical'], // ENV-02.6  very dry → Critical
    [80, 'critical'], // ENV-02.7  very humid → Critical
  ])('%p %% → %s', (value, expected) => {
    expect(levelFor('humidity', value)).toBe(expected);
  });
});

// ENV-03 CO2: normal 400–800 ppm, warning > 1000, critical > 2000 (only high CO2 alerts).
describe('ENV-03 CO2 (ppm)', () => {
  // ENV-03.1 – ENV-03.7: one test per row
  it.each<Case>([
    [600, 'normal'], //   ENV-03.1  fresh air → Safe
    [900, 'outside'], //  ENV-03.2  a bit stuffy → Watch
    [1500, 'warning'], // ENV-03.3  poor ventilation → Warning
    [2500, 'critical'], // ENV-03.4 very poor ventilation → Critical
    [800, 'normal'], //   ENV-03.5  edge: top of normal → still Safe
    [1000, 'outside'], // ENV-03.6  edge: exactly the warning limit → still Watch
    [2000, 'warning'], // ENV-03.7  edge: exactly the critical limit → still Warning
  ])('%p ppm → %s', (value, expected) => {
    expect(levelFor('co2_ppm', value)).toBe(expected);
  });

  // ENV-03.8 Low CO2 (below outdoor level) is sensor drift, not a risk, so it never alerts.
  it('never alerts on low CO2 (outdoor level or sensor drift)', () => {
    expect(levelFor('co2_ppm', 300)).toBe('normal');
  });
});

// ENV-04 MQ-135 air quality: normal Rs/R0 ≥ 0.8, warning < 0.7, critical < 0.4 (lower = more gas).
describe('ENV-04 MQ-135 (Rs/R0)', () => {
  // ENV-04.1 – ENV-04.4: one test per row
  it.each<Case>([
    [0.95, 'normal'], //  ENV-04.1  clean air → Safe
    [0.75, 'outside'], // ENV-04.2  slightly polluted → Watch
    [0.55, 'warning'], // ENV-04.3  polluted → Warning
    [0.35, 'critical'], // ENV-04.4 heavily polluted → Critical
  ])('Rs/R0 %p → %s', (ratio, expected) => {
    expect(mqLevelForRatio('mq135_v', ratio)).toBe(expected);
  });
});

// ENV-05 MQ-4 methane: normal Rs/R0 ≥ 0.8, warning < 0.4, no critical level.
// The report's ENV-05 is written in ppm with a hold time. The app checks MQ-4 as Rs/R0 and has no
// critical level for it (that needs a ppm calibration curve), so these cases test what the app does.
describe('ENV-05 MQ-4 (Rs/R0, as implemented)', () => {
  // ENV-05.1 – ENV-05.4: one test per row
  it.each<Case>([
    [0.9, 'normal'], //   ENV-05.1  little methane → Safe
    [0.6, 'outside'], //  ENV-05.2  some methane → Watch
    [0.3, 'warning'], //  ENV-05.3  a lot of methane → Warning
    [0.05, 'warning'], // ENV-05.4  extreme methane → still Warning (no critical level for MQ-4)
  ])('Rs/R0 %p → %s', (ratio, expected) => {
    expect(mqLevelForRatio('mq4_v', ratio)).toBe(expected);
  });
});

// ENV-06 Converting the MQ-135 output voltage into Rs/R0, then into a level.
describe('ENV-06 MQ-135 voltage to Rs/R0 (Vc 5 V, RL = R0 = 10 kOhm, so normal-air output 2.5 V)', () => {
  const normalV = 2.5;
  const baselines: MqBaselines = { ...DEMO_BASELINES, mq135_v: { volts: normalV, source: 'data', readings: 100 } };

  // ENV-06.1 – ENV-06.3: one test per row (checks both the ratio and the level)
  it.each<[vout: number, ratio: number, expected: EnvLevel]>([
    [2.2, 1.27, 'normal'], //   ENV-06.1  lower voltage than normal air → cleaner → Safe
    [3.0, 0.67, 'warning'], //  ENV-06.2  higher voltage → more gas → Warning
    [4.0, 0.25, 'critical'], // ENV-06.3  much higher voltage → Critical
  ])('Vout %p V → Rs/R0 %p → %s', (vout, ratio, expected) => {
    expect(mqRatio(vout, normalV)).toBeCloseTo(ratio, 2);
    expect(levelFor('mq135_v', vout, baselines)).toBe(expected);
  });

  // ENV-06.4 The two formulas undo each other (voltage → ratio → voltage gives the same voltage).
  it('converts a ratio back to the same voltage', () => {
    expect(mqVoltageForRatio(mqRatio(3.0, normalV)!, normalV)).toBeCloseTo(3.0, 6);
  });

  // ENV-06.5 0 V, the full 5 V supply and negative voltages are faulty readings → no ratio.
  it('rejects voltages the sensor cannot output', () => {
    expect(mqRatio(0, normalV)).toBeNull();
    expect(mqRatio(5, normalV)).toBeNull();
    expect(mqRatio(-1, normalV)).toBeNull();
  });
});

// ENV-07 MQ normal-air baseline: the "clean air" voltage the MQ limits are measured from.
describe('MQ normal-air baseline (median of readings, or the demo value)', () => {
  const reading = (mq135_v: number | null, mq4_v: number | null): SensorReading => ({
    created_at: '2026-12-01T00:00:00Z',
    temp_c: 22,
    humidity: 45,
    mq135_v,
    mq4_v,
    co2_ppm: 600,
    scd_temp: null,
    scd_humidity: null,
  });

  // ENV-07.1 Too few readings (19) → falls back to the demo voltage.
  it(`uses the demo value with fewer than ${MIN_BASELINE_READINGS} readings`, () => {
    const b = mqBaselinesFrom(Array.from({ length: MIN_BASELINE_READINGS - 1 }, () => reading(1.5, 1.2)));
    expect(b.mq135_v).toEqual({ volts: DEMO_MQ_NORMAL_V.mq135_v, source: 'demo', readings: 0 });
    expect(b.mq4_v.source).toBe('demo');
  });

  // ENV-07.2 Enough readings (20) → uses the median of the barn's own readings.
  it(`uses the median with ${MIN_BASELINE_READINGS} or more readings`, () => {
    const rows = Array.from({ length: MIN_BASELINE_READINGS }, (_, i) => reading(1 + i * 0.1, 0.9));
    const b = mqBaselinesFrom(rows);
    expect(b.mq135_v.source).toBe('data');
    expect(b.mq135_v.readings).toBe(MIN_BASELINE_READINGS);
    expect(b.mq135_v.volts).toBeCloseTo(1.95, 6); // median of 1.0 … 2.9
    expect(b.mq4_v.volts).toBeCloseTo(0.9, 6);
  });

  // ENV-07.3 Empty, 0 V, 5 V and out-of-range readings are left out of the median.
  it('ignores missing and impossible voltages', () => {
    const good = Array.from({ length: MIN_BASELINE_READINGS }, () => reading(1.2, 0.9));
    const bad = [reading(null, null), reading(0, 0), reading(5, 5), reading(7, -1)];
    const b = mqBaselinesFrom([...good, ...bad]);
    expect(b.mq135_v).toEqual({ volts: 1.2, source: 'data', readings: MIN_BASELINE_READINGS });
  });

  // ENV-07.4 Before the baseline has loaded, MQ sensors have no limits (no false alarms),
  // but temperature and the other fixed limits still work.
  it('has no MQ limits while the baselines are loading', () => {
    expect(limitsOf('mq135_v', null)).toBeNull();
    expect(levelFor('mq135_v', 3, null)).toBeNull();
    expect(limitsOf('temp_c', null)).not.toBeNull();
  });
});

// ENV-08 Checking every sensor of one reading (what the Home alert card uses).
describe('Checking a whole reading', () => {
  // ENV-08.1 A missing value (null, undefined or NaN) is "can't judge", never "normal".
  it('cannot judge a missing value', () => {
    expect(levelOf(null, limitsOf('temp_c'))).toEqual({ level: null, direction: null });
    expect(levelOf(undefined, limitsOf('temp_c')).level).toBeNull();
    expect(levelOf(Number.NaN, limitsOf('temp_c')).level).toBeNull();
  });

  // ENV-08.2 Only the sensors outside normal are listed, the worst one first.
  it('lists only out-of-range sensors, worst first', () => {
    const r: SensorReading = {
      created_at: '2026-12-01T00:00:00Z',
      temp_c: 27, // outside
      humidity: 45, // normal
      mq135_v: null, // can't judge
      mq4_v: null,
      co2_ppm: 2500, // critical
      scd_temp: null,
      scd_humidity: null,
    };
    const bad = outOfRange(checkReading(r, envSensors(DEMO_BASELINES)));
    expect(bad.map((c) => [c.sensor.key, c.level])).toEqual([
      ['co2_ppm', 'critical'],
      ['temp_c', 'outside'],
    ]);
  });

  // ENV-08.3 No reading at all → nothing is judged and no alert is shown.
  it('judges nothing when there is no reading', () => {
    const checks = checkReading(undefined, envSensors(DEMO_BASELINES));
    expect(checks.every((c) => c.level === null)).toBe(true);
    expect(outOfRange(checks)).toEqual([]);
  });
});
