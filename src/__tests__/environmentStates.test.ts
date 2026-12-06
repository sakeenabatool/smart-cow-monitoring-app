// Environment states: Safe / Watch / Warning / Critical, one test per boundary in the thresholds table.
import {
  co2State,
  humidityState,
  mq135State,
  mq4State,
  mqRatioFromVoltage,
  temperatureState,
  type PpmSample,
} from '@/environment/states';
import { CO2_LIMITS, envSensors, levelOf, mqBaselinesFrom, mqRatio } from '@/lib/envThresholds';

describe('temperature (°C): Safe 20–26, Watch 18–20 / 26–28, Warning <18 / >28, Critical <10 / >35', () => {
  it.each([
    [9.9, 'Critical'],
    [10, 'Warning'],
    [17.9, 'Warning'],
    [18, 'Watch'],
    [19.9, 'Watch'],
    [20, 'Safe'],
    [23, 'Safe'],
    [26, 'Safe'],
    [26.1, 'Watch'],
    [28, 'Watch'],
    [28.1, 'Warning'],
    [35, 'Warning'],
    [35.1, 'Critical'],
  ])('%f °C → %s', (v, state) => {
    expect(temperatureState(v)).toBe(state);
  });
});

describe('humidity (%): Safe 30–60, Watch 25–30 / 60–65, Warning <25 / >65, Critical <20 / >75', () => {
  it.each([
    [19.9, 'Critical'],
    [20, 'Warning'],
    [24.9, 'Warning'],
    [25, 'Watch'],
    [29.9, 'Watch'],
    [30, 'Safe'],
    [60, 'Safe'],
    [60.1, 'Watch'],
    [65, 'Watch'],
    [65.1, 'Warning'],
    [75, 'Warning'],
    [75.1, 'Critical'],
  ])('%f %% → %s', (v, state) => {
    expect(humidityState(v)).toBe(state);
  });
});

describe('CO₂ (ppm): Safe 400–800, Watch 800–1000, Warning >1000, Critical >2000', () => {
  it.each([
    [400, 'Safe'],
    [800, 'Safe'],
    [801, 'Watch'],
    [1000, 'Watch'],
    [1001, 'Warning'],
    [2000, 'Warning'],
    [2001, 'Critical'],
  ])('%i ppm → %s', (v, state) => {
    expect(co2State(v)).toBe(state);
  });

  it('only high CO₂ alerts (the chart band still starts at 400)', () => {
    expect(CO2_LIMITS.low).toBeUndefined();
    expect(CO2_LIMITS.band).toEqual([400, 800]);
  });
});

describe('missing values have no state', () => {
  it.each([null, undefined, NaN])('%p → null', (v) => {
    expect(temperatureState(v)).toBeNull();
    expect(humidityState(v)).toBeNull();
    expect(co2State(v)).toBeNull();
    expect(mq135State(v)).toBeNull();
  });
});

describe('MQ conversion: Rs = RL·(Vc − Vout)/Vout, ratio = Rs/R0', () => {
  const cfg = { vc: 5, rl: 10_000, r0: 10_000 }; // 5 V, RL 10 kΩ, R0 10 kΩ
  it.each([
    [2.2, 1.2727], // Rs = 10k·2.8/2.2 = 12.727 kΩ
    [3.0, 0.6667], // Rs = 10k·2.0/3.0 = 6.667 kΩ
    [4.0, 0.25], //   Rs = 10k·1.0/4.0 = 2.5 kΩ
  ])('Vout %f V → ratio ≈ %f', (vout, ratio) => {
    expect(mqRatioFromVoltage(vout, cfg)).toBeCloseTo(ratio, 4);
  });

  it('the app’s voltage-based ratio (RL cancels out) gives the same numbers', () => {
    // R0 = 10 kΩ with RL = 10 kΩ means the normal-air voltage is Vc/2 = 2.5 V
    expect(mqRatio(2.2, 2.5)).toBeCloseTo(1.2727, 4);
    expect(mqRatio(3.0, 2.5)).toBeCloseTo(0.6667, 4);
    expect(mqRatio(4.0, 2.5)).toBeCloseTo(0.25, 4);
  });

  it('unusable voltages give no ratio', () => {
    expect(mqRatio(0, 1)).toBeNull();
    expect(mqRatio(5, 1)).toBeNull();
    expect(mqRatio(-1, 1)).toBeNull();
  });
});

describe('MQ-135 (Rs/R0): Safe ≥ 0.8, Watch 0.7–0.8, Warning < 0.7, Critical < 0.4', () => {
  it.each([
    [1.27, 'Safe'],
    [0.8, 'Safe'],
    [0.79, 'Watch'],
    [0.7, 'Watch'],
    [0.69, 'Warning'],
    [0.4, 'Warning'],
    [0.39, 'Critical'],
    [0.25, 'Critical'],
  ])('ratio %f → %s', (ratio, state) => {
    expect(mq135State(ratio)).toBe(state);
  });

  it('the Environment screen (volts, from the baseline) agrees with the ratio rule', () => {
    const readings = Array.from({ length: 30 }, () => ({ mq135_v: 2.5, mq4_v: 2.5 }) as never);
    const mq135 = envSensors(mqBaselinesFrom(readings)).find((s) => s.key === 'mq135_v');
    const toLevel = { normal: 'Safe', outside: 'Watch', warning: 'Warning', critical: 'Critical' } as const;
    for (const v of [2.2, 2.6, 2.85, 3.0, 4.0]) {
      const { level } = levelOf(v, mq135?.limits ?? null);
      expect(level && toLevel[level]).toBe(mq135State(mqRatio(v, 2.5)));
    }
  });
});

describe('MQ-4 (ppm): Safe < 300, Watch 300–1000, Warning > 1000, Critical > 5000 held 10–15 s', () => {
  const at = (ppm: number, t = 0): PpmSample[] => [{ t, ppm }];

  it.each([
    [0, 'Safe'],
    [299, 'Safe'],
    [300, 'Watch'],
    [1000, 'Watch'],
    [1001, 'Warning'],
    [5000, 'Warning'],
  ])('%i ppm → %s', (ppm, state) => {
    expect(mq4State(at(ppm))).toBe(state);
  });

  /** One sample per second at `ppm` for `seconds` seconds (inclusive of both ends). */
  const held = (ppm: number, seconds: number, startMs = 0): PpmSample[] =>
    Array.from({ length: seconds + 1 }, (_, i) => ({ t: startMs + i * 1000, ppm }));

  it('6000 ppm for 5 seconds is NOT critical (a short spike)', () => {
    expect(mq4State(held(6000, 5))).toBe('Warning');
  });

  it('6000 ppm for 15 seconds IS critical', () => {
    expect(mq4State(held(6000, 15))).toBe('Critical');
  });

  it('a dip below 5000 restarts the hold', () => {
    const samples = [...held(6000, 9), { t: 10_000, ppm: 4000 }, ...held(6000, 5, 11_000)];
    expect(mq4State(samples)).toBe('Warning');
  });

  it('only the newest reading decides once the level drops', () => {
    expect(mq4State([...held(6000, 20), { t: 21_000, ppm: 250 }])).toBe('Safe');
  });

  it('works with readings every 30 s and in any order', () => {
    const slow = [{ t: 30_000, ppm: 7000 }, { t: 0, ppm: 7000 }];
    expect(mq4State(slow)).toBe('Critical');
  });

  it('no samples → no state', () => {
    expect(mq4State([])).toBeNull();
  });
});
