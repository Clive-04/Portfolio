/**
 * The identity readouts' count-up (shard reader spec V5): an eased integer for
 * `t` in 0..1. `t = 0` gives 0 and `t = 1` gives `to`; it ease-outs, so the
 * number lands softly. Values of `t` outside 0..1 are clamped.
 */
export function countUp(to: number, t: number): number {
  const p = Math.min(1, Math.max(0, t))
  return Math.round(to * (1 - (1 - p) ** 3))
}
