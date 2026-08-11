import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppendDayResult, Reading, ReadingsSource } from './types';

// Change these two and the seed/window/eviction logic below adapts automatically.
export const WINDOW_DAYS = 7;
export const INTERVAL_MINUTES = 60;

const ROWS_PER_WINDOW = (WINDOW_DAYS * 24 * 60) / INTERVAL_MINUTES;
const STORAGE_KEY = 'mock_readings_v1';
const GLOBAL_SEED = 20240521;

// --- seeded PRNG -----------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function rowSeed(id: number, salt: number): number {
  return (GLOBAL_SEED ^ Math.imul(id + 1, 2654435761) ^ Math.imul(salt + 1, 40503)) >>> 0;
}

function gaussian(rng: () => number, stddev: number): number {
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * stddev;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// --- shape helpers -----------------------------------------------------

function diurnal(hourFrac: number, min: number, max: number, peakHour: number): number {
  const mid = (min + max) / 2;
  const amp = (max - min) / 2;
  return mid + amp * Math.cos(((2 * Math.PI) / 24) * (hourFrac - peakHour));
}

function drift(timeMs: number, key: string, amplitude: number, periodHours: number): number {
  const phaseHours = hashString(key) % periodHours;
  const hoursSinceEpoch = timeMs / 3600000;
  return amplitude * Math.sin(((2 * Math.PI) / periodHours) * (hoursSinceEpoch + phaseHours));
}

function floorToHour(date: Date): Date {
  const floored = new Date(date);
  floored.setUTCMinutes(0, 0, 0);
  return floored;
}

// --- reading generation --------------------------------------------------

const DRIFT_PERIOD_HOURS = 84; // ~3.5 days

function generateReading(id: number, date: Date): Reading {
  const timeMs = date.getTime();
  const hourFrac = date.getUTCHours() + date.getUTCMinutes() / 60;

  const tempBase = diurnal(hourFrac, 18, 33, 15);
  const tempDrift = drift(timeMs, 'temp_c', 1.2, DRIFT_PERIOD_HOURS);
  const temp_c = clamp(
    tempBase + tempDrift + gaussian(mulberry32(rowSeed(id, 0)), 0.4),
    18,
    33
  );

  // Inversely correlated: shares temp's phase but subtracted, so humidity troughs when temp peaks.
  const humidityBase = 65 - (temp_c - 25.5) * ((85 - 45) / (33 - 18)) * 0.6;
  const humidityDrift = -tempDrift * 1.5;
  const humidity = clamp(
    humidityBase + humidityDrift + gaussian(mulberry32(rowSeed(id, 1)), 1.5),
    45,
    85
  );

  const co2Base = diurnal(hourFrac, 450, 1800, 3); // higher overnight, lower midday
  const co2Drift = drift(timeMs, 'co2_ppm', 80, DRIFT_PERIOD_HOURS);
  const co2_ppm = clamp(
    co2Base + co2Drift + gaussian(mulberry32(rowSeed(id, 2)), 40),
    450,
    1800
  );

  const scd_temp = clamp(temp_c + 0.8 + gaussian(mulberry32(rowSeed(id, 3)), 0.3), 18, 34);
  const scd_humidity = clamp(
    humidity - 2 + gaussian(mulberry32(rowSeed(id, 4)), 1),
    40,
    85
  );

  const mq135_v = clamp(
    0.4 +
      ((co2_ppm - 450) / (1800 - 450)) * (2.6 - 0.4) +
      gaussian(mulberry32(rowSeed(id, 5)), 0.08),
    0.4,
    2.6
  );

  const mq4Base = 0.5 + diurnal(hourFrac, 0, 0.3, 15) + drift(timeMs, 'mq4_v', 0.08, DRIFT_PERIOD_HOURS);
  const spikeRng = mulberry32(rowSeed(id, 6));
  const spike = spikeRng() < 0.04 ? spikeRng() * 1.1 : 0;
  const mq4_v = clamp(mq4Base + gaussian(mulberry32(rowSeed(id, 7)), 0.05) + spike, 0.3, 1.9);

  return {
    id,
    created_at: date.toISOString(),
    temp_c,
    humidity,
    co2_ppm,
    scd_temp,
    scd_humidity,
    mq135_v,
    mq4_v,
  };
}

function seedInitial(): Reading[] {
  const newestTime = floorToHour(new Date());
  const rows: Reading[] = [];
  for (let i = 0; i < ROWS_PER_WINDOW; i++) {
    const id = i + 1;
    const time = new Date(
      newestTime.getTime() - (ROWS_PER_WINDOW - 1 - i) * INTERVAL_MINUTES * 60000
    );
    rows.push(generateReading(id, time));
  }
  return rows;
}

// --- persistence -----------------------------------------------------------

async function readStore(): Promise<Reading[] | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Reading[]) : null;
}

async function writeStore(rows: Reading[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
}

async function ensureSeeded(): Promise<Reading[]> {
  const existing = await readStore();
  if (existing && existing.length > 0) return existing;
  const seeded = seedInitial();
  await writeStore(seeded);
  return seeded;
}

// --- ReadingsSource implementation -----------------------------------------

export const mockSource: ReadingsSource = {
  async getReadings() {
    return ensureSeeded();
  },

  async appendDay() {
    const rows = await ensureSeeded();
    const lastRow = rows[rows.length - 1];
    const maxId = rows[rows.length - 1].id;
    const lastTime = new Date(lastRow.created_at);

    const added: Reading[] = [];
    const hoursToAdd = 24 * (60 / INTERVAL_MINUTES);
    for (let i = 1; i <= hoursToAdd; i++) {
      const time = new Date(lastTime.getTime() + i * INTERVAL_MINUTES * 60000);
      added.push(generateReading(maxId + i, time));
    }

    const merged = [...rows, ...added];
    const newestMs = new Date(merged[merged.length - 1].created_at).getTime();
    // ROWS_PER_WINDOW rows spaced INTERVAL_MINUTES apart span (ROWS_PER_WINDOW - 1)
    // intervals oldest-to-newest, not WINDOW_DAYS worth — using the full 7 days here
    // would keep one extra row (fencepost) and break the "always 168 rows" invariant.
    const cutoffMs = newestMs - (ROWS_PER_WINDOW - 1) * INTERVAL_MINUTES * 60000;

    const kept: Reading[] = [];
    const evicted: Reading[] = [];
    for (const row of merged) {
      if (new Date(row.created_at).getTime() < cutoffMs) {
        evicted.push(row);
      } else {
        kept.push(row);
      }
    }

    await writeStore(kept);
    return { added, evicted };
  },

  async reset() {
    await writeStore(seedInitial());
  },
};
