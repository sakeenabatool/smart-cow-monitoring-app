// Safety rules: "No data", "Learning baseline" (< 7 days), "Low confidence" (< 0.6), "AI unavailable".
// The model is mocked: these tests check the decisions around it, not the model itself.
import { classifyDay } from '@/classify';
import { classifyRows } from '@/data/hooks';
import type { DailyRow } from '@/features';
import { AIUnavailableError, isAIUnavailable } from '@/lib/aiUnavailable';
import {
  isLearningBaseline,
  isLowConfidence,
  LOW_CONFIDENCE,
  MIN_HISTORY_DAYS,
  statusVerdict,
} from '@/lib/safety';

jest.mock('@/classify', () => ({ classifyDay: jest.fn(), runRaw: jest.fn(), getModel: jest.fn() }));
// hooks.ts imports the Supabase client, which needs env vars and storage: not used by these tests.
jest.mock('@/data/supabase', () => ({ supabase: {} }));

const mockClassify = classifyDay as jest.MockedFunction<typeof classifyDay>;

const D = '2026-10-18';
const back = (n: number) => {
  const t = new Date(`${D}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
};
/** `history` days before D plus D itself (D has data unless `today` is false). */
const rows = (history: number, today = true): DailyRow[] => [
  ...Array.from({ length: history }, (_, i) => ({ day: back(i + 1), distance_km: 3, rumination_hr: 8, n_readings: 48 })),
  ...(today ? [{ day: D, distance_km: 3.5, rumination_hr: 7.5, n_readings: 48 }] : []),
];

beforeEach(() => mockClassify.mockReset());

describe('thresholds', () => {
  it('low confidence is below 0.6 (0.6 itself is fine)', () => {
    expect(LOW_CONFIDENCE).toBe(0.6);
    expect(isLowConfidence(0.59)).toBe(true);
    expect(isLowConfidence(0.6)).toBe(false);
    expect(isLowConfidence(0.95)).toBe(false);
    expect(isLowConfidence(null)).toBe(false); // no result is "No data", not low confidence
  });

  it('learning baseline is under 7 days of history (7 is enough)', () => {
    expect(MIN_HISTORY_DAYS).toBe(7);
    expect(isLearningBaseline(0)).toBe(true);
    expect(isLearningBaseline(6)).toBe(true);
    expect(isLearningBaseline(7)).toBe(false);
  });
});

describe('statusVerdict', () => {
  it('AI unavailable wins over any label: never a guessed status', () => {
    expect(statusVerdict({ label: 'Normal', confidence: 0.99, historyDays: 16 }, true)).toEqual({ kind: 'ai-unavailable' });
    expect(statusVerdict(undefined, true)).toEqual({ kind: 'ai-unavailable' });
  });

  it('no label → "No data", not a label', () => {
    expect(statusVerdict({ label: null, confidence: null, historyDays: 10 }, false)).toEqual({
      kind: 'no-data',
      learningBaseline: false,
    });
    expect(statusVerdict(undefined, false)).toEqual({ kind: 'no-data', learningBaseline: true });
  });

  it('a result carries its low-confidence and learning flags', () => {
    expect(statusVerdict({ label: 'Possible Estrus', confidence: 0.55, historyDays: 3 }, false)).toEqual({
      kind: 'result',
      label: 'Possible Estrus',
      confidence: 0.55,
      lowConfidence: true,
      learningBaseline: true,
    });
    expect(statusVerdict({ label: 'Normal', confidence: 0.9, historyDays: 16 }, false)).toMatchObject({
      kind: 'result',
      lowConfidence: false,
      learningBaseline: false,
    });
  });
});

describe('classifyRows with the model mocked', () => {
  it('passes the rows and the day to the model', async () => {
    mockClassify.mockResolvedValue({ label: 'Normal', confidence: 0.9, probs: [0.9, 0.03, 0.03, 0.04] });
    const r = rows(16);
    await classifyRows('cow001', D, r);
    expect(mockClassify).toHaveBeenCalledWith(r, D);
  });

  it('a model result → label, confidence and history days', async () => {
    mockClassify.mockResolvedValue({ label: 'Health Concern', confidence: 0.81, probs: [0.1, 0.05, 0.81, 0.04] });
    const s = await classifyRows('cow001', D, rows(16));
    expect(s).toMatchObject({ cowId: 'cow001', day: D, label: 'Health Concern', confidence: 0.81, historyDays: 16 });
    expect(s.distance_km).toBe(3.5);
    expect(statusVerdict(s, false)).toMatchObject({ kind: 'result', lowConfidence: false, learningBaseline: false });
  });

  it('the model finds no usable data → "No data" (label null), readings kept', async () => {
    mockClassify.mockResolvedValue(null);
    const s = await classifyRows('cow001', D, rows(10, false));
    expect(s.label).toBeNull();
    expect(s.confidence).toBeNull();
    expect(statusVerdict(s, false)).toEqual({ kind: 'no-data', learningBaseline: false });
  });

  it('5 days of history → "Learning baseline" even with a label', async () => {
    mockClassify.mockResolvedValue({ label: 'Normal', confidence: 0.9, probs: [0.9, 0.03, 0.03, 0.04] });
    const s = await classifyRows('cow001', D, rows(5));
    expect(s.historyDays).toBe(5);
    expect(statusVerdict(s, false)).toMatchObject({ kind: 'result', learningBaseline: true });
  });

  it('confidence 0.52 → "Low confidence"', async () => {
    mockClassify.mockResolvedValue({ label: 'Monitor', confidence: 0.52, probs: [0.2, 0.1, 0.18, 0.52] });
    const s = await classifyRows('cow001', D, rows(16));
    expect(statusVerdict(s, false)).toMatchObject({ kind: 'result', label: 'Monitor', lowConfidence: true });
  });

  it('the model cannot run → AIUnavailableError, shown as "AI unavailable"', async () => {
    mockClassify.mockRejectedValue(new AIUnavailableError(new Error('WASM failed to load')));
    const err = await classifyRows('cow001', D, rows(16)).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AIUnavailableError);
    expect(isAIUnavailable(err)).toBe(true);
    expect((err as Error).message).toMatch(/^AI unavailable/);
    expect(statusVerdict(undefined, isAIUnavailable(err))).toEqual({ kind: 'ai-unavailable' });
  });

  it('AI unavailable is still recognised after the error was serialised (saved cache)', () => {
    const restored = new Error(new AIUnavailableError('x').message); // persisted errors lose their class
    expect(isAIUnavailable(restored)).toBe(true);
    expect(isAIUnavailable(new Error('Failed to load cows'))).toBe(false);
  });
});
