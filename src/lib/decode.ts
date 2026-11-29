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

/** Computed styles the copy needs to look exactly like the label it covers. */
const COPIED = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variation-settings', 'letter-spacing', 'word-spacing',
  'line-height', 'text-transform', 'text-align', 'color', 'padding', 'box-sizing',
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

/** The label's visible words: screen-reader-only text is left out of the copy. */
function visibleText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.visually-hidden').forEach((n) => n.remove())
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * Plays one decode over `el`. Resolves when the real label is visible again,
 * including after an abort. Reduced motion: resolves at once and does nothing.
 */
export async function decode(el: HTMLElement, opts: DecodeOptions): Promise<void> {
  const { signal, duration = DEFAULT_MS } = opts
  if (signal.aborted || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const text = visibleText(el)
  if (!text) return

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
    display: 'flex', alignItems: 'center', justifyContent: cs.textAlign === 'center' ? 'center' : 'flex-start',
    margin: '0', overflow: 'hidden', whiteSpace: 'nowrap', pointerEvents: 'none', zIndex: '1',
  })
  const node = document.createTextNode(decodeFrame(text, 0))
  copy.append(node)

  // Hold the real label invisible underneath (its text is never touched), then hand it back.
  const before = el.style.getPropertyValue('opacity')
  el.style.setProperty('opacity', '0')
  document.body.append(copy)
  try {
    const start = performance.now()
    while (!signal.aborted) {
      const t = (performance.now() - start) / duration
      node.data = decodeFrame(text, t)
      if (t >= 1) break
      await wait(TICK_MS, signal)
    }
  } finally {
    copy.remove()
    if (before) el.style.setProperty('opacity', before)
    else el.style.removeProperty('opacity')
  }
}
