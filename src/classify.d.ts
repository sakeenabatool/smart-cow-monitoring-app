// Shared types for the platform-specific model runner.
// Metro picks classify.native.ts (Android/iOS) or classify.web.ts (web) at bundle time;
// TypeScript resolves `@/classify` to this file. Keep both implementations matching it.
import type { CLASSES, DailyRow } from './features';

export declare function getModel(): Promise<unknown>;

export declare function runRaw(x: number[]): Promise<number[]>;

export declare function classifyDay(
  rows: DailyRow[],
  day: string,
): Promise<{ label: (typeof CLASSES)[number]; confidence: number; probs: number[] } | null>;
