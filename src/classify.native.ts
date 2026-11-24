// Native implementation of the model runner (react-native-fast-tflite). The only file that may
// import react-native-fast-tflite / nitro modules. It is loaded lazily, so a missing native module
// (e.g. Expo Go, or a build without it) gives "AI unavailable" instead of crashing at start-up.
import type { TensorflowModel } from 'react-native-fast-tflite';

import { buildFeatures, CLASSES, DailyRow } from './features';
import { AIUnavailableError } from './lib/aiUnavailable';

let modelPromise: Promise<TensorflowModel> | null = null;

async function loadModel(): Promise<TensorflowModel> {
  const { loadTensorflowModel } = await import('react-native-fast-tflite');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro asset reference
  return loadTensorflowModel(require('../assets/daily_model.tflite'), []);
}

export const getModel = () =>
  (modelPromise ??= loadModel().catch((e: unknown) => {
    modelPromise = null; // allow a retry later
    throw new AIUnavailableError(e);
  }));

export async function runRaw(x: number[]) {
  const model = await getModel();
  const input = new Float32Array(x);
  const out = await model.run([input.buffer as ArrayBuffer]);
  return Array.from(new Float32Array(out[0] as ArrayBuffer));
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
  if (probs.length !== CLASSES.length || probs.some((p) => !Number.isFinite(p))) {
    throw new AIUnavailableError('unexpected model output');
  }
  const best = probs.indexOf(Math.max(...probs));
  return { label: CLASSES[best], confidence: probs[best], probs };
}
