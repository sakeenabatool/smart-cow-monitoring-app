import type { MetricKey } from './types';

export type MetricMeta = {
  key: MetricKey;
  label: string;
  unit: string;
  color: string;
  decimals: number;
};

// Fixed hue order from the validated categorical palette — never cycled/reassigned.
export const METRICS: MetricMeta[] = [
  { key: 'temp_c', label: 'Temp', unit: '°C', color: '#2a78d6', decimals: 1 },
  { key: 'humidity', label: 'Humidity', unit: '%', color: '#eb6834', decimals: 0 },
  { key: 'co2_ppm', label: 'CO2', unit: 'ppm', color: '#1baf7a', decimals: 0 },
  { key: 'scd_temp', label: 'SCD Temp', unit: '°C', color: '#eda100', decimals: 1 },
  { key: 'scd_humidity', label: 'SCD Humidity', unit: '%', color: '#e87ba4', decimals: 0 },
  { key: 'mq135_v', label: 'MQ135', unit: 'V', color: '#008300', decimals: 2 },
  { key: 'mq4_v', label: 'MQ4', unit: 'V', color: '#4a3aa7', decimals: 2 },
];

export function getMetricMeta(key: MetricKey): MetricMeta {
  const meta = METRICS.find((m) => m.key === key);
  if (!meta) throw new Error(`Unknown metric key: ${key}`);
  return meta;
}
