import { sections } from '../content/sections.ts'

/**
 * Keeps the visitor's place across a design switch. Each design is its own
 * page, so a switch unmounts one page and mounts the other: the two pages
 * have different heights, so the same scroll offset would land in another
 * section, and the focused "Switch to …" button would be gone.
 *
 * `holdPlace` runs in the click, before the switch: it notes which section
 * sits at the top of the screen (and how far from the top), and whether the
 * design button had focus (the gate's "Switch to Pixel" always asks for focus:
 * its own button goes with the gate). `restorePlace` runs in a layout effect
 * once the new page is in the DOM (before paint): it scrolls that section back to the same
 * offset and moves focus to the new page's design button.
 */

interface Top {
  id: string
  top: number
}

/** The section being read: the last one whose top is at or above `line` (px from the viewport top). */
export function pickAnchor(tops: readonly Top[], line: number): Top | null {
  let anchor: Top | null = null
  for (const entry of tops) if (entry.top <= line) anchor = entry
  return anchor
}

/** The page top (Pixel's #top), then every section, in page order. */
const PLACE_IDS = ['top', ...sections.map((section) => section.id)]

let held: { anchor: Top | null; refocus: boolean } | null = null

export function holdPlace(button: HTMLElement | null, refocus = document.activeElement === button) {
  const tops = PLACE_IDS.flatMap((id) => {
    const element = document.getElementById(id)
    return element ? [{ id, top: element.getBoundingClientRect().top }] : []
  })
  // A quarter of the way down: the section the visitor is reading, not one whose last line is still showing.
  held = { anchor: pickAnchor(tops, window.innerHeight / 4), refocus }
}

export function restorePlace(button: HTMLElement | null) {
  const place = held
  held = null
  if (!place) return
  const element = place.anchor && document.getElementById(place.anchor.id)
  if (place.anchor && element) {
    const shift = element.getBoundingClientRect().top - place.anchor.top
    if (Math.abs(shift) >= 1) window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' })
  }
  if (!place.refocus) return
  button?.focus({ preventScroll: true })
  // The new button can be hidden (inside the closed phone menu): keep focus on the page, not lost on <body>.
  if (document.activeElement !== button) document.getElementById('main')?.focus({ preventScroll: true })
}
