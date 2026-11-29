/**
 * Magnetic pull for the Cyberpunk buttons (interactions spec I4): how far the
 * plate leans toward the pointer. Proportional to the pointer's distance from
 * the box's center, so it is still at the center and reaches ±max at the
 * edges; anything past an edge is clamped. Pure, so `npm test` covers it.
 */
export function magnetOffset(
  pointer: { x: number; y: number },
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  max: number,
): { x: number; y: number } {
  const axis = (at: number, start: number, size: number) => {
    if (max <= 0 || size <= 0) return 0
    const t = (at - (start + size / 2)) / (size / 2)
    // `+ 0` turns -0 into 0, so a centered pointer reads as exactly no pull.
    return Math.max(-max, Math.min(max, t * max)) + 0
  }
  return { x: axis(pointer.x, rect.left, rect.width), y: axis(pointer.y, rect.top, rect.height) }
}
