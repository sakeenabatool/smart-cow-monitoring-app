/**
 * Baseline Statistics Calculation Module
 * 
 * Computes a cow's historical baseline (mean and standard deviation) for:
 * - Rumination hours
 * - Distance traveled
 * - Other daily metrics
 * 
 * Used in UI to show the cow's "normal" range and explain deviations in plain language,
 * independent of the ML model. This helps farmers understand what the data means in context.
 * 
 * @module lib/baseline
 */

/**
 * Baseline Type - Statistical summary of a metric's normal range
 * 
 * Properties:
 * - mean: Average value across the period
 * - lo, hi: Lower and upper bounds (mean ± 1 standard deviation)
 * - n: Number of valid data points used
 * 
 * Example: If rumination mean is 7.5 hours with SD=1.5, then:
 * - lo = 6.0 hours (lower bound of normal)
 * - hi = 9.0 hours (upper bound of normal)
 */
export type Baseline = { mean: number; lo: number; hi: number; n: number };

/**
 * Calculate baseline statistics from an array of historical values
 * 
 * Computes mean ± 1 standard deviation. This range represents "normal" for the cow.
 * Lower bound is clamped to 0 (can't have negative hours/km).
 * 
 * @param values - Array of metric values (may include nulls from missing days)
 * @returns Baseline object if ≥3 valid values, otherwise null (insufficient history)
 * 
 * Example:
 *   const rumHours = [null, 7.2, 8.1, 6.9, null, 7.5];
 *   const baseline = baselineOf(rumHours);
 *   // Result: { mean: 7.425, lo: 6.4, hi: 8.45, n: 4 }
 */
export function baselineOf(values: (number | null | undefined)[]): Baseline | null {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x));
  if (v.length < 3) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { mean, lo: Math.max(0, mean - sd), hi: mean + sd, n: v.length };
}

/**
 * Calculate percentage change from baseline mean
 * 
 * Shows how far a current value deviates from the cow's historical average.
 * Returns null if baseline is missing or mean is 0 (division by zero).
 * 
 * @param value - Current metric value
 * @param base - Baseline to compare against
 * @returns Percentage change (e.g., 15 = +15%, -20 = -20%), or null if unavailable
 * 
 * Example:
 *   const baseline = { mean: 7.5, lo: 6, hi: 9, n: 10 };
 *   pctVs(9.0, baseline) // Returns 20 (20% above average)
 *   pctVs(6.0, baseline) // Returns -20 (20% below average)
 */
export function pctVs(value: number | null | undefined, base: Baseline | null) {
  if (value == null || !base || base.mean === 0) return null;
  return ((value - base.mean) / base.mean) * 100;
}
