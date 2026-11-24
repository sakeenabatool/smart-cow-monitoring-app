// App-wide configuration.

/**
 * true  = the app pretends "today" is DEMO_DAY (test data ends there).
 * false = use the real current date (UTC).
 */
export const USE_DEMO_DAY = true;

export const DEMO_DAY = '2026-10-18';

/** Today's date as 'YYYY-MM-DD' in UTC (daily_cow_features days are UTC). */
export const utcToday = () => new Date().toISOString().slice(0, 10);

/** The app's "today". Never classify or query a day after this. */
export const getAppDay = () => (USE_DEMO_DAY ? DEMO_DAY : utcToday());
