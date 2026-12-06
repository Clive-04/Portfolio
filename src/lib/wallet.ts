/**
 * Credential wallet motion helpers for the Cyberpunk design (spec 7.5). Pure logic.
 */

/** Card indexes in the order they deal out: the front card first, then alternating left and right. */
export function dealOrder(count: number, front: number): number[] {
  const order = [front]
  for (let k = 1; order.length < count; k++) {
    if (front - k >= 0) order.push(front - k)
    if (front + k < count) order.push(front + k)
  }
  return order
}

/** The flash and beam are skipped when the next switch follows within 250 ms (a held arrow key). */
export function shouldFlash(lastSwitchAt: number, now: number): boolean {
  return now - lastSwitchAt > 250
}
