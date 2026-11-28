/**
 * Text reconstruction for the Cyberpunk identity card (spec §8.4): each line
 * is acquired in three horizontal scan bands that arrive offset, flicker
 * through noise glyphs, and snap into alignment. The drama happens in
 * short-lived `aria-hidden` copies laid over the line; the real element's text
 * is never changed (only its opacity is held), so assistive technology always
 * reads the real words once.
 */
import { scrambleText } from '../Gate/choreography.ts'

export interface ReconstructOptions {
  signal: AbortSignal
  /** Wait before the first line starts (ms). */
  delay?: number
  /** Gap between line starts (ms). */
  stagger?: number
  /** Whether a line flickers through noise glyphs (buttons, for example, only use the bands). Default: all lines. */
  scramble?: (el: HTMLElement) => boolean
  /** Where the copies go: the gate passes its dialog (the top layer); the page uses <body>. */
  host?: HTMLElement
  /** Called the moment a line's copies are on screen (the gate hides its own copy of that line then). */
  onStart?: (el: HTMLElement, index: number) => void
}

/** Sideways offsets the three bands arrive with, in px. */
const BAND_OFFSETS = [-10, 7, -4]
const BAND_GAP_MS = 45
const SCRAMBLE_MS = 200
const SNAP_MS = 70
const SCRAMBLE_TICK_MS = 40

/** Computed styles a copy needs to look exactly like the line it covers. */
const COPIED = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variation-settings', 'letter-spacing', 'word-spacing',
  'line-height', 'text-transform', 'text-align', 'white-space', 'color', 'display', 'align-items', 'justify-content',
  'gap', 'padding', 'border', 'background-color', 'box-sizing',
]

/**
 * Which run currently holds each line hidden. A newer run (for example React's
 * development double effect) takes ownership, so an older run that finishes
 * late never un-hides a line the newer run is still holding.
 */
const owner = new WeakMap<HTMLElement, symbol>()

function release(el: HTMLElement, run: symbol) {
  if (owner.get(el) !== run) return
  owner.delete(el)
  el.style.removeProperty('opacity')
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (window.clearTimeout(timer), resolve()), { once: true })
  })
}

/** A visual copy of `el`: no ids, no screen-reader-only text, no ARIA, styled like the original. */
function copyOf(el: HTMLElement): HTMLElement {
  const copy = el.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.visually-hidden').forEach((n) => n.remove())
  // Text split into one box per letter (the hero name) becomes plain text in the copy: scrambled glyphs
  // have different widths, and reflowing letter boxes would count as layout shift.
  if (copy.querySelector('span span')) {
    const flat = copy.textContent ?? ''
    copy.replaceChildren(flat)
  }
  for (const node of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) {
    node.removeAttribute('id')
    for (const attr of [...node.attributes]) if (attr.name.startsWith('aria-')) node.removeAttribute(attr.name)
  }
  const cs = getComputedStyle(el)
  for (const prop of COPIED) copy.style.setProperty(prop, cs.getPropertyValue(prop))
  Object.assign(copy.style, { position: 'absolute', inset: '0', margin: '0', opacity: '1', transform: 'none', animation: 'none' })
  return copy
}

function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const out: Text[] = []
  while (walker.nextNode()) out.push(walker.currentNode as Text)
  return out
}

/** Plays one line's reconstruction; resolves when the real line is visible again. */
async function one(el: HTMLElement, index: number, scramble: boolean, host: HTMLElement, signal: AbortSignal, run: symbol, onStart?: (el: HTMLElement, index: number) => void) {
  const rect = el.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.dataset.reconstruct = ''
  layer.setAttribute('aria-hidden', 'true')
  // Copies of buttons and links must never take focus or clicks.
  layer.inert = true
  Object.assign(layer.style, {
    position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    pointerEvents: 'none', zIndex: '1',
  })
  const bands = BAND_OFFSETS.map((offset, b) => {
    const band = document.createElement('div')
    const top = (b * 100) / BAND_OFFSETS.length
    const bottom = 100 - ((b + 1) * 100) / BAND_OFFSETS.length
    Object.assign(band.style, {
      position: 'absolute', inset: '0', clipPath: `inset(${top}% 0 ${bottom}% 0)`,
      // The first band shows at once, so a line is never blank between its hand-over and its reconstruction.
      transform: `translateX(${offset}px)`, opacity: b === 0 ? '1' : '0',
    })
    const copy = copyOf(el)
    band.append(copy)
    layer.append(band)
    return { band, nodes: textNodes(copy).map((node) => ({ node, text: node.data })) }
  })
  host.append(layer)
  onStart?.(el, index)
  try {
    // Bands arrive top to bottom.
    bands.forEach(({ band }, b) => band.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: b * BAND_GAP_MS, fill: 'forwards' }))
    // Noise glyphs lock in from the left.
    const start = performance.now()
    if (scramble) {
      while (!signal.aborted) {
        const progress = (performance.now() - start) / SCRAMBLE_MS
        bands.forEach(({ nodes }, b) => nodes.forEach(({ node, text }) => (node.data = scrambleText(text, index * 7 + b, progress))))
        if (progress >= 1) break
        await wait(SCRAMBLE_TICK_MS, signal)
      }
    } else {
      await wait(SCRAMBLE_MS, signal)
    }
    if (signal.aborted) return
    // Snap into alignment in two hard steps, then hand back to the real line.
    bands.forEach(({ band }) => band.animate([{ transform: 'translateX(0)' }], { duration: SNAP_MS, easing: 'steps(2, end)', fill: 'forwards' }))
    await wait(SNAP_MS, signal)
  } finally {
    release(el, run)
    layer.remove()
  }
}

/**
 * Reconstructs `lines` one after another. Each line is hidden from the first
 * call (so it never shows before its turn) and is always visible again when
 * this resolves, including after an abort. Reduced motion: does nothing.
 */
export async function reconstruct(lines: HTMLElement[], opts: ReconstructOptions): Promise<void> {
  const { signal, delay = 0, stagger = 70, scramble = () => true, host = document.body, onStart } = opts
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || signal.aborted) return
  const run = Symbol('reconstruct')
  for (const el of lines) {
    owner.set(el, run)
    el.style.opacity = '0'
  }
  const restore = () => lines.forEach((el) => release(el, run))
  signal.addEventListener('abort', restore, { once: true })
  try {
    await Promise.all(
      lines.map(async (el, i) => {
        await wait(delay + i * stagger, signal)
        if (!signal.aborted) await one(el, i, scramble(el), host, signal, run, onStart)
      }),
    )
  } finally {
    restore()
    signal.removeEventListener('abort', restore)
  }
}
