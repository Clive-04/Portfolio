/** Page wipes for the Pixel Field Guide (ported from docs/mockups/field-guide-fx.js). */
export type WipeKind = 'blinds' | 'sweep' | 'tiles'

/** How long each wipe covers the screen before the jump runs, in ms. */
export const HOLD: Record<WipeKind, number> = { blinds: 560, sweep: 480, tiles: 800 }

/** Per tile (row-major), its start delay as a 0–1 fraction: a snake down even columns and up odd ones. */
export function tileOrder(cols: number, rows: number): number[] {
  const n = cols * rows
  const out: number[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push((c * rows + (c % 2 ? rows - 1 - r : r)) / n)
  return out
}
