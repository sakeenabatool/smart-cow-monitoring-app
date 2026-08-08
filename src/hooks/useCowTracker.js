import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

const TABLE = 'cow_tracker';
const PAGE_SIZE = 20;

export function useCowTracker() {
  const [readings, setReadings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReadings = useCallback(async () => {
    setError(null);
    const { data, error: fetchError } = await supabase
      .from(TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE);

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setReadings(data ?? []);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchReadings();

    const channel = supabase
      .channel('cow_tracker-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: TABLE },
        (payload) => {
          setReadings((prev) => [payload.new, ...prev].slice(0, PAGE_SIZE));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchReadings]);

  return { readings, latest: readings[0] ?? null, isLoading, error, refetch: fetchReadings };
}
