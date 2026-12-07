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

/** How far the shard lifts out of the Dive button before it travels. */
const EJECT_LIFT = 24
/** The gap between the shard's contacts and the port rim while it lines up. */
const ALIGN_GAP = 10
/** How much of the shard's length goes into the port (the grip cap stays outside). */
const INSERT_DEPTH = 0.65
/** Where the first push stops, as a share of the full depth. */
const DETENT = 0.4

/**
 * The shard's key positions for the side-port insertion (spec §9.4, §9.5), as
 * centers in the gate stage's own coordinates. The shard lies level, contacts
 * pointing right, into the port's rim (its left edge): lifted out of the Dive
 * button, lined up just short of the rim, pushed to a detent, then seated.
 */
export function portInsertPath(start: Point, port: Rect, shard: { length: number; width: number }) {
  const y = port.top + port.height / 2
  const half = shard.length / 2
  const depth = Math.round(INSERT_DEPTH * shard.length)
  return {
    eject: { x: start.x, y: start.y - EJECT_LIFT },
    align: { x: port.left - ALIGN_GAP - half, y },
    detent: { x: port.left - half + Math.round(DETENT * depth), y },
    seated: { x: port.left - half + depth, y },
    depth,
  }
}

/** The camera keeps this much screen edge clear on each side. */
const CAMERA_MARGIN = 12

/**
 * The camera move for the insertion (spec §9.5, P3): how close to zoom and how
 * far to pan, with the stage's transform origin at the port. `need` is how far
 * the action reaches left and right of the port, unzoomed (the shard's approach,
 * the housing, the readout). The zoom is as close as `maxZoom` while that span
 * fits on screen; the pan centers the span and puts the port at mid-height.
 */
export function cameraFor(port: Point, view: { width: number; height: number }, need: { left: number; right: number }, maxZoom: number) {
  const room = view.width - 2 * CAMERA_MARGIN
  const zoom = Math.max(1, Math.min(maxZoom, room / (need.left + need.right)))
  const x = CAMERA_MARGIN + need.left * zoom + (room - (need.left + need.right) * zoom) / 2
  return { zoom, tx: x - port.x, ty: view.height / 2 - port.y }
}

/** Translate (center to center) and scale that carry a gate region onto its Identity counterpart. */
export function handoffDelta(from: Rect, to: Rect, scale: number): { dx: number; dy: number; scale: number } {
  return {
    dx: to.left + to.width / 2 - (from.left + from.width / 2),
    dy: to.top + to.height / 2 - (from.top + from.height / 2),
    scale,
  }
}

/** Scale for a line of text from its font size to Identity's (1 if either is unknown). */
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
