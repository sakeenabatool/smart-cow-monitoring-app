// Android classifier: if/else rules on the 11 features (src/classify.native.ts).
// MOD-02 runs the same four reference inputs as the /model-test screen.
//
// Test IDs in this file (34 tests):
//   RULE-01  Reference vectors                (report MOD-02, Android)  5 tests
//   RULE-02  Possible estrus rule             (new)                     6 tests
//   RULE-03  Health concern rule              (new)                     6 tests
//   RULE-04  Monitor rule                     (new)                     7 tests
//   RULE-05  Normal                           (new)                     2 tests
//   RULE-06  Confidence                       (report APP-04)           3 tests
//   RULE-07  Whole cow histories              (report APP-01/02/03)     5 tests
//
// Most tests start from an ordinary day (4 km, 8 h rumination, full day, no change) and change
// one or two inputs. "edge" = exactly on a threshold; the next row is usually just short of it.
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

// RULE-01 (report MOD-02) The four reference inputs give the expected label on Android.
describe('MOD-02 reference vectors on Android', () => {
  // RULE-01.1 Normal vector → Normal
  // RULE-01.2 Estrus vector → Possible Estrus
  // RULE-01.3 Health vector → Health Concern
  // RULE-01.4 Monitor vector → Monitor
  it.each(REFERENCE)('%s', async (expected, x) => {
    expect((await decide(x)).label).toBe(expected);
  });

  // RULE-01.5 Running all four at the same time gives the same labels (as the Herd screen does).
  it('gives the same results when run all at once', async () => {
    const labels = await Promise.all(REFERENCE.map(async ([, x]) => (await decide(x)).label));
    expect(labels).toEqual(REFERENCE.map(([l]) => l));
  });
});

