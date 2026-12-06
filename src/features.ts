/**
 * DailyRow - Represents daily aggregated metrics for a single cow
 * Used to store and analyze cow behavior patterns from sensor data
 */
export type DailyRow = {
  day: string; // 'YYYY-MM-DD' (UTC day)
  distance_km: number | null; // Total distance traveled by cow in kilometers
  rumination_hr: number | null; // Total rumination time in hours
  n_readings: number; // Number of sensor readings recorded for the day
};

/** Type union for the two primary metrics tracked */
type Key = 'distance_km' | 'rumination_hr';

/**
 * FEATURES - Array of all feature names used in ML model training and prediction
 * Features include:
 * - Raw metrics: distance_km, rumination_hr, coverage (reading completeness)
 * - Percentage changes: dist_pct, rum_pct (vs 7-day median)
 * - Z-scores (standardized scores): dist_z, rum_z (vs 14-day mean)
 * - Lagged features: dist_pct_l1/l2, rum_pct_l1/l2 (previous 1-2 days)
 */
export const FEATURES = [
  'distance_km', 'rumination_hr', 'coverage',
  'dist_pct', 'rum_pct', 'dist_z', 'rum_z',
  'dist_pct_l1', 'rum_pct_l1', 'dist_pct_l2', 'rum_pct_l2',
] as const;

/**
 * CLASSES - Classification labels for cow health status
 * Determined by the ML model based on behavioral features
 */
export const CLASSES = ['Normal', 'Possible Estrus', 'Health Concern', 'Monitor'] as const;

/**
 * Utility function to constrain a value within specified bounds
 * @param x - The value to clip
 * @param lo - Lower bound (inclusive)
 * @param hi - Upper bound (inclusive)
 * @returns Value constrained between lo and hi
 */
const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * Calculate the date n days after/before a given day
 * @param day - Date string in format 'YYYY-MM-DD'
 * @param n - Number of days to add (negative for days before)
 * @returns Date string in format 'YYYY-MM-DD'
 */
const addDays = (day: string, n: number) => {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/**
 * Calculate the median of an array of numbers
 * Useful for robust statistical analysis less affected by outliers
 * @param v - Array of numbers
 * @returns Median value
 */
const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Calculate the arithmetic mean (average) of an array
 * @param v - Array of numbers
 * @returns Mean value
 */
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/**
 * Calculate sample standard deviation (unbiased estimator)
 * Used to measure variability in metric patterns
 * @param v - Array of numbers with length > 1
 * @returns Sample standard deviation
 */
const sampleSd = (v: number[]) => {
  const m = mean(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
};

/** Type alias for daily data stored by day string */
type ByDay = Map<string, DailyRow>;

/**
 * Retrieve metric values from calendar days BEFORE target day
 * Skips missing days to focus on actual measurements
 * @param byDay - Map of daily rows indexed by date string
 * @param day - Target date in format 'YYYY-MM-DD'
 * @param key - Metric key ('distance_km' or 'rumination_hr')
 * @param n - Number of previous days to look back
 * @returns Array of metric values found (may be less than n if days missing)
 */
function previous(byDay: ByDay, day: string, key: Key, n: number): number[] {
  const out: number[] = [];
  for (let i = 1; i <= n; i++) {
    const v = byDay.get(addDays(day, -i))?.[key];
    if (v != null) out.push(v);
  }
  return out;
}

/**
 * Calculate percentage change vs baseline (7-day rolling median)
 * Detects when a metric deviates from recent patterns
 * - Returns 0 if insufficient baseline data (< 3 days)
 * - Clipped to -100 to 200% to prevent extreme outliers affecting classification
 * @param byDay - Map of daily rows
 * @param day - Target date
 * @param key - Metric to analyze
 * @returns Percentage change, clipped to [-100, 200]
 */
function pct(byDay: ByDay, day: string, key: Key): number {
  const today = byDay.get(day)?.[key];
  if (today == null) return 0;
  const prev = previous(byDay, day, key, 7);
  if (prev.length < 3) return 0;
  const m = median(prev);
  const raw = ((today - m) / m) * 100; // m = 0 gives Infinity, clipped to 200
  return Number.isNaN(raw) ? 0 : clip(raw, -100, 200);
}

/**
 * Calculate z-score (standardized deviation) vs 14-day rolling baseline
 * Identifies unusual metrics in terms of standard deviations from mean
 * - Returns 0 if insufficient baseline data (< 5 days)
 * - Clipped to [-6, 6] to prevent extreme outliers
 * - Min SD of 0.05 prevents division issues when variance is very low
 * @param byDay - Map of daily rows
 * @param day - Target date
 * @param key - Metric to analyze
 * @returns Z-score, clipped to [-6, 6]
 */
function z(byDay: ByDay, day: string, key: Key): number {
  const today = byDay.get(day)?.[key];
  if (today == null) return 0;
  const prev = previous(byDay, day, key, 14);
  if (prev.length < 5) return 0;
  return clip((today - mean(prev)) / Math.max(sampleSd(prev), 0.05), -6, 6);
}


/**
 * Build ML model input features from daily sensor data
 * 
 * This function transforms raw daily metrics into the 11 features used by the
 * trained ML model to classify cow health status. It computes:
 * - Current metrics (distance, rumination, coverage)
 * - Percentage changes vs 7-day baseline
 * - Z-scores vs 14-day baseline
 * - Lagged features (metrics from previous 1-2 days)
 * 
 * @param rows - Daily data rows for a single cow, ideally including 16 days before target day + target day
 * @param day - Target date in format 'YYYY-MM-DD' to generate features for
 * @returns Array of 11 feature values ready for model prediction, or null if day lacks required data
 * 
 * Requirements:
 * - Target day must have both distance_km and rumination_hr values
 * - Returns null if data is insufficient, allowing caller to skip days with missing readings
 */
export function buildFeatures(rows: DailyRow[], day: string): number[] | null {
  const byDay: ByDay = new Map(rows.map((r) => [r.day, r]));
  const t = byDay.get(day);
  if (!t || t.distance_km == null || t.rumination_hr == null) return null;
  const d1 = addDays(day, -1), d2 = addDays(day, -2);
  return [
    t.distance_km,
    t.rumination_hr,
    clip(t.n_readings / 48, 0, 1.1),
    pct(byDay, day, 'distance_km'), pct(byDay, day, 'rumination_hr'),
    z(byDay, day, 'distance_km'), z(byDay, day, 'rumination_hr'),
    pct(byDay, d1, 'distance_km'), pct(byDay, d1, 'rumination_hr'),
    pct(byDay, d2, 'distance_km'), pct(byDay, d2, 'rumination_hr'),
  ];
}