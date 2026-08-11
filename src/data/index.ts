import { mockSource } from './mockSource';
import type { ReadingsSource } from './types';

// Swap point: once the Supabase table is live, replace this with a
// `supabaseSource: ReadingsSource` implementation and change only this line.
export const readingsSource: ReadingsSource = mockSource;

export type { AppendDayResult, MetricKey, Reading, ReadingsSource } from './types';
export { METRICS, getMetricMeta } from './metrics';
export type { MetricMeta } from './metrics';
