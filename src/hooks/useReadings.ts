import { useCallback, useEffect, useState } from 'react';
import { readingsSource } from '../data';
import type { AppendDayResult, MetricKey, Reading } from '../data';

export type MetricStats = {
  latest: number;
  min: number;
  max: number;
  mean: number;
};

export function useReadings() {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastOp, setLastOp] = useState<AppendDayResult | null>(null);

  const load = useCallback(async () => {
    const rows = await readingsSource.getReadings();
    setReadings(rows);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addDay = useCallback(async () => {
    const result = await readingsSource.appendDay();
    setLastOp(result);
    await load();
  }, [load]);

  const reset = useCallback(async () => {
    await readingsSource.reset();
    setLastOp(null);
    await load();
  }, [load]);

  const getStats = useCallback(
    (key: MetricKey): MetricStats | null => {
      if (readings.length === 0) return null;
      let min = Infinity;
      let max = -Infinity;
      let sum = 0;
      for (const row of readings) {
        const value = row[key];
        if (value < min) min = value;
        if (value > max) max = value;
        sum += value;
      }
      return { min, max, mean: sum / readings.length, latest: readings[readings.length - 1][key] };
    },
    [readings]
  );

  return { readings, isLoading, lastOp, addDay, reset, getStats };
}
