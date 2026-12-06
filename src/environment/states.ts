// Barn environment states in the project's table terms: Safe / Watch / Warning / Critical.
// Pure functions (no React). Temperature, humidity, CO₂ and MQ-135 reuse the exact limits the app uses
// (src/lib/envThresholds.ts), so these functions and the screens always agree.
//
//   Sensor            Safe          Watch                    Warning              Critical
//   Temperature (°C)  20 to 26      18–20 and 26–28          below 18, above 28   below 10, above 35
//   Humidity (%)      30 to 60      25–30 and 60–65          below 25, above 65   below 20, above 75
//   CO₂ (ppm)         400 to 800    800–1000                 above 1000           above 2000
//   MQ-135 Rs/R0      0.8 or more   0.7–0.8                  below 0.7            below 0.4
//   MQ-4 (ppm)        below 300     300–1000                 above 1000           above 5000 held ≥ 10 s
//
// Range ends belong to the calmer state (20 and 26 °C are Safe, 1000 ppm CO₂ is Watch); "above" and
// "below" are strict.
import {
  CO2_LIMITS,
  HUMIDITY_LIMITS,
  levelOf,
  MQ135_RATIOS,
  mqRs,
  mqRsR0,
  TEMP_LIMITS,
  type EnvLevel,
  type EnvLimits,
} from '@/lib/envThresholds';

export type EnvState = 'Safe' | 'Watch' | 'Warning' | 'Critical';

const STATE: Record<EnvLevel, EnvState> = {
  normal: 'Safe',
  outside: 'Watch',
  warning: 'Warning',
  critical: 'Critical',
};

/** null when the value is missing or not a number. */
const fromLimits = (value: number | null | undefined, limits: EnvLimits): EnvState | null => {
  const { level } = levelOf(value, limits);
  return level ? STATE[level] : null;
};

export const temperatureState = (celsius: number | null | undefined) => fromLimits(celsius, TEMP_LIMITS);
export const humidityState = (percent: number | null | undefined) => fromLimits(percent, HUMIDITY_LIMITS);
export const co2State = (ppm: number | null | undefined) => fromLimits(ppm, CO2_LIMITS);

// ---------- MQ sensors ----------

/** Rs/R0 from the module output: Rs = RL · (Vc − Vout) / Vout, ratio = Rs / R0. */
export function mqRatioFromVoltage(vout: number, { vc, rl, r0 }: { vc: number; rl: number; r0: number }) {
  return mqRsR0(mqRs(vout, rl, vc), r0);
}

/** MQ-135 state from its Rs/R0 ratio (lower ratio = more gas). */
export function mq135State(ratio: number | null | undefined): EnvState | null {
  if (ratio == null || !Number.isFinite(ratio)) return null;
  const { normal, warning, critical } = MQ135_RATIOS;
  if (critical != null && ratio < critical) return 'Critical';
  if (ratio < warning) return 'Warning';
  if (ratio < normal) return 'Watch';
  return 'Safe';
}

// MQ-4 methane in ppm. The critical level must be HELD before it counts, to filter out short cooking
// vapour spikes. Not used by the screens yet: the app stores MQ-4 as a raw voltage and has no ppm
// calibration curve (see docs/environment-thresholds.md).
export const MQ4_PPM = { watch: 300, warning: 1000, critical: 5000 } as const;
/** How long MQ-4 must stay above the critical level before it is Critical (source: 10–15 s). */
export const MQ4_CRITICAL_HOLD_MS = 10_000;

export type PpmSample = { /** time, ms */ t: number; ppm: number };

/**
 * MQ-4 state from recent samples (any order). The newest sample decides Safe / Watch / Warning;
 * Critical needs every sample over the last MQ4_CRITICAL_HOLD_MS (an unbroken run up to the newest)
 * to be above 5000 ppm. A run shorter than the hold time is Warning.
 */
export function mq4State(samples: PpmSample[], holdMs = MQ4_CRITICAL_HOLD_MS): EnvState | null {
  const valid = samples.filter((s) => Number.isFinite(s.t) && Number.isFinite(s.ppm)).sort((a, b) => a.t - b.t);
  const latest = valid.at(-1);
  if (!latest) return null;

  if (latest.ppm > MQ4_PPM.critical) {
    let start = latest.t; // first sample of the unbroken run above the critical level
    for (let i = valid.length - 1; i >= 0 && valid[i].ppm > MQ4_PPM.critical; i--) start = valid[i].t;
    return latest.t - start >= holdMs ? 'Critical' : 'Warning';
  }
  if (latest.ppm > MQ4_PPM.warning) return 'Warning';
  if (latest.ppm >= MQ4_PPM.watch) return 'Watch';
  return 'Safe';
}
