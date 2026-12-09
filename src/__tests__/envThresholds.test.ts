// Barn environment limits: the boundary tests from Table 7.3 of the FYP-1 report (ENV-01 to ENV-06).
// Report names → code names: Safe = 'normal', Watch = 'outside', Warning = 'warning', Critical = 'critical'.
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

describe('ENV-01 temperature (°C)', () => {
  it.each<Case>([
    [22, 'normal'],
    [19, 'outside'],
    [27, 'outside'],
    [17, 'warning'],
    [29, 'warning'],
    [9, 'critical'],
    [36, 'critical'],
    [20, 'normal'], // edge
    [26, 'normal'], // edge
  ])('%p °C → %s', (value, expected) => {
    expect(levelFor('temp_c', value)).toBe(expected);
  });

  it('reports the direction of the problem', () => {
    expect(levelOf(9, limitsOf('temp_c')).direction).toBe('low');
    expect(levelOf(36, limitsOf('temp_c')).direction).toBe('high');
    expect(levelOf(22, limitsOf('temp_c')).direction).toBeNull();
  });
});

describe('ENV-02 humidity (%)', () => {
  it.each<Case>([
    [45, 'normal'],
    [27, 'outside'],
    [62, 'outside'],
    [22, 'warning'],
    [70, 'warning'],
    [15, 'critical'],
    [80, 'critical'],
  ])('%p %% → %s', (value, expected) => {
    expect(levelFor('humidity', value)).toBe(expected);
  });
});

describe('ENV-03 CO2 (ppm)', () => {
  it.each<Case>([
    [600, 'normal'],
    [900, 'outside'],
    [1500, 'warning'],
    [2500, 'critical'],
    [800, 'normal'], // edge
    [1000, 'outside'], // edge
    [2000, 'warning'], // edge
  ])('%p ppm → %s', (value, expected) => {
    expect(levelFor('co2_ppm', value)).toBe(expected);
  });

  it('never alerts on low CO2 (outdoor level or sensor drift)', () => {
    expect(levelFor('co2_ppm', 300)).toBe('normal');
  });
});

describe('ENV-04 MQ-135 (Rs/R0)', () => {
  it.each<Case>([
    [0.95, 'normal'],
    [0.75, 'outside'],
    [0.55, 'warning'],
    [0.35, 'critical'],
  ])('Rs/R0 %p → %s', (ratio, expected) => {
    expect(mqLevelForRatio('mq135_v', ratio)).toBe(expected);
  });
});

// The report's ENV-05 is written in ppm with a hold time. The app checks MQ-4 as Rs/R0 and has no
// critical level for it (that needs a ppm calibration curve), so these cases test what the app does.
describe('ENV-05 MQ-4 (Rs/R0, as implemented)', () => {
  it.each<Case>([
    [0.9, 'normal'],
    [0.6, 'outside'],
    [0.3, 'warning'],
    [0.05, 'warning'], // no critical level for MQ-4
  ])('Rs/R0 %p → %s', (ratio, expected) => {
    expect(mqLevelForRatio('mq4_v', ratio)).toBe(expected);
  });
});

describe('ENV-06 MQ-135 voltage to Rs/R0 (Vc 5 V, RL = R0 = 10 kOhm, so normal-air output 2.5 V)', () => {
  const normalV = 2.5;
  const baselines: MqBaselines = { ...DEMO_BASELINES, mq135_v: { volts: normalV, source: 'data', readings: 100 } };

  it.each<[vout: number, ratio: number, expected: EnvLevel]>([
    [2.2, 1.27, 'normal'],
    [3.0, 0.67, 'warning'],
    [4.0, 0.25, 'critical'],
  ])('Vout %p V → Rs/R0 %p → %s', (vout, ratio, expected) => {
    expect(mqRatio(vout, normalV)).toBeCloseTo(ratio, 2);
    expect(levelFor('mq135_v', vout, baselines)).toBe(expected);
  });

  it('converts a ratio back to the same voltage', () => {
    expect(mqVoltageForRatio(mqRatio(3.0, normalV)!, normalV)).toBeCloseTo(3.0, 6);
  });

  it('rejects voltages the sensor cannot output', () => {
    expect(mqRatio(0, normalV)).toBeNull();
    expect(mqRatio(5, normalV)).toBeNull();
    expect(mqRatio(-1, normalV)).toBeNull();
  });
});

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

  it(`uses the demo value with fewer than ${MIN_BASELINE_READINGS} readings`, () => {
    const b = mqBaselinesFrom(Array.from({ length: MIN_BASELINE_READINGS - 1 }, () => reading(1.5, 1.2)));
    expect(b.mq135_v).toEqual({ volts: DEMO_MQ_NORMAL_V.mq135_v, source: 'demo', readings: 0 });
    expect(b.mq4_v.source).toBe('demo');
  });

  it(`uses the median with ${MIN_BASELINE_READINGS} or more readings`, () => {
    const rows = Array.from({ length: MIN_BASELINE_READINGS }, (_, i) => reading(1 + i * 0.1, 0.9));
    const b = mqBaselinesFrom(rows);
    expect(b.mq135_v.source).toBe('data');
    expect(b.mq135_v.readings).toBe(MIN_BASELINE_READINGS);
    expect(b.mq135_v.volts).toBeCloseTo(1.95, 6); // median of 1.0 … 2.9
    expect(b.mq4_v.volts).toBeCloseTo(0.9, 6);
  });

  it('ignores missing and impossible voltages', () => {
    const good = Array.from({ length: MIN_BASELINE_READINGS }, () => reading(1.2, 0.9));
    const bad = [reading(null, null), reading(0, 0), reading(5, 5), reading(7, -1)];
    const b = mqBaselinesFrom([...good, ...bad]);
    expect(b.mq135_v).toEqual({ volts: 1.2, source: 'data', readings: MIN_BASELINE_READINGS });
  });

  it('has no MQ limits while the baselines are loading', () => {
    expect(limitsOf('mq135_v', null)).toBeNull();
    expect(levelFor('mq135_v', 3, null)).toBeNull();
    expect(limitsOf('temp_c', null)).not.toBeNull();
  });
});

describe('Checking a whole reading', () => {
  it('cannot judge a missing value', () => {
    expect(levelOf(null, limitsOf('temp_c'))).toEqual({ level: null, direction: null });
    expect(levelOf(undefined, limitsOf('temp_c')).level).toBeNull();
    expect(levelOf(Number.NaN, limitsOf('temp_c')).level).toBeNull();
  });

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

  it('judges nothing when there is no reading', () => {
    const checks = checkReading(undefined, envSensors(DEMO_BASELINES));
    expect(checks.every((c) => c.level === null)).toBe(true);
    expect(outOfRange(checks)).toEqual([]);
  });
});
