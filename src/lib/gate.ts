/**
 * Rules for the Cyberpunk entry gate (design stored as `classic`):
 * docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md, 5.1.
 *
 * Pure apart from `getSessionStorage`, so Node's test runner can check them.
 * public/theme-init.js applies the same "should show" rule before the first
 * paint (it sets data-gate="pending"); keep the two in sync.
 */
import { readValue, writeValue, type DesignMode, type StorageLike } from './preferences.ts'

/** Session storage key: the gate plays at most once per browser session. */
export const GATE_KEY = 'portfolio:gate-seen'

/** Hashes that mean "the top of the page"; any other hash is a direct section link and skips the gate. */
const TOP_HASHES = new Set(['', '#', '#top', '#main'])

export function shouldShowGate({ design, seen, hash }: { design: DesignMode; seen: boolean; hash: string }): boolean {
  return design === 'classic' && !seen && TOP_HASHES.has(hash)
}

/** The dive re-forms the hologram in the hero only when at least half the hero card is on screen. */
export function shouldDock(rect: { top: number; height: number }, viewportHeight: number): boolean {
  if (rect.height <= 0) return false
  const visible = Math.min(rect.top + rect.height, viewportHeight) - Math.max(rect.top, 0)
  return visible / rect.height >= 0.5
}

/** `sessionStorage`, or null where it is unavailable or access throws. */
export function getSessionStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

export function readGateSeen(storage: StorageLike | null): boolean {
  return readValue(storage, GATE_KEY) === '1'
}

export function markGateSeen(storage: StorageLike | null): void {
  writeValue(storage, GATE_KEY, '1')
}
