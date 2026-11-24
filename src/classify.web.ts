// Web implementation of the model runner (same exports as classify.native.ts).
// tfjs is loaded with dynamic import() so it only ever runs in the browser,
// never during server rendering.
import type { TFLiteModel } from '@tensorflow/tfjs-tflite';

import { buildFeatures, CLASSES, DailyRow } from './features';
import { AIUnavailableError } from './lib/aiUnavailable';

const MODEL_URL = '/daily_model.tflite'; // served from public/
const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-tflite@0.0.1-alpha.10/wasm/';

type Tf = typeof import('@tensorflow/tfjs');
type Runtime = { tf: Tf; model: TFLiteModel };

let runtimePromise: Promise<Runtime> | null = null;

async function loadRuntime(): Promise<Runtime> {
  const tf = await import('@tensorflow/tfjs');
  const tflite = await import('@tensorflow/tfjs-tflite');
  await tf.setBackend('cpu'); // tiny model: CPU is fast and deterministic
  tflite.setWasmPath(WASM_PATH);
  const model = await tflite.loadTFLiteModel(MODEL_URL);
  return { tf, model };
}

const getRuntime = () =>
  (runtimePromise ??= loadRuntime().catch((e: unknown) => {
    runtimePromise = null; // allow a retry after a failed load
    throw new AIUnavailableError(e); // e.g. offline: the WASM runtime comes from a CDN
  }));

export const getModel = () => getRuntime().then((r) => r.model);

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
