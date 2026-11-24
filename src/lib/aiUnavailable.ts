// Error used by both classifiers when the on-device model can't load or run.
// Screens show "AI unavailable" (with the raw readings) instead of crashing.

export class AIUnavailableError extends Error {
  constructor(cause?: unknown) {
    const detail = cause instanceof Error ? cause.message : cause != null ? String(cause) : '';
    super(`AI unavailable – the on-device model could not run${detail ? ` (${detail})` : ''}.`);
    this.name = 'AIUnavailableError';
  }
}

/** True for AIUnavailableError (also after the error went through the query cache / persistence). */
export const isAIUnavailable = (e: unknown) =>
  e instanceof AIUnavailableError || (e instanceof Error && e.message.startsWith('AI unavailable'));
