// Android classifier: if/else rules on the 11 features (src/classify.native.ts).
// MOD-02 runs the same four reference inputs as the /model-test screen.
import { describe, expect, it } from '@jest/globals';
import { classifyDay, runRaw } from '@/classify.native';
import { CLASSES, type DailyRow, FEATURES } from '@/features';

type Label = (typeof CLASSES)[number];
type Named = Partial<Record<(typeof FEATURES)[number], number>>;

/** A feature vector for a full, ordinary day, with some features changed. */
const vec = (changes: Named = {}) => {
  const base: Record<(typeof FEATURES)[number], number> = {
    distance_km: 4,
    rumination_hr: 8,
    coverage: 1,
    dist_pct: 0,
    rum_pct: 0,
    dist_z: 0,
    rum_z: 0,
    dist_pct_l1: 0,
    rum_pct_l1: 0,
    dist_pct_l2: 0,
    rum_pct_l2: 0,
  };
  const all = { ...base, ...changes };
  return FEATURES.map((k) => all[k]);
};

const decide = async (x: number[]) => {
  const probs = await runRaw(x);
  const best = probs.indexOf(Math.max(...probs));
  return { label: CLASSES[best] as Label, confidence: probs[best], probs };
};

const labelOf = async (changes: Named) => (await decide(vec(changes))).label;

// Same vectors as src/app/model-test.tsx (from the model hand-off).
const REFERENCE: [Label, number[]][] = [
  ['Normal', [3.24, 7.38, 0.9792, 30.6452, 42.7466, -0.064, 0.9184, 77.4194, 47.5822, -3.5019, 36.7505]],
  ['Possible Estrus', [6.58, 6.23, 1.0, 141.9118, -14.4231, 6.0, -2.1585, 3.3088, 1.7931, -23.5294, 0.4138]],
  ['Health Concern', [1.54, 4.08, 1.0, -47.619, -38.9222, -1.5458, -1.947, -47.3016, -27.7108, -47.3016, -47.2776]],
  ['Monitor', [2.42, 6.15, 1.0, -11.0294, -15.9836, -0.6583, -2.1529, 12.1324, 4.6479, -1.0949, 5.2482]],
];

describe('MOD-02 reference vectors on Android', () => {
  it.each(REFERENCE)('%s', async (expected, x) => {
    expect((await decide(x)).label).toBe(expected);
  });

  it('gives the same results when run all at once', async () => {
    const labels = await Promise.all(REFERENCE.map(async ([, x]) => (await decide(x)).label));
    expect(labels).toEqual(REFERENCE.map(([l]) => l));
  });
});

