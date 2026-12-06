// Safety rules for showing a cow's result (pure: no React, no Supabase, no model).
// Wording rules from CLAUDE.md: a day with no data is "No data" (never a label), < 7 days of history is
// "Learning baseline", confidence < 0.6 is "Low confidence", and a model failure is "AI unavailable"
// (never a guessed status).
import type { CLASSES } from '@/features';

/** Results below this confidence are flagged "low confidence". */
export const LOW_CONFIDENCE = 0.6;

/** Fewer days of history than this = "Learning baseline". */
export const MIN_HISTORY_DAYS = 7;

export const isLowConfidence = (confidence: number | null | undefined) =>
  confidence != null && confidence < LOW_CONFIDENCE;

export const isLearningBaseline = (historyDays: number) => historyDays < MIN_HISTORY_DAYS;

export type StatusInput = {
  label: (typeof CLASSES)[number] | null;
  confidence: number | null;
  historyDays: number;
};

export type StatusVerdict =
  | { kind: 'ai-unavailable' }
  | { kind: 'no-data'; learningBaseline: boolean }
  | {
      kind: 'result';
      label: (typeof CLASSES)[number];
      confidence: number | null;
      lowConfidence: boolean;
      learningBaseline: boolean;
    };

/**
 * What a screen may show for one cow-day. `aiUnavailable` wins over everything (never show a guess),
 * then a missing label is "No data"; otherwise the label with its low-confidence / learning flags.
 */
export function statusVerdict(status: StatusInput | null | undefined, aiUnavailable: boolean): StatusVerdict {
  if (aiUnavailable) return { kind: 'ai-unavailable' };
  const learningBaseline = isLearningBaseline(status?.historyDays ?? 0);
  if (!status || status.label == null) return { kind: 'no-data', learningBaseline };
  return {
    kind: 'result',
    label: status.label,
    confidence: status.confidence,
    lowConfidence: isLowConfidence(status.confidence),
    learningBaseline,
  };
}
