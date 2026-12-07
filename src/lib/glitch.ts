/**
 * The Cyberpunk section-arrival glitch decision (FUI v6 spec 7.2). Pure, so the guards are tested
 * without a browser; useSectionGlitch.ts feeds it the live `activeId`.
 */

/** The new section must hold this long before the glitch commits. */
export const SETTLE_MS = 90
/** Minimum time between two glitches. */
export const COOLDOWN_MS = 600
/** How long the glitch attributes stay on the arriving scene. */
export const GLITCH_MS = 300

export type GlitchState = {
  /** The section the page is showing as far as the glitch knows (null until the first one is seen). */
  committed: string | null
  /** The one before it, for spotting a wobble back. */
  previous: string | null
  /** When the last glitch fired (-Infinity for none). */
  lastAt: number
  /** True while a tracker or link jump is still scrolling. */
  jumping: boolean
}

export const initialGlitchState = (): GlitchState => ({ committed: null, previous: null, lastAt: -Infinity, jumping: false })

/**
 * Whether `candidate` (the active section, held for `heldMs`) should glitch now. A blocked candidate
 * leaves the state alone, so the caller asks again until it settles, cools down or the jump ends.
 */
export function decideGlitch(state: GlitchState, candidate: string | null, heldMs: number, now: number, atTop: boolean): { fire: boolean; state: GlitchState } {
  const hold = { fire: false, state }
  if (candidate === null || candidate === state.committed) return hold
  const move = { ...state, committed: candidate, previous: state.committed }
  // The first section seen, and anything at the very top, is just where the page is: no glitch.
  if (state.committed === null || atTop) return { fire: false, state: move }
  if (heldMs < SETTLE_MS || state.jumping) return hold
  if (now - state.lastAt < COOLDOWN_MS) return candidate === state.previous ? { fire: false, state: move } : hold
  return { fire: true, state: { ...move, lastAt: now } }
}
