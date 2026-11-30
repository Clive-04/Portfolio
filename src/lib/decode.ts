/**
 * The decode scramble for the Cyberpunk hero buttons (interactions spec I5,
 * §5.5): on press, a label "decodes" through noise glyphs for under 300 ms.
 * The drama happens in a short-lived `aria-hidden` copy laid over the label at
 * the label's own width; the real label is only held invisible underneath and
 * its text never changes, so assistive technology always reads the real words.
 *
 * Built and unit-tested in Phase 4a; the themed hero buttons that call it are
 * built with the Shard Reader hero.
 */
import { scrambleText } from '../components/Gate/choreography.ts'

export interface DecodeOptions {
  signal: AbortSignal
  /** Length of the scramble in ms. Default: the `--cp-decode-duration` token's value, 240. */
  duration?: number
}

/** The token's value (cyberpunk-tokens.css); kept under the 300 ms ceiling of I5. */
const DEFAULT_MS = 240
const TICK_MS = 40
/** A fixed seed: every decode of the same label flickers through the same glyphs. */
const SEED = 11

/**
 * The decode running on each label, and the label's own inline opacity from
 * before any decode. A new decode on the same label stops the running one and
 * restores only this original, so overlapping presses never leave it hidden.
 */
const running = new WeakMap<HTMLElement, { controller: AbortController; done: Promise<void>; opacity: string }>()

/** Computed styles the copy needs to look exactly like the label it covers. */
const COPIED = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variation-settings', 'letter-spacing', 'word-spacing',
  'text-transform', 'color',
]

/**
 * The text the copy shows at time `t` (0 → 1): characters lock in from the
 * left and the rest are noise glyphs. It always has the label's length, and
 * at `t >= 1` it is exactly the label.
 */
export function decodeFrame(text: string, t: number): string {
  return scrambleText(text, SEED, t)
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (window.clearTimeout(timer), resolve()), { once: true })
  })
}

/**
 * The label's visible characters (screen-reader-only text left out), with whitespace collapsed
 * to single spaces, and each character's box relative to the label's: the copy draws every
 * glyph in its character's own box, so it keeps the label's layout, line breaks included.
 */
function glyphs(el: HTMLElement): { text: string; boxes: Array<{ x: number; y: number; w: number; h: number } | null> } {
  const origin = el.getBoundingClientRect()
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('.visually-hidden') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  const range = document.createRange()
  let text = ''
  const boxes: Array<{ x: number; y: number; w: number; h: number } | null> = []
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let i = 0; i < node.data.length; i++) {
      if (/\s/.test(node.data[i])) {
        if (text && !text.endsWith(' ')) {
          text += ' '
          boxes.push(null)
        }
        continue
      }
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const r = range.getBoundingClientRect()
      text += node.data[i]
      boxes.push({ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height })
    }
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1)
    boxes.pop()
  }
  return { text, boxes }
}

/**
 * Plays one decode over `el`. Resolves when the real label is visible again,
 * including after an abort. Reduced motion: resolves at once and does nothing.
 */
export async function decode(el: HTMLElement, opts: DecodeOptions): Promise<void> {
  const { signal, duration = DEFAULT_MS } = opts
  if (signal.aborted || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const { text, boxes } = glyphs(el)
  if (!text) return

  // One decode per label: stop the running one, keep the label's original opacity, then take over.
  // A loop, because a third press can arrive while this one waits.
  let original: string | undefined
  for (let previous = running.get(el); previous; previous = running.get(el)) {
    original ??= previous.opacity
    previous.controller.abort()
    await previous.done
  }
  if (signal.aborted) return
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal.addEventListener('abort', stop, { once: true })
  const own = controller.signal
  let finish!: () => void
  const done = new Promise<void>((resolve) => (finish = resolve))
  const opacity = original ?? el.style.getPropertyValue('opacity')
  running.set(el, { controller, done, opacity })

  const rect = el.getBoundingClientRect()
  const cs = getComputedStyle(el)
  const copy = document.createElement('span')
  copy.dataset.decode = ''
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  for (const prop of COPIED) copy.style.setProperty(prop, cs.getPropertyValue(prop))
  // Same box as the label, and nothing can spill out of it, so the scramble never jitters the layout.
  Object.assign(copy.style, {
    position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    boxSizing: 'border-box', margin: '0', padding: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '1',
  })
  // One cell per character, at that character's box. The line height equals the box, so each glyph
  // sits exactly where the label draws it; a noise glyph wider than its cell is squeezed to fit.
  const cells: Array<{ glyph: HTMLSpanElement; index: number; width: number }> = []
  boxes.forEach((box, index) => {
    if (!box) return
    const cell = document.createElement('span')
    Object.assign(cell.style, {
      position: 'absolute', left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px`,
      display: 'flex', justifyContent: 'center', lineHeight: `${box.h}px`, whiteSpace: 'pre',
    })
    const glyph = document.createElement('span')
    glyph.style.display = 'inline-block'
    cell.append(glyph)
    copy.append(cell)
    cells.push({ glyph, index, width: box.w })
  })
  const show = (frame: string) => {
    for (const c of cells) {
      c.glyph.textContent = frame[c.index]
      c.glyph.style.removeProperty('transform')
    }
    const widths = cells.map((c) => c.glyph.getBoundingClientRect().width)
    cells.forEach((c, k) => {
      if (widths[k] > c.width) c.glyph.style.setProperty('transform', `scaleX(${c.width / widths[k]})`)
    })
    // The plate seats on press: the copy follows the label.
    const now = el.getBoundingClientRect()
    Object.assign(copy.style, { left: `${now.left}px`, top: `${now.top}px` })
  }

  // Hold the real label invisible underneath (its text is never touched), then hand it back.
  el.style.setProperty('opacity', '0')
  document.body.append(copy)
  try {
    const start = performance.now()
    while (!own.aborted) {
      const t = (performance.now() - start) / duration
      show(decodeFrame(text, t))
      if (t >= 1) break
      await wait(TICK_MS, own)
    }
  } finally {
    copy.remove()
    if (opacity) el.style.setProperty('opacity', opacity)
    else el.style.removeProperty('opacity')
    signal.removeEventListener('abort', stop)
    if (running.get(el)?.controller === controller) running.delete(el)
    finish()
  }
}
