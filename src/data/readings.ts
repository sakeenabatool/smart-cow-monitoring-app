// Collar-derived daily feature queries (use through src/data/hooks.ts).
import type { DailyRow } from '@/features';

import { supabase } from './supabase';

type DailyFeatureRow = {
  day: string;
  distance_km: number | string | null;
  rumination_hr: number | string | null;
  n_readings: number | null;
};

// numeric columns can arrive as strings; keep null as null
const toNum = (v: number | string | null) => (v == null ? null : Number(v));

/** Daily rows for one cow with `from` <= day <= `to` (UTC days), ordered by day. */
export async function getDailyFeatures(cowId: string, from: string, to: string): Promise<DailyRow[]> {
  const { data, error } = await supabase
    .from('daily_cow_features')
    .select('day, distance_km, rumination_hr, n_readings')
    .eq('cow_id', cowId)
    .gte('day', from)
    .lte('day', to)
    .order('day');
  if (error) throw new Error(`Failed to load data for ${cowId}: ${error.message}`);
  return ((data ?? []) as DailyFeatureRow[]).map((r) => ({
    day: r.day,
    distance_km: toNum(r.distance_km),
    rumination_hr: toNum(r.rumination_hr),
    n_readings: r.n_readings ?? 0,
  }));
}

export type HerdDailyRow = DailyRow & { cow_id: string };

const PAGE = 1000; // PostgREST's default max rows per request

/** Daily rows for every cow with `from` <= day <= `to`, ordered by day then cow. Pages past 1000 rows. */
export async function getHerdDailyRows(from: string, to: string): Promise<HerdDailyRow[]> {
  const out: HerdDailyRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from('daily_cow_features')
      .select('cow_id, day, distance_km, rumination_hr, n_readings')
      .gte('day', from)
      .lte('day', to)
      .order('day')
      .order('cow_id')
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`Failed to load herd data: ${error.message}`);
    const rows = (data ?? []) as (DailyFeatureRow & { cow_id: string })[];
    out.push(
      ...rows.map((r) => ({
        cow_id: r.cow_id,
        day: r.day,
        distance_km: toNum(r.distance_km),
        rumination_hr: toNum(r.rumination_hr),
        n_readings: r.n_readings ?? 0,
      })),
    );
    if (rows.length < PAGE) return out;
  }
}
