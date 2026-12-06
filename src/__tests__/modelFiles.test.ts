// Model files and the Android rule-based classifier. (The real TFLite model is checked by
// scripts/check_model.py, which runs the same reference vectors through the interpreter.)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { classifyDay, runRaw } from '@/classify.native';
import { CLASSES, FEATURES } from '@/features';

const ROOT = join(__dirname, '..', '..');
const ref = JSON.parse(readFileSync(join(ROOT, 'test-data', 'model_reference_vectors.json'), 'utf8')) as {
  features: string[];
  classes: string[];
  vectors: { name: string; label: string; x: number[] }[];
};

describe('model files', () => {
  it('assets/ (Android) and public/ (web) hold byte-identical models', () => {
    const native = readFileSync(join(ROOT, 'assets', 'daily_model.tflite'));
    const web = readFileSync(join(ROOT, 'public', 'daily_model.tflite'));
    expect(native.length).toBeGreaterThan(1000);
    expect(createHash('sha256').update(web).digest('hex')).toBe(createHash('sha256').update(native).digest('hex'));
  });

  it('is a TFLite flatbuffer (file identifier "TFL3")', () => {
    const native = readFileSync(join(ROOT, 'assets', 'daily_model.tflite'));
    expect(native.subarray(4, 8).toString('latin1')).toBe('TFL3');
  });

  it('the reference vectors use the app’s feature and class order', () => {
    expect(ref.features).toEqual([...FEATURES]);
    expect(ref.classes).toEqual([...CLASSES]);
    ref.vectors.forEach((v) => expect(v.x).toHaveLength(FEATURES.length));
  });
});

describe('Android rules (classify.native.ts) on the reference vectors', () => {
  it.each(ref.vectors.map((v) => [v.name, v.label, v.x] as const))('%s → %s', async (_name, label, x) => {
    const probs = await runRaw([...x]);
    expect(probs).toHaveLength(CLASSES.length);
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(CLASSES[probs.indexOf(Math.max(...probs))]).toBe(label);
  });

  it('a day without data is "No data" (null), never a label', async () => {
    await expect(classifyDay([], '2026-10-18')).resolves.toBeNull();
  });
});
