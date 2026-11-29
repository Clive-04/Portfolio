import type { DesignMode } from './preferences.ts'

export type CpKind = 'button' | 'control' | 'link' | 'card' | 'nav' | 'tab' | 'dive'

/**
 * Props that opt an element into the Cyberpunk "seat and lock" acquire layer
 * (src/styles/cyberpunk-interactions.css). Pixel gets no attributes at all, so
 * its DOM stays exactly as it was. Spread the result onto the element.
 */
export function cpHooks(design: DesignMode, kind: CpKind): Record<string, string> {
  return design === 'classic' ? { 'data-cp-acquire': kind } : {}
}
