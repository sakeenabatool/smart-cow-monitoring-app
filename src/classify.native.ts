/**
 * Native Platform Implementation - Rule-Based Health Classifier
 * 
 * This module implements a hand-crafted rule-based classifier for iOS and Android.
 * It analyzes the same 11 behavioral features as the web model but uses transparent
 * decision logic instead of a neural network, making it portable and reliable on mobile.
 * 
 * Key characteristics:
 * - Deterministic: No model loading, no inference runtime dependency
 * - Interpretable: Health status driven by explicit threshold-based rules
 * - Fast: Pure JavaScript computation, no WASM or model files
 * - Customizable: Easy to adjust thresholds based on veterinary feedback
 * 
 * Decision tree:
 * 1. Possible Estrus: Activity spike without rumination collapse
 * 2. Health Concern: Rumination drop, low activity, or insufficient daily rumination
 * 3. Monitor: Smaller changes, persistent rumination decline, or incomplete data
 * 4. Normal: Behavior consistent with cow's baseline (default)
 * 
 * @module classify/native
 */

import { buildFeatures, CLASSES, DailyRow } from './features';

// ============================================================================
// Feature vector indices (order must match FEATURES array in features.ts)
// ============================================================================

/** Index of rumination_hr feature */
const RUM = 1;

/** Index of coverage feature (reading completeness: 0–1) */
const COVERAGE = 2;

/** Percentage change in distance vs 7-day median */
const DIST_PCT = 3;

/** Percentage change in rumination vs 7-day median */
const RUM_PCT = 4;

/** Z-score of distance vs 14-day mean (standard deviations from baseline) */
const DIST_Z = 5;

/** Z-score of rumination vs 14-day mean */
const RUM_Z = 6;

/** Rumination percentage change, yesterday (lag-1 feature) */
const RUM_PCT_L1 = 8;

// ============================================================================
// Health Status Thresholds (Veterinary-informed decision boundaries)
// ============================================================================

/**
 * Estrus Detection Thresholds
 * Estrus is characterized by increased walking activity with normal or slightly reduced chewing
 * Combined with behavioral field observations, these thresholds minimize false positives
 */
const ESTRUS_DIST_PCT = 60; // Activity ≥60% above cow's own baseline triggers estrus alert
const ESTRUS_DIST_Z = 2.5; // Or ≥2.5 standard deviations above her 14-day pattern
const ESTRUS_RUM_MIN_PCT = -40; // Rumination drop > 40% suggests illness, not estrus

/**
 * Health Concern Thresholds
 * Indicate reduced rumination (digestive or appetite issues) or immobility (pain, infection)
 */
const HEALTH_RUM_PCT = -25; // Rumination ≤25% below baseline suggests health issue
const HEALTH_RUM_Z = -2.5; // Or ≤2.5 SD below baseline
const HEALTH_DIST_PCT = -50; // Movement ≤50% below baseline (severe immobility)
const HEALTH_RUM_HR_MIN = 4; // Rumination <4 hours in a full day (normal: 7-8 hours)

/**
 * Monitor Thresholds
 * Subtle changes worthy of observation and follow-up, not immediate alarm
 */
const MONITOR_DIST_PCT = 40; // Activity change ≥40% (increase or decrease)
const MONITOR_RUM_PCT = -12; // Rumination change ≥12% decline
const MONITOR_COVERAGE = 0.5; // Data quality issues: <50% of expected readings

/** Type alias for health status labels */
type Label = (typeof CLASSES)[number];

/**
 * Clamp a value between min and max bounds
 * @param x - Value to clamp
 * @param lo - Lower bound (inclusive)
 * @param hi - Upper bound (inclusive)
 * @returns Clamped value
 * @private
 */
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * Calculate confidence score based on how far a signal exceeds its threshold
 * 
 * Mapping:
 * - Threshold exactly met (ratio=1.0) → confidence=0.55 (low confidence)
 * - Threshold exceeded 1.5x → confidence=0.75 (medium)
 * - Threshold exceeded 2x+ → confidence=0.95 (high)
 * 
 * @param ratio - Signal value divided by threshold (should be ≥1.0 when decision made)
 * @returns Confidence score 0.55–0.95
 * @private
 */
const strength = (ratio: number) => clamp(0.55 + 0.2 * (ratio - 1), 0.55, 0.95);

