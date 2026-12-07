/**
 * Credential wallet motion helpers for the Cyberpunk design (spec 7.5). Pure logic.
 */

/** Card indexes in the order they deal out: the front card first, then alternating left and right. */
export function dealOrder(count: number, front: number): number[] {
  if (count <= 0) return []
  const start = Math.max(0, Math.min(count - 1, front))
  const order = [start]
  for (let k = 1; order.length < count; k++) {
    if (start - k >= 0) order.push(start - k)
    if (start + k < count) order.push(start + k)
  }
  return order
}

/**
 * The flash and beam are skipped when the next switch follows within 340 ms (<= 3 flashes/s
 * global photosensitive limit overrides spec 7.5's 250 ms; also suppresses held arrow keys).
 */
export function shouldFlash(lastSwitchAt: number, now: number): boolean {
  return now - lastSwitchAt > 340
}
