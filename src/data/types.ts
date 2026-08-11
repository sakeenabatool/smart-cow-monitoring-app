export type Reading = {
  id: number;
  created_at: string;
  temp_c: number;
  humidity: number;
  co2_ppm: number;
  scd_temp: number;
  scd_humidity: number;
  mq135_v: number;
  mq4_v: number;
};

export type MetricKey = Exclude<keyof Reading, 'id' | 'created_at'>;

export type AppendDayResult = {
  added: Reading[];
  evicted: Reading[];
};

export interface ReadingsSource {
  getReadings(): Promise<Reading[]>;
  appendDay(): Promise<AppendDayResult>;
  reset(): Promise<void>;
}
