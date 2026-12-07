/**
 * Pointer tilt for the Cyberpunk identity card: the hologram leans gently
 * toward the pointer, at most `max` degrees (spec G2). Pure math.
 */

const clamp = (value: number) => Math.min(1, Math.max(-1, value))

/**
 * Rotation angles for a pointer at (px, py) over `rect`: pointer to the right
 * turns the card right (positive ry); pointer below the center tips its top
 * back (negative rx). Clamped to ±max at and beyond the card's edges.
 */
export function pointerTilt(
  px: number,
  py: number,
  rect: { left: number; top: number; width: number; height: number },
  max: number,
): { rx: number; ry: number } {
  const nx = clamp(((px - rect.left) / rect.width) * 2 - 1)
  const ny = clamp(((py - rect.top) / rect.height) * 2 - 1)
  // `+ 0` turns -0 into 0, so a centered pointer reports a clean { rx: 0, ry: 0 }.
  return { rx: -ny * max + 0, ry: nx * max + 0 }
}

/** Moves `current` a fraction `factor` of the way toward `target` (smooth, damped motion per frame). */
export function dampen(current: number, target: number, factor: number): number {
  return current + (target - current) * factor
}
