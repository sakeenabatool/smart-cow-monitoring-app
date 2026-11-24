// Cow queries (plain async functions; use them through src/data/hooks.ts).
import { supabase } from './supabase';

export type Cow = { cow_id: string };

/** All cows, ordered by cow_id. Reads the `cow_list` view (supabase/01_cow_list.sql). */
export async function listCows(): Promise<Cow[]> {
  const { data, error } = await supabase.from('cow_list').select('cow_id').order('cow_id');
  if (error) throw new Error(`Failed to load cows: ${error.message}`);
  return (data ?? []) as Cow[];
}
