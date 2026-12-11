/**
 * Display preferences.
 *
 * Design mode (`data-design` on <html>): `pixel` is the main 8-bit design
 * and the default; `classic` is the Cyberpunk design, chosen from a button.
 * The stored value stays `classic` (it was the original look's name) so
 * saved choices and public/theme-init.js keep working; only the visible
 * name changed, through DESIGN_LABELS.
 *
 * Sound and the one-time sound prompt are stored here too. Everything goes
 * through try/catch: storage can be missing or throw (private windows,
 * blocked site data), and the site must still work with the defaults.
 *
 * This module has no imports so Node's test runner can load it directly.
 * `public/theme-init.js` applies the same keys before the first paint; keep
 * the two in sync (a test checks this).
 */

export type DesignMode = 'classic' | 'pixel'

export const STORAGE_KEYS = {
  design: 'portfolio:design',
  sound: 'portfolio:sound',
  soundPromptDismissed: 'portfolio:sound-prompt-dismissed',
} as const

/** Pixel is the main design (2026-11-25); Cyberpunk stays available from a button. */
export const DEFAULT_DESIGN: DesignMode = 'pixel'

/**
 * What visitors see for each design. `classic` is shown as "Cyberpunk"
 * (2026-11-27); never rename the stored value itself.
 */
export const DESIGN_LABELS: Record<DesignMode, string> = { classic: 'Cyberpunk', pixel: 'Pixel' }

export interface Preferences {
  design: DesignMode
  /** Off by default; sound never plays until the visitor turns it on. */
  sound: boolean
  soundPromptDismissed: boolean
}

/** The subset of the Web Storage API this module uses (easy to fake in tests). */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/** `localStorage`, or null where it is unavailable or access throws. */
export function getStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readValue(storage: StorageLike | null, key: string): string | null {
  if (!storage) return null
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

/** Returns false when the value could not be saved; the choice then lasts for this page view only. */
export function writeValue(storage: StorageLike | null, key: string, value: string): boolean {
  if (!storage) return false
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function parseDesign(value: string | null): DesignMode | null {
  return value === 'classic' || value === 'pixel' ? value : null
}

/** Reads saved choices; anything missing or invalid falls back to the defaults. */
export function loadPreferences(storage: StorageLike | null): Preferences {
  return {
    design: parseDesign(readValue(storage, STORAGE_KEYS.design)) ?? DEFAULT_DESIGN,
    sound: readValue(storage, STORAGE_KEYS.sound) === 'on',
    soundPromptDismissed: readValue(storage, STORAGE_KEYS.soundPromptDismissed) === 'true',
  }
}

/** Mirrors the design onto <html>, where the CSS reads it. */
export function applyToDocument(root: HTMLElement, prefs: Pick<Preferences, 'design'>) {
  root.dataset.design = prefs.design
  // Same favicon choice as public/theme-init.js, kept in step on a live design switch.
  root.ownerDocument
    ?.querySelector('link[rel="icon"]')
    ?.setAttribute('href', prefs.design === 'classic' ? '/favicon-cyber.svg' : '/favicon-pixel.svg')
}
