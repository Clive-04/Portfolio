/**
 * Pure timing and beat schedule for the Cyberpunk Hero Intro cinematic dive:
 *   forge -> unfold -> align -> seat -> locked -> warp
 *
 * Kept DOM-free so `npm test` verifies total budget, warp swap offset, and reduced-motion bypass.
 */
export type HeroDiveStage = 'idle' | 'forge' | 'unfold' | 'align' | 'seat' | 'locked' | 'warp'

export interface HeroDiveBeat {
  stage: Exclude<HeroDiveStage, 'idle'>
  at: number
  durationMs: number
}

export const HERO_DIVE_MS = {
  /** Button condenses into the 3D Neural Shard while the holographic name pre-charges. */
  forge: 560,
  /** Holographic name shears into the 3D machined socket while the forged shard mag-lifts. */
  unfold: 480,
  /** Camera pushes in as the 3D shard arcs and spins edge-on into the open 26x7 slit. */
  align: 780,
  /** Two-stage mechanical insertion inside the 3D housing throat. */
  detent: 240,
  detentHold: 110,
  seatPush: 150,
  seatSnap: 40,
  /** Lock payoff: sparks, dual shockwaves, glowing core, manifold power-up. */
  locked: 480,
  /** Dive-through neural aperture handoff into Node 01 (`warpSwap` = scroll swap midpoint). */
  warp: 500,
  warpSwap: 200,
  reducedHold: 120,
} as const

export const HERO_SEAT_MS =
  HERO_DIVE_MS.detent + HERO_DIVE_MS.detentHold + HERO_DIVE_MS.seatPush + HERO_DIVE_MS.seatSnap

/**
 * Computes the ordered beat schedule for clicking "Dive into the net" on `#top`.
 * Under reduced motion / forced colors, collapses to a brief hold then direct jump.
 */
export function heroDivePlan(reducedMotion: boolean): HeroDiveBeat[] {
  if (reducedMotion) {
    return [
      { stage: 'locked', at: 0, durationMs: HERO_DIVE_MS.reducedHold },
      { stage: 'warp', at: HERO_DIVE_MS.reducedHold, durationMs: 0 },
    ]
  }

  const durations: Array<[Exclude<HeroDiveStage, 'idle'>, number]> = [
    ['forge', HERO_DIVE_MS.forge],
    ['unfold', HERO_DIVE_MS.unfold],
    ['align', HERO_DIVE_MS.align],
    ['seat', HERO_SEAT_MS],
    ['locked', HERO_DIVE_MS.locked],
    ['warp', HERO_DIVE_MS.warp],
  ]

  let cursor = 0
  return durations.map(([stage, durationMs]) => {
    const beat: HeroDiveBeat = { stage, at: cursor, durationMs }
    cursor += durationMs
    return beat
  })
}

export function heroDiveTotalMs(reducedMotion: boolean): number {
  const plan = heroDivePlan(reducedMotion)
  const last = plan[plan.length - 1]
  return last ? last.at + last.durationMs : 0
}
