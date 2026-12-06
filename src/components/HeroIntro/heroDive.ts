/**
 * Pure timing and beat schedule for the Cyberpunk Hero Intro dive:
 *   shear -> socket -> open -> flight -> seat -> locked -> cut
 *
 * Kept DOM-free so `npm test` verifies total budget and reduced-motion bypass.
 */
export type HeroDiveStage = 'idle' | 'shear' | 'socket' | 'open' | 'flight' | 'seat' | 'locked' | 'cut'

export interface HeroDiveBeat {
  stage: Exclude<HeroDiveStage, 'idle'>
  at: number
  durationMs: number
}

export const HERO_DIVE_MS = {
  shear: 150,
  socket: 200,
  open: 110,
  flight: 380,
  seat: 240,
  locked: 240,
  cut: 240,
  reducedHold: 120,
} as const

/**
 * Computes the ordered beat schedule for clicking "Dive into the net" on `#top`.
 * Under reduced motion / forced colors, collapses to a brief locked state then direct jump.
 */
export function heroDivePlan(reducedMotion: boolean): HeroDiveBeat[] {
  if (reducedMotion) {
    return [
      { stage: 'locked', at: 0, durationMs: HERO_DIVE_MS.reducedHold },
      { stage: 'cut', at: HERO_DIVE_MS.reducedHold, durationMs: 0 },
    ]
  }

  const order: Array<Exclude<HeroDiveStage, 'idle'>> = ['shear', 'socket', 'open', 'flight', 'seat', 'locked', 'cut']
  let cursor = 0
  return order.map((stage) => {
    const durationMs = HERO_DIVE_MS[stage]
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
