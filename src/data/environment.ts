// Barn sensor queries (use through src/data/hooks.ts).
import { supabase } from './supabase';

export type SensorReading = {
  created_at: string;
  temp_c: number | null;
  humidity: number | null;
  mq135_v: number | null; // raw sensor voltage, not a calibrated value
  mq4_v: number | null; // raw sensor voltage, not a calibrated value
  co2_ppm: number | null;
  scd_temp: number | null;
  scd_humidity: number | null;
};

type Raw = { [K in keyof SensorReading]: K extends 'created_at' ? string : number | string | null };

const COLUMNS = 'created_at, temp_c, humidity, mq135_v, mq4_v, co2_ppm, scd_temp, scd_humidity';
const PAGE = 1000; // PostgREST's default max rows per request
const MAX_ROWS = 20000; // safety cap (~7 days at one reading every 30 s)

const toNum = (v: number | string | null) => (v == null ? null : Number(v));

/** Sensor readings with fromIso <= created_at < toIso, oldest first. Pages past the 1000-row limit. */
export async function getSensorReadings(fromIso: string, toIso: string): Promise<SensorReading[]> {
  const rows: Raw[] = [];
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
    const { data, error } = await supabase
      .from('sensor_readings')
      .select(COLUMNS)
      .gte('created_at', fromIso)
      .lt('created_at', toIso)
      .order('created_at')
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`Failed to load barn sensors: ${error.message}`);
    rows.push(...((data ?? []) as Raw[]));
    if (!data || data.length < PAGE) break;
  }
  return rows.map((r) => ({
    created_at: r.created_at,
    temp_c: toNum(r.temp_c),
    humidity: toNum(r.humidity),
    mq135_v: toNum(r.mq135_v),
    mq4_v: toNum(r.mq4_v),
    co2_ppm: toNum(r.co2_ppm),
    scd_temp: toNum(r.scd_temp),
    scd_humidity: toNum(r.scd_humidity),
  }));
}

/** Time of the newest reading strictly before `beforeIso`, or null when there is none. */
export async function getLatestReadingTime(beforeIso: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('sensor_readings')
    .select('created_at')
    .lt('created_at', beforeIso)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) throw new Error(`Failed to load barn sensors: ${error.message}`);
  return (data?.[0] as { created_at: string } | undefined)?.created_at ?? null;
}
