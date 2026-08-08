import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

const TABLE = 'sensor_readings';
const HISTORY_SIZE = 40;

export function useSensorReadings() {
  const [readings, setReadings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReadings = useCallback(async () => {
    setError(null);
    const { data, error: fetchError } = await supabase
      .from(TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(HISTORY_SIZE);

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setReadings((data ?? []).slice().reverse());
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchReadings();

    const channel = supabase
      .channel('sensor_readings-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: TABLE },
        (payload) => {
          setReadings((prev) => [...prev, payload.new].slice(-HISTORY_SIZE));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchReadings]);

  return {
    readings,
    latest: readings[readings.length - 1] ?? null,
    isLoading,
    error,
    refetch: fetchReadings,
  };
}
