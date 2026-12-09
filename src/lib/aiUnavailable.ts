/**
 * AI Unavailable Error Handling Module
 * 
 * Custom error class for when the on-device ML model fails to load or run.
 * This can happen due to:
 * - Network issues (CDN unreachable on web)
 * - Browser incompatibility
 * - Device constraints (insufficient memory)
 * - Missing model files
 * 
 * When this error occurs, the app falls back to showing raw sensor data
 * instead of crashing, maintaining data visibility to the farmer.
 * 
 * @module lib/aiUnavailable
 */

/**
 * Custom Error for AI/ML model unavailability
 * 
 * Wraps underlying errors (network, file not found, etc.) with a user-friendly message.
 * Farmers see "AI unavailable" UI with raw data displayed instead of blank screens.
 * 
 * @example
 *   try {
 *     await classifyDay(rows, day);
 *   } catch (e) {
 *     if (isAIUnavailable(e)) {
 *       // Show raw sensor data as fallback
 *     }
 *   }
 */
export class AIUnavailableError extends Error {
  /**
   * @param {unknown} cause - Original error (Error object, string, or other value)
   */
  constructor(cause?: unknown) {
    const detail = cause instanceof Error ? cause.message : cause != null ? String(cause) : '';
    super(`AI unavailable – the on-device model could not run${detail ? ` (${detail})` : ''}.`);
    this.name = 'AIUnavailableError';
  }
}

/**
 * Check if an error is AI unavailability (including from cached/persisted data)
 * 
 * This handles:
 * - Direct AIUnavailableError instances
 * - Errors that passed through query caching or persistence layers
 *   (may lose type info but message is preserved)
 * 
 * @param {unknown} e - Error to check
 * @returns {boolean} True if error is AI unavailability
 * 
 * @example
 *   const error = await someQuery().catch(err => err);
 *   if (isAIUnavailable(error)) {
 *     // Fallback UI - show raw data
 *   }
 */
export const isAIUnavailable = (e: unknown) =>
  e instanceof AIUnavailableError || (e instanceof Error && e.message.startsWith('AI unavailable'));
