// Native (Android/iOS) classifier: plain if/else rules on the same 11 features the web model uses
// (src/features.ts). No TFLite here — the web build (classify.web.ts) runs the real model.
// Same exports as classify.web.ts (see classify.d.ts).
import { buildFeatures, CLASSES, DailyRow } from './features';

// Feature vector positions (FEATURES in features.ts).
const RUM = 1;
const COVERAGE = 2;
const DIST_PCT = 3; // % vs median of the previous 7 days (0 when < 3 days of history)
const RUM_PCT = 4;
const DIST_Z = 5; // z-score vs the previous 14 days (0 when < 5 days of history)
const RUM_Z = 6;
const RUM_PCT_L1 = 8; // rumination % change, yesterday

// ---- Thresholds ----
// Estrus: activity jumps well above the cow's own baseline (often with a small rumination dip).
const ESTRUS_DIST_PCT = 60; // walking ≥ 60 % more than her usual
const ESTRUS_DIST_Z = 2.5; // or ≥ 2.5 SD above her last 14 days
const ESTRUS_RUM_MIN_PCT = -40; // a bigger rumination drop than this points to illness instead
// Health concern: rumination falls clearly (without an activity jump), or the cow barely moves.
const HEALTH_RUM_PCT = -25; // chewing ≥ 25 % less than usual
const HEALTH_RUM_Z = -2.5;
const HEALTH_DIST_PCT = -50; // walking ≥ 50 % less than usual
const HEALTH_RUM_HR_MIN = 4; // under 4 h of rumination in a full day
// Monitor: smaller changes, a second day of falling rumination, or a patchy collar day.
const MONITOR_DIST_PCT = 40; // walking ≥ 40 % more or less than usual
const MONITOR_RUM_PCT = -12;
const MONITOR_COVERAGE = 0.5; // less than half the day's readings

type Label = (typeof CLASSES)[number];

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Confidence 0.55–0.95: grows with how far past its threshold the strongest signal is. */
const strength = (ratio: number) => clamp(0.55 + 0.2 * (ratio - 1), 0.55, 0.95);

/** The rules. Returns the label and a rule-based confidence. */
function decide(x: number[]): { label: Label; confidence: number } {
  const distPct = x[DIST_PCT];
  const rumPct = x[RUM_PCT];
  const distZ = x[DIST_Z];
  const rumZ = x[RUM_Z];
  const coverage = x[COVERAGE];

  // 1) Possible estrus: a clear jump in walking, rumination not collapsing.
  if ((distPct >= ESTRUS_DIST_PCT || distZ >= ESTRUS_DIST_Z) && rumPct > ESTRUS_RUM_MIN_PCT) {
    return {
      label: 'Possible Estrus',
      confidence: strength(Math.max(distPct / ESTRUS_DIST_PCT, distZ / ESTRUS_DIST_Z)),
    };
  }

  // 2) Health concern: rumination clearly down, walking clearly down, or very little rumination.
  const fullDay = coverage >= 0.9;
  if (
    rumPct <= HEALTH_RUM_PCT ||
    rumZ <= HEALTH_RUM_Z ||
    distPct <= HEALTH_DIST_PCT ||
    (fullDay && x[RUM] < HEALTH_RUM_HR_MIN)
  ) {
    return {
      label: 'Health Concern',
      confidence: strength(
        Math.max(rumPct / HEALTH_RUM_PCT, rumZ / HEALTH_RUM_Z, distPct / HEALTH_DIST_PCT, fullDay && x[RUM] < HEALTH_RUM_HR_MIN ? 1.2 : 0),
      ),
    };
  }

  // 3) Monitor: smaller changes, rumination falling two days running, or a patchy data day.
  const twoDayRumDrop = rumPct <= MONITOR_RUM_PCT && x[RUM_PCT_L1] <= MONITOR_RUM_PCT;
  if (
    Math.abs(distPct) >= MONITOR_DIST_PCT ||
    rumPct <= MONITOR_RUM_PCT ||
    twoDayRumDrop ||
    coverage < MONITOR_COVERAGE
  ) {
    return {
      label: 'Monitor',
      confidence: strength(Math.max(Math.abs(distPct) / MONITOR_DIST_PCT, rumPct / MONITOR_RUM_PCT, twoDayRumDrop ? 1.3 : 0, 1)),
    };
  }

  // 4) Normal: everything close to the cow's own baseline. More confident the closer it is.
  // more rumination than usual is a good sign, so only a drop counts as drift
  const drift = Math.max(Math.abs(distPct) / MONITOR_DIST_PCT, Math.max(0, -rumPct) / Math.abs(MONITOR_RUM_PCT));
  return { label: 'Normal', confidence: clamp(0.95 - 0.3 * drift, 0.6, 0.95) };
}

/** One-hot-ish probabilities so callers that read `probs` keep working. */
function toProbs(label: Label, confidence: number): number[] {
  const rest = (1 - confidence) / (CLASSES.length - 1);
  return CLASSES.map((c) => (c === label ? confidence : rest));
}

/** Kept for the shared interface: there is no model to load on native. */
export const getModel = () => Promise.resolve({ kind: 'rules' as const });

/** Runs the rules on an 11-feature vector (used by /model-test). */
export async function runRaw(x: number[]): Promise<number[]> {
  const { label, confidence } = decide(x);
  return toProbs(label, confidence);
}

export async function classifyDay(rows: DailyRow[], day: string) {
  const x = buildFeatures(rows, day);
  if (!x) return null; // missing data: show "no data"
  const { label, confidence } = decide(x);
  return { label, confidence, probs: toProbs(label, confidence) };
}
