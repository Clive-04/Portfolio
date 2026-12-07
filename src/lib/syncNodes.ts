/**
 * Logic for the Cyberpunk dot line (the "sync rail"): which section node is
 * current, how each node looks, and the scroll readout. Pure functions with no
 * DOM access, so Node's test runner can check them (syncNodes.test.ts).
 */

export type NodeState = 'passed' | 'current' | 'upcoming'

/** No node is current while the page is at its very top, even if a section was active before (there is no hero: Identity fills the first screen). */
export function currentNode(activeId: string | null, atTop: boolean): string | null {
  return atTop ? null : activeId
}

/** Nodes before the current one are passed, the rest upcoming; with no current node, all are upcoming. */
export function nodeStates(ids: readonly string[], current: string | null): NodeState[] {
  const at = current === null ? -1 : ids.indexOf(current)
  return ids.map((_, i) => (at === -1 || i > at ? 'upcoming' : i === at ? 'current' : 'passed'))
}

/**
 * The reader is "at the top" until the page scrolls (the stacked windows pin, so the first section's own top never moves).
 * On purpose, no node is current at the very top, even though Identity fills the first screen.
 */
export function isAtTop(scrollY: number): boolean {
  return scrollY <= 1
}

/** How far down the page the reader is, from 0 to 1 (0 when the page does not scroll). */
export function scrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const max = scrollHeight - viewportHeight
  if (max <= 0) return 0
  return Math.min(Math.max(scrollY / max, 0), 1)
}

/** "SYNC 042%" (zero-padded, so the readout never changes width). */
export function syncLabel(progress: number): string {
  return `SYNC ${String(Math.round(progress * 100)).padStart(3, '0')}%`
}