// RULE-02 Possible estrus: walking ≥ +60 % (or z ≥ 2.5) and rumination not down by 40 % or more.
describe('Possible estrus: walking well above her own baseline', () => {
  // RULE-02.1 – RULE-02.6: one test per row
  it.each<[string, Named, Label]>([
    ['walking +60 % (edge)', { dist_pct: 60 }, 'Possible Estrus'], //                                RULE-02.1
    ['walking +59 %', { dist_pct: 59 }, 'Monitor'], //                                                RULE-02.2
    ['z-score 2.5 (edge)', { dist_z: 2.5 }, 'Possible Estrus'], //                                    RULE-02.3
    ['walking +100 % with a small rumination dip', { dist_pct: 100, rum_pct: -20 }, 'Possible Estrus'], // RULE-02.4
    ['walking +100 % but rumination -40 % (edge)', { dist_pct: 100, rum_pct: -40 }, 'Health Concern'], // RULE-02.5
    ['walking +100 % but rumination -50 %', { dist_pct: 100, rum_pct: -50 }, 'Health Concern'], //     RULE-02.6
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

// RULE-03 Health concern: rumination ≤ -25 % (or z ≤ -2.5), walking ≤ -50 %, or < 4 h of
// rumination on a full day.
describe('Health concern: rumination or walking clearly down', () => {
  // RULE-03.1 – RULE-03.6: one test per row
  it.each<[string, Named, Label]>([
    ['rumination -25 % (edge)', { rum_pct: -25 }, 'Health Concern'], //                           RULE-03.1
    ['rumination -24 %', { rum_pct: -24 }, 'Monitor'], //                                          RULE-03.2
    ['rumination z-score -2.5', { rum_z: -2.5 }, 'Health Concern'], //                             RULE-03.3
    ['walking -50 % (edge)', { dist_pct: -50 }, 'Health Concern'], //                              RULE-03.4
    ['under 4 h of rumination on a full day', { rumination_hr: 3.9, coverage: 1 }, 'Health Concern'], // RULE-03.5
    ['under 4 h of rumination on a partial day', { rumination_hr: 3.9, coverage: 0.8 }, 'Normal'], //    RULE-03.6 (low hours may just be missing data)
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

// RULE-04 Monitor: walking ±40 % or more, rumination -12 % or less, or under half the readings.
describe('Monitor: smaller changes or a patchy day', () => {
  // RULE-04.1 – RULE-04.7: one test per row
  it.each<[string, Named, Label]>([
    ['walking +40 %', { dist_pct: 40 }, 'Monitor'], //               RULE-04.1
    ['walking -40 %', { dist_pct: -40 }, 'Monitor'], //              RULE-04.2
    ['walking +39 %', { dist_pct: 39 }, 'Normal'], //                RULE-04.3
    ['rumination -12 % (edge)', { rum_pct: -12 }, 'Monitor'], //     RULE-04.4
    ['rumination -11 %', { rum_pct: -11 }, 'Normal'], //             RULE-04.5
    ['under half the readings', { coverage: 0.49 }, 'Monitor'], //   RULE-04.6
    ['exactly half the readings', { coverage: 0.5 }, 'Normal'], //   RULE-04.7
  ])('%s → %s', async (_, changes, expected) => {
    expect(await labelOf(changes)).toBe(expected);
  });
});

// RULE-05 Normal: nothing far from the cow's own baseline.
describe('Normal', () => {
  // RULE-05.1 An ordinary day is Normal at the highest confidence (0.95).
  it('an ordinary day is Normal with high confidence', async () => {
    expect(await decide(vec())).toMatchObject({ label: 'Normal', confidence: 0.95 });
  });

  // RULE-05.2 Chewing more than usual (+60 %) is a good sign, not a problem.
  it('more rumination than usual is not a problem', async () => {
    expect(await labelOf({ rum_pct: 60, rum_z: 3 })).toBe('Normal');
  });
});

// RULE-06 (report APP-04) Confidence values the app shows next to each label.
describe('APP-04 confidence', () => {
  // RULE-06.1 A borderline result (exactly on the estrus threshold) is under 0.6 → "low confidence".
  it('a result right at the threshold is low confidence (< 0.6)', async () => {
    expect((await decide(vec({ dist_pct: 60 }))).confidence).toBeLessThan(0.6);
  });

  // RULE-06.2 A very strong signal (+200 % walking) is capped at 0.95, never 100 %.
  it('a strong signal is confident but capped at 0.95', async () => {
    expect((await decide(vec({ dist_pct: 200 }))).confidence).toBe(0.95);
  });

  // RULE-06.3 For 200 combinations of walking, rumination and coverage: confidence stays within
  // 0.55–0.95 and the four probabilities always add up to 1.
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

// RULE-07 (report APP-01/02/03) Full path: daily rows → features → rules → label.
// Each cow has 14 steady days (4 km, 8 h) and then the test day.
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

  // RULE-07.1 (APP-01) A day like her usual ones → Normal.
  it('a steady cow is Normal', async () => {
    expect((await classifyDay(cow({ distance_km: 4.1, rumination_hr: 7.9, n_readings: 48 }), DAY))?.label).toBe('Normal');
  });

  // RULE-07.2 (APP-01) 10.5 km in a day (like demo cow003) → Possible Estrus.
  it('a cow walking more than twice her usual is Possible Estrus', async () => {
    expect((await classifyDay(cow({ distance_km: 10.5, rumination_hr: 7.5, n_readings: 48 }), DAY))?.label).toBe(
      'Possible Estrus',
    );
  });

  // RULE-07.3 (APP-01) Rumination falls from 8 h to 5 h → Health Concern.
  it('a cow chewing much less is a Health Concern', async () => {
    expect((await classifyDay(cow({ distance_km: 3, rumination_hr: 5, n_readings: 48 }), DAY))?.label).toBe('Health Concern');
  });

  // RULE-07.4 (APP-03) No data for the day → no label at all ("No data").
  it('APP-03 a day with no data gives no label', async () => {
    expect(await classifyDay(cow({ distance_km: null, rumination_hr: null, n_readings: 0 }), DAY)).toBeNull();
  });

  // RULE-07.5 (APP-02) A new cow whose first day looks like estrus is not flagged (no baseline yet).
  it('APP-02 a new cow with an unusual first day is not flagged', async () => {
    const rows: DailyRow[] = [{ day: DAY, distance_km: 10.5, rumination_hr: 7.5, n_readings: 48 }];
    expect((await classifyDay(rows, DAY))?.label).toBe('Normal');
  });
});
