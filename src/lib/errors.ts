// Turning errors into short, clear messages for the screen.

const NETWORK_ERROR =
  /failed to fetch|network ?request failed|networkerror|fetch failed|load failed|ERR_INTERNET|timed? ?out|can't reach/i;

const raw = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ''));

/** True when the request never reached the server (offline, server down, timeout). */
export const isNetworkError = (e: unknown) => NETWORK_ERROR.test(raw(e));

/** Message for an error state. Network failures get a plain explanation instead of "TypeError…". */
export function errorMessage(e: unknown): string {
  if (isNetworkError(e))
    return "No connection, and this data hasn't been saved on this device yet. Try again when you're back online.";
  return raw(e) || 'Something went wrong.';
}