/**
 * Core decision logic - classify based on 11-feature vector
 * 
 * Implements the full decision tree:
 * 1. Check estrus signatures (activity ↑, rumination stable)
 * 2. Check health concerns (rumination ↓ or movement ↓)
 * 3. Check monitoring conditions (smaller changes, data quality issues)
 * 4. Default to normal if none apply
 * 
 * @param x - Feature vector of length 11 (see DIST_PCT, RUM_PCT, etc. indices)
 * @returns {label, confidence} Health status and confidence score
 * @private
 */
function decide(x: number[]): { label: Label; confidence: number } {
  const distPct = x[DIST_PCT];
  const rumPct = x[RUM_PCT];
  const distZ = x[DIST_Z];
  const rumZ = x[RUM_Z];
  const coverage = x[COVERAGE];

  // 1) Possible Estrus: Clear jump in walking, rumination not collapsing catastrophically
  if ((distPct >= ESTRUS_DIST_PCT || distZ >= ESTRUS_DIST_Z) && rumPct > ESTRUS_RUM_MIN_PCT) {
    return {
      label: 'Possible Estrus',
      confidence: strength(Math.max(distPct / ESTRUS_DIST_PCT, distZ / ESTRUS_DIST_Z)),
    };
  }

  // 2) Health Concern: Rumination clearly down, movement clearly down, or very little rumination
  const fullDay = coverage >= 0.9; // Data quality high enough to trust absolute rumination hours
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

  // 3) Monitor: Smaller changes, rumination falling two days running, or incomplete data day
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

  // 4) Normal: Behavior consistent with cow's baseline, minor fluctuations expected
  // Increased rumination is healthy (better digestion), so only decreases count toward drift
  const drift = Math.max(Math.abs(distPct) / MONITOR_DIST_PCT, Math.max(0, -rumPct) / Math.abs(MONITOR_RUM_PCT));
  return { label: 'Normal', confidence: clamp(0.95 - 0.3 * drift, 0.6, 0.95) };
}

/**
 * Convert decision (label + confidence) to probability distribution
 * 
 * Creates a one-hot-ish distribution where the chosen label gets confidence,
 * and remaining probability is split equally among other classes.
 * 
 * This format is compatible with consumers expecting full probability vectors
 * (e.g., UI components, test endpoints) even though only one class is active.
 * 
 * @param label - Winning health status
 * @param confidence - Confidence in that label
 * @returns Array [P(Normal), P(Estrus), P(HealthConcern), P(Monitor)]
 * @private
 */
function toProbs(label: Label, confidence: number): number[] {
  const rest = (1 - confidence) / (CLASSES.length - 1);
  return CLASSES.map((c) => (c === label ? confidence : rest));
}

/**
 * Load the classifier (no-op for native implementation)
 * 
 * Required by the shared interface (classify.d.ts) for API compatibility.
 * Returns immediately since rule-based classifier requires no model loading.
 * 
 * @returns {Promise<{kind: 'rules'}>} Minimal object to fulfill interface
 */
export const getModel = () => Promise.resolve({ kind: 'rules' as const });

/**
 * Run classification on a raw 11-feature vector
 * 
 * Low-level interface (mostly used by test endpoints).
 * Applies rules and returns probability distribution.
 * 
 * @param x - Feature vector of length 11
 * @returns {Promise<number[]>} Probability scores [P(Normal), P(Estrus), P(HealthConcern), P(Monitor)]
 */
export async function runRaw(x: number[]): Promise<number[]> {
  const { label, confidence } = decide(x);
  return toProbs(label, confidence);
}

/**
 * Classify a day's health status using rule-based logic
 * 
 * High-level interface that:
 * 1. Builds 11-feature vector from daily metrics
 * 2. Applies decision rules
 * 3. Returns human-readable result with confidence
 * 
 * @param rows - Daily data for a cow (should include 16+ days for context)
 * @param day - Target date in 'YYYY-MM-DD' format
 * @returns {Promise<{label, confidence, probs} | null>}
 *   - Null if day lacks required distance/rumination data
 *   - Otherwise object with health prediction and full probability distribution
 */
export async function classifyDay(rows: DailyRow[], day: string) {
  const x = buildFeatures(rows, day);
  if (!x) return null; // missing data: show "no data"
  const { label, confidence } = decide(x);
  return { label, confidence, probs: toProbs(label, confidence) };
}