describe('Possible estrus: walking well above her own baseline', () => {
  it.each<[string, Named, Label]>([
    ['walking +60 % (edge)', { dist_pct: 60 }, 'Possible Estrus'],
    ['walking +59 %', { dist_pct: 59 }, 'Monitor'],
    ['z-score 2.5 (edge)', { dist_z: 2.5 }, 'Possible Estrus'],
    ['walking +100 % with a small rumination dip', { dist_pct: 100, rum_pct: -20 }, 'Possible Estrus'],
    ['walking +100 % but rumination -40 % (edge)', { dist_pct: 100, rum_pct: -40 }, 'Health Concern'],
    ['walking +100 % but rumination -50 %', { dist_pct: 100, rum_pct: -50 }, 'Health Concern'],
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

describe('Health concern: rumination or walking clearly down', () => {
  it.each<[string, Named, Label]>([
    ['rumination -25 % (edge)', { rum_pct: -25 }, 'Health Concern'],
    ['rumination -24 %', { rum_pct: -24 }, 'Monitor'],
    ['rumination z-score -2.5', { rum_z: -2.5 }, 'Health Concern'],
    ['walking -50 % (edge)', { dist_pct: -50 }, 'Health Concern'],
    ['under 4 h of rumination on a full day', { rumination_hr: 3.9, coverage: 1 }, 'Health Concern'],
    ['under 4 h of rumination on a partial day', { rumination_hr: 3.9, coverage: 0.8 }, 'Normal'],
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

describe('Monitor: smaller changes or a patchy day', () => {
  it.each<[string, Named, Label]>([
    ['walking +40 %', { dist_pct: 40 }, 'Monitor'],
    ['walking -40 %', { dist_pct: -40 }, 'Monitor'],
    ['walking +39 %', { dist_pct: 39 }, 'Normal'],
    ['rumination -12 % (edge)', { rum_pct: -12 }, 'Monitor'],
    ['rumination -11 %', { rum_pct: -11 }, 'Normal'],
    ['under half the readings', { coverage: 0.49 }, 'Monitor'],
    ['exactly half the readings', { coverage: 0.5 }, 'Normal'],
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

describe('Normal', () => {
  it('an ordinary day is Normal with high confidence', async () => {
    expect(await decide(vec())).toMatchObject({ label: 'Normal', confidence: 0.95 });
  });

  it('more rumination than usual is not a problem', async () => {
    expect(await labelOf({ rum_pct: 60, rum_z: 3 })).toBe('Normal');
  });
});

describe('APP-04 confidence', () => {
  it('a result right at the threshold is low confidence (< 0.6)', async () => {
    expect((await decide(vec({ dist_pct: 60 }))).confidence).toBeLessThan(0.6);
  });

  it('a strong signal is confident but capped at 0.95', async () => {
    expect((await decide(vec({ dist_pct: 200 }))).confidence).toBe(0.95);
  });

  it('stays between 0.55 and 0.95 and the probabilities add up to 1', async () => {
    const values = [-100, -50, -25, -12, 0, 12, 40, 60, 120, 200];
    for (const dist_pct of values) {
      for (const rum_pct of values) {
        for (const coverage of [0.3, 1]) {
          const { confidence, probs } = await decide(vec({ dist_pct, rum_pct, coverage }));
          expect(confidence).toBeGreaterThanOrEqual(0.55);
          expect(confidence).toBeLessThanOrEqual(0.95);
          expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
        }
      }
    }
  });
});

describe('APP-01 whole cow histories (like the demo cows)', () => {
  const DAY = '2026-11-20';
  const daysBefore = (n: number) => {
    const t = new Date(DAY + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() - n);
    return t.toISOString().slice(0, 10);
  };
  /** 14 steady days, then `today`. */
  const cow = (today: Omit<DailyRow, 'day'>): DailyRow[] => [
    ...Array.from({ length: 14 }, (_, i) => ({ day: daysBefore(14 - i), distance_km: 4, rumination_hr: 8, n_readings: 48 })),
    { day: DAY, ...today },
  ];

  it('a steady cow is Normal', async () => {
    expect((await classifyDay(cow({ distance_km: 4.1, rumination_hr: 7.9, n_readings: 48 }), DAY))?.label).toBe('Normal');
  });

  it('a cow walking more than twice her usual is Possible Estrus', async () => {
    expect((await classifyDay(cow({ distance_km: 10.5, rumination_hr: 7.5, n_readings: 48 }), DAY))?.label).toBe(
      'Possible Estrus',
    );
  });

  it('a cow chewing much less is a Health Concern', async () => {
    expect((await classifyDay(cow({ distance_km: 3, rumination_hr: 5, n_readings: 48 }), DAY))?.label).toBe('Health Concern');
  });

  it('APP-03 a day with no data gives no label', async () => {
    expect(await classifyDay(cow({ distance_km: null, rumination_hr: null, n_readings: 0 }), DAY)).toBeNull();
  });

  it('APP-02 a new cow with an unusual first day is not flagged', async () => {
    const rows: DailyRow[] = [{ day: DAY, distance_km: 10.5, rumination_hr: 7.5, n_readings: 48 }];
    expect((await classifyDay(rows, DAY))?.label).toBe('Normal');
  });
});
