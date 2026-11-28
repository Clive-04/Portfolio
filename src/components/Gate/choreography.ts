/**
 * Pure geometry and timing helpers for the gate's neural insertion and
 * handoff (spec §8). No DOM: dive.ts and reconstruct.ts measure, these decide.
 */

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

/** How far the shard lifts out of the Dive button's port before it travels. */
const EJECT_LIFT = 18
/** The gap between the shard's contacts and the socket while it lines up. */
const ALIGN_GAP = 8
/** How deep the shard's contact edge sits inside the socket once seated. */
const SEAT_DEPTH = 6

/**
 * The shard's three key positions (its top-left corner): lifted out of the
 * port, lined up over the socket, and seated in it. Insertion is a straight
 * drop from `align` to `seated`, so the alignment is visible before it goes in.
 */
export function shardPath(port: Rect, socket: Rect, shard: { width: number; height: number }) {
  const x = socket.left + socket.width / 2 - shard.width / 2
  return {
    eject: { x: port.left, y: port.top - EJECT_LIFT },
    align: { x, y: socket.top - ALIGN_GAP - shard.height },
    seated: { x, y: socket.top + SEAT_DEPTH - shard.height },
  }
}

/** Translate (center to center) and scale that carry a gate region onto its hero counterpart. */
export function handoffDelta(from: Rect, to: Rect, scale: number): { dx: number; dy: number; scale: number } {
  return {
    dx: to.left + to.width / 2 - (from.left + from.width / 2),
    dy: to.top + to.height / 2 - (from.top + from.height / 2),
    scale,
  }
}

/** Scale for a line of text from its font size to the hero's (1 if either is unknown). */
export function textScale(fromFontPx: number, toFontPx: number): number {
  return fromFontPx > 0 && toFontPx > 0 ? toFontPx / fromFontPx : 1
}

/** The radius an opening centered at (cx, cy) needs to uncover the whole viewport. */
export function apertureRadius(cx: number, cy: number, vw: number, vh: number): number {
  return Math.max(Math.hypot(cx, cy), Math.hypot(vw - cx, cy), Math.hypot(cx, vh - cy), Math.hypot(vw - cx, vh - cy))
}

/** Original "signal noise" glyphs: angular capitals, digits, and a few marks. */
const GLYPHS = 'ABCDEFHKLMNPRTUVXYZ0123456789#/<>=+_'

/** A small integer hash, so the same seed, position, and step always give the same glyph. */
function hash(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * The text as the decorative copies show it while reconstructing: characters
 * lock in from the left as `progress` goes 0 → 1; the rest flicker through
 * noise glyphs (changing about 20 times over the run). Spaces stay spaces.
 */
export function scrambleText(text: string, seed: number, progress: number): string {
  if (progress >= 1) return text
  const locked = Math.floor(Math.max(0, progress) * text.length)
  const step = Math.floor(Math.max(0, progress) * 20)
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    out += i < locked || /\s/.test(ch) ? ch : GLYPHS[hash(seed, i, step) % GLYPHS.length]
  }
  return out
}
