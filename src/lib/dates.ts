// UTC date helpers for 'YYYY-MM-DD' day strings.

/** `day` shifted by `n` days (n may be negative). */
export const addDays = (day: string, n: number) => {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** Every day from `from` to `to`, inclusive. */
export const dayRange = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/** ISO timestamp for the start (00:00 UTC) of `day`. */
export const startOfDayIso = (day: string) => `${day}T00:00:00.000Z`;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Sun 18' — short axis label (UTC, locale-independent so server and client render the same). */
export const shortDayLabel = (day: string) => {
  const t = new Date(day + 'T00:00:00Z');
  return `${WEEKDAYS[t.getUTCDay()]} ${t.getUTCDate()}`;
};

/** 'Sun 18 Oct 2026'. */
export const longDayLabel = (day: string) => {
  const t = new Date(day + 'T00:00:00Z');
  return `${WEEKDAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
};

/** '4 AM' (UTC). */
export const hourLabel = (ms: number) => {
  const h = new Date(ms).getUTCHours();
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
};

/** '9 Aug, 19:53 UTC'. */
export const timestampLabel = (iso: string) => {
  const t = new Date(iso);
  const hh = String(t.getUTCHours()).padStart(2, '0');
  const mm = String(t.getUTCMinutes()).padStart(2, '0');
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}, ${hh}:${mm} UTC`;
};
