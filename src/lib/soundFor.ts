import { cyberCues, type CyberSoundName } from './cyberCues.ts'
import { cues, type SoundName } from './sound.ts'

/** What the sound rules need to know about a clicked link or button. */
export interface ClickTarget {
  tag: 'a' | 'button'
  href?: string | null
  download?: boolean
  /** Opens in a new tab (`target="_blank"`). */
  newTab?: boolean
  /** Optional `data-sound` override: a cue name, or "none". */
  dataSound?: string | null
  /** `aria-expanded` before the click, for menu buttons. */
  expanded?: string | null
}

const names = Object.keys({ ...cues, ...cyberCues }) as (SoundName | CyberSoundName)[]

/**
 * The cue for a click, or null for none. Controls that play their own sound
 * (display controls, the sound prompt) and dialogs (handled by their
 * open/close events) match no rule here, so nothing plays twice.
 *
 * - `data-sound="…"` wins (e.g. Previous/Next → page, the pause button → confirm).
 * - Links: download → download; `#section` → navigate; opens another browser
 *   tab (Verify, Credly, LinkedIn, GitHub, Live, Code) → external; email → confirm.
 * - Buttons with `aria-expanded` (the phone menu): open when expanding, back when collapsing.
 */
export function soundFor(target: ClickTarget): SoundName | CyberSoundName | null {
  if (target.dataSound) {
    return names.find((name) => name === target.dataSound) ?? null
  }
  if (target.tag === 'a') {
    const href = target.href ?? ''
    if (target.download) return 'download'
    if (href.startsWith('#')) return 'navigate'
    if (target.newTab) return 'external'
    if (href.startsWith('mailto:') || /^https?:\/\//.test(href)) return 'confirm'
    return null
  }
  if (target.expanded === 'true') return 'back'
  if (target.expanded === 'false') return 'open'
  return null
}
