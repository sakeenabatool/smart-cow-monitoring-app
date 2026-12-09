/**
 * Shared TypeScript interface for platform-specific cow health classification
 * 
 * This declaration file defines the contract that both implementations must follow:
 * - classify.web.ts: TensorFlow Lite neural network model (runs in browser)
 * - classify.native.ts: Rule-based heuristic classifier (runs on mobile)
 * 
 * Metro bundler picks the correct implementation at build time based on platform.
 * Both must export identical function signatures for seamless cross-platform usage.
 * 
 * @module classify
 */

import type { CLASSES, DailyRow } from './features';

/**
 * Load and initialize the classification model/engine
 * 
 * On web: Loads TensorFlow Lite WASM runtime and tflite model from CDN/public
 * On native: Returns a lightweight object (no actual model loading needed for rule-based classifier)
 * 
 * @returns {Promise<unknown>} Model object (platform-specific)
 * @throws {AIUnavailableError} On web if WASM runtime can't be loaded (e.g., offline)
 */
export declare function getModel(): Promise<unknown>;

/**
 * Run raw classification on 11 feature values
 * 
 * Takes a pre-computed feature vector and returns probability scores for each health class.
 * Used by test endpoints and internal diagnostics to validate model predictions.
 * 
 * @param {number[]} x - Array of 11 ML features (see buildFeatures in features.ts)
 * @returns {Promise<number[]>} Probability vector [P(Normal), P(Possible Estrus), P(Health Concern), P(Monitor)]
 *                              Sums to ~1.0 (may vary slightly due to implementation differences)
 */
export declare function runRaw(x: number[]): Promise<number[]>;

/**
 * Classify a single day's health status for a cow
 * 
 * Main entry point for health classification. Transforms daily metrics into features,
 * runs the classifier, and returns a human-readable health status with confidence.
 * 
 * @param {DailyRow[]} rows - Daily sensor data for a cow (ideally 16+ days of history)
 * @param {string} day - Target date in format 'YYYY-MM-DD' to classify
 * @returns {Promise<{label, confidence, probs} | null>}
 *   - Returns null if target day lacks required sensor data (distance or rumination missing)
 *   - label: Health status ('Normal', 'Possible Estrus', 'Health Concern', 'Monitor')
 *   - confidence: Classifier confidence (0.55-0.95 on native rules, varies on web model)
 *   - probs: Full probability distribution for all health classes
 */
export declare function classifyDay(
  rows: DailyRow[],
  day: string,
): Promise<{ label: (typeof CLASSES)[number]; confidence: number; probs: number[] } | null>;
