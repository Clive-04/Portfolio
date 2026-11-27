/**
 * Logic for the Cyberpunk dot line (the "sync rail"): which section node is
 * current, how each node looks, and the scroll readout. Pure functions with no
 * DOM access, so Node's test runner can check them (syncNodes.test.ts).
 */

export type NodeState = 'passed' | 'current' | 'upcoming'

/** No node is current while the reader is on the hero, even if a section was active before. */
export function currentNode(activeId: string | null, atTop: boolean): string | null {
  return atTop ? null : activeId
}

/** Nodes before the current one are passed, the rest upcoming; with no current node, all are upcoming. */
export function nodeStates(ids: readonly string[], current: string | null): NodeState[] {
  const at = current === null ? -1 : ids.indexOf(current)
  return ids.map((_, i) => (at === -1 || i > at ? 'upcoming' : i === at ? 'current' : 'passed'))
}

/** The reader is "at the top" while the first section still starts below the middle of the screen. */
export function isAtTop(firstSectionTop: number, viewportHeight: number): boolean {
  return firstSectionTop > viewportHeight * 0.5
}

/** How far down the page the reader is, from 0 to 1 (0 when the page does not scroll). */
export function scrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const max = scrollHeight - viewportHeight
  if (max <= 0) return 0
  return Math.min(Math.max(scrollY / max, 0), 1)
}

/** "SYNC 36%". */
export function syncLabel(progress: number): string {
  return `SYNC ${Math.round(progress * 100)}%`
}
