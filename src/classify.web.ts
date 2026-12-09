/**
 * Web Platform Implementation - TensorFlow Lite Model Classifier
 * 
 * This module runs the actual trained TensorFlow Lite neural network model in the browser.
 * The model analyzes 11 behavioral features (from buildFeatures) and predicts cow health status.
 * 
 * Key implementation details:
 * - Lazy loading: TF.js and WASM runtime only load when first classification is requested
 * - CPU backend: Preferred for deterministic results (no GPU variance)
 * - WASM runtime: Served from CDN for lightweight distribution
 * - Model: 500KB tflite file deployed to public/ folder
 * - Error handling: Gracefully handles offline scenarios and model load failures
 * 
 * @module classify/web
 */

import type { TFLiteModel } from '@tensorflow/tfjs-tflite';

import { buildFeatures, CLASSES, DailyRow } from './features';
import { AIUnavailableError } from './lib/aiUnavailable';

/** Model URL - served from public/ during development and production */
const MODEL_URL = '/daily_model.tflite';

/** WASM runtime CDN - provides WebAssembly implementation of TFLite interpreter */
const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-tflite@0.0.1-alpha.10/wasm/';

/**
 * Type union for the loaded TensorFlow.js runtime
 * Includes core tf library and tflite extension
 */
type Tf = typeof import('@tensorflow/tfjs');

/**
 * Runtime state - holds both TF.js instance and loaded model
 * Singleton to avoid reloading model multiple times
 */
type Runtime = { tf: Tf; model: TFLiteModel };

/**
 * Lazy-loaded runtime singleton
 * Null until first use, then cached for all subsequent calls
 * @private
 */
let runtimePromise: Promise<Runtime> | null = null;

/**
 * Load TensorFlow.js and the TFLite model from public folder
 * 
 * Process:
 * 1. Import TF.js and TFLite extension (browser-only)
 * 2. Set CPU backend for deterministic results
 * 3. Point to WASM runtime CDN
 * 4. Load model from public/daily_model.tflite
 * 
 * @returns {Promise<Runtime>} Loaded TF.js and model instances
 * @throws {Error} If CDN is unreachable or model file not found
 * @private
 */
async function loadRuntime(): Promise<Runtime> {
  const tf = await import('@tensorflow/tfjs');
  const tflite = await import('@tensorflow/tfjs-tflite');
  await tf.setBackend('cpu'); // tiny model: CPU is fast and deterministic
  tflite.setWasmPath(WASM_PATH);
  const model = await tflite.loadTFLiteModel(MODEL_URL);
  return { tf, model };
}

/**
 * Get or load the runtime singleton
 * Lazy loads on first access, caches for subsequent calls
 * On load failure, allows retry (clears cache) but wraps error as AIUnavailableError
 * 
 * @returns {Promise<Runtime>} Runtime singleton
 * @throws {AIUnavailableError} If runtime can't be loaded (e.g., offline, missing CDN)
 * @private
 */
const getRuntime = () =>
  (runtimePromise ??= loadRuntime().catch((e: unknown) => {
    runtimePromise = null; // allow a retry after a failed load
    throw new AIUnavailableError(e); // e.g. offline: the WASM runtime comes from a CDN
  }));

/**
 * Get the loaded TFLite model instance
 * Triggers lazy loading of TensorFlow runtime if not already loaded
 * 
 * @returns {Promise<TFLiteModel>} Loaded model ready for predictions
 * @throws {AIUnavailableError} If runtime unavailable
 */
export const getModel = () => getRuntime().then((r) => r.model);

/**
 * Run the neural network model on a raw feature vector
 * 
 * This is the low-level interface used by classifyDay.
 * Does NOT validate features or catch AI-specific errors (use classifyDay for that).
 * 
 * Important: The TFLite interpreter reuses output buffers between calls.
 * We MUST copy the output synchronously before any await, or parallel calls
 * will all read the last call's data.
 * 
 * @param {number[]} x - Feature vector of length 11
 * @returns {Promise<number[]>} Probability scores for [Normal, Estrus, HealthConcern, Monitor]
 * @throws {Error} If model not loaded or inference fails
 * @private
 */
export async function runRaw(x: number[]): Promise<number[]> {
  const { tf, model } = await getRuntime();
  const input = tf.tensor2d([x], [1, x.length], 'float32');
  const out = model.predict(input);
  try {
    const t = Array.isArray(out) ? out[0] : out;
    if (!(t instanceof tf.Tensor)) throw new Error('Unexpected model output');
    // tfjs-tflite's output tensor is a view of the interpreter's WASM output buffer,
    // which the next predict() overwrites. Copy it synchronously, before any await,
    // or parallel calls all end up reading the last call's result.
    return Array.from(t.dataSync());
  } finally {
    tf.dispose([input, out]);
  }
}

/**
 * Classify a day's health status using the neural network model
 * 
 * High-level interface that:
 * 1. Builds 11-feature vector from daily metrics
 * 2. Runs model inference
 * 3. Extracts most likely class and confidence
 * 4. Returns human-readable result
 * 
 * @param {DailyRow[]} rows - Daily data for a cow (should include 16+ days for context)
 * @param {string} day - Target date in 'YYYY-MM-DD' format
 * @returns {Promise<{label, confidence, probs} | null>}
 *   - Null if day lacks required distance/rumination data
 *   - Otherwise object with health prediction and full probability distribution
 * @throws {AIUnavailableError} If model can't be loaded or inference fails
 */
export async function classifyDay(rows: DailyRow[], day: string) {
  const x = buildFeatures(rows, day);
  if (!x) return null; // missing data: show "no data"
  let probs: number[];
  try {
    probs = await runRaw(x);
  } catch (e) {
    throw e instanceof AIUnavailableError ? e : new AIUnavailableError(e);
  }
  const best = probs.indexOf(Math.max(...probs));
  return { label: CLASSES[best], confidence: probs[best], probs };
}
