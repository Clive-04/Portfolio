/**
 * The decode scramble (interactions spec I5, §5.5): text "decodes" through
 * noise glyphs, locking in from the left. Used by the Identity name and the
 * archive viewer, which draw each frame themselves.
 */
import { scrambleText } from '../components/Gate/choreography.ts'

/** A fixed seed: every decode of the same text flickers through the same glyphs. */
const SEED = 11

/**
 * The text at time `t` (0 → 1): characters lock in from the left and the
 * rest are noise glyphs. It always has the text's length, and at `t >= 1`
 * it is exactly the text.
 */
export function decodeFrame(text: string, t: number): string {
  return scrambleText(text, SEED, t)
}
