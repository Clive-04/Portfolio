/**
 * Personnel scanner entrance helpers (Cyberpunk spec 7.6).
 * Pure timing and chronological ordering so the component stays thin and testable.
 */

const BASE_DELAY_MS = 120
const PER_PERCENT_MS = 6
/** Ignite lasts 220 ms; capping at 760 ms guarantees every mark lands by 980 ms (< DONE_MS). */
export const MAX_IGNITE_DELAY_MS = 760

export function igniteDelay(x: number): number {
  const clamped = Math.max(0, x)
  return Math.min(MAX_IGNITE_DELAY_MS, Math.round(BASE_DELAY_MS + clamped * PER_PERCENT_MS))
}

export function byTime<T extends { x: number }>(marks: T[]): T[] {
  return [...marks].sort((a, b) => a.x - b.x)
}
