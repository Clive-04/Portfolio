import { useEffect } from 'react'
import { pickAnchor } from './switchPlace.ts'

/**
 * Stacked sections (shard reader v2 spec V13, V14). Each SectionScene is a window
 * (`data-window`) that sticks to the top while the next one rises over it; the one
 * underneath recedes (styles/cyberpunk-stack.css). Scroll stays native: nothing here
 * snaps, captures the wheel or touch, or runs a timer. Reduced motion and forced colors
 * get a plain page, so `html[data-stack]` is only set when motion is allowed.
 */

/** How long (as a share of the viewport height) a pinned window holds before the next rises. */
export const HOLD = 0.14

/**
 * The sticky top and the extra scroll distance (the hold) for one window. A window that
 * fits pins at 0; a taller one gets a negative top, so it scrolls to its end before it
 * pins. A sub-pixel overshoot still counts as a fit.
 */
export function holdFor(sectionHeight: number, viewportHeight: number, hold: number): { top: number; extra: number } {
  const over = Math.floor(sectionHeight - viewportHeight)
  return { top: over > 0 ? -over : 0, extra: hold }
}

/**
 * Whether the one-window layout applies: about 600 px tall or more, and wider than a phone.
 * Below that, fitting would push body text under 16 px or targets under 44 px, so a
 * section may be taller and scrolls before it recedes.
 */
export function fits(viewport: { w: number; h: number }): boolean {
  return viewport.h >= 600 && viewport.w > 640
}

/**
 * The scroll timeline names for a window by its place (0-based) in the page: its own (window 1 has none) and
 * the one of the window that rises over it (none for the last). Any number of windows works.
 */
export function timelineNames(index: number, count: number): { own: string | null; next: string | null } {
  return { own: index > 0 ? `--cp-w${index + 1}` : null, next: index < count - 1 ? `--cp-w${index + 2}` : null }
}

const PLAIN = ['(prefers-reduced-motion: reduce)', '(forced-colors: active)']

/** The height of the pinned top bar that windows stick below (0 when the node line is on the right edge). */
function inset() {
  const root = document.documentElement
  const value = getComputedStyle(root).getPropertyValue('--stack-inset').trim()
  // The bar's height is set in rem (--cp-strip-height).
  return (parseFloat(value) || 0) * (value.endsWith('rem') ? parseFloat(getComputedStyle(root).fontSize) : 1)
}

/** The page's windows, in order. */
const windows = () => [...document.querySelectorAll<HTMLElement>('main > [data-window]')]

/**
 * Each window's top in the page as if nothing were stuck: a stuck box reports where it
 * sticks, so the tops are summed from main's own top.
 */
function flowTops(list: HTMLElement[]) {
  const main = list[0]?.parentElement
  if (!main) return []
  let y = main.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(main).paddingTop)
  return list.map((w) => {
    const top = y
    y += w.offsetHeight + (parseFloat(getComputedStyle(w).marginBottom) || 0)
    return top
  })
}

/**
 * Where to scroll so the element with this id is on top, or null when the stack is off or
 * the id is not in a window. Sticky boxes break native anchors, so jumps use this.
 */
export function stackTop(id: string): number | null {
  if (!document.documentElement.dataset.stack) return null
  const el = document.getElementById(id)
  const list = windows()
  const at = el ? list.findIndex((w) => w.contains(el)) : -1
  if (!el || at < 0) return null
  const win = list[at]
  // A section a little way into its window (a section nested in its window) keeps that offset.
  const inside = el === win || el.offsetParent !== win ? 0 : el.offsetTop
  const room = window.innerHeight - inset()
  return Math.max(0, flowTops(list)[at] - inset() + Math.min(inside, Math.max(0, win.offsetHeight - room)))
}

/** True while a jump focuses its target, so the focus check does not cut the scroll short. */
let jumping = false

/** True from a jump until its scroll ends, so the section glitch waits for the destination (separate from `jumping`, which is about focus). */
let scrolling = false
let stopScrolling: (() => void) | null = null

export const isJumping = () => scrolling

/** Marks a programmatic jump. It clears on `scrollend`, or after 1 s where that event is missing or never comes (no movement). */
export function markJumping(on: boolean) {
  stopScrolling?.()
  stopScrolling = null
  scrolling = on
  if (!on) return
  const off = () => markJumping(false)
  const timer = setTimeout(off, 1000)
  window.addEventListener('scrollend', off, { once: true })
  stopScrolling = () => {
    clearTimeout(timer)
    window.removeEventListener('scrollend', off)
  }
}

/**
 * Brings the element with this id to the top of the stack (sticky boxes break native anchors, so every jump
 * comes through here: links, a deep link, Back and a hand-edited hash). Returns false when the stack is off or
 * the id is not in a window. A focused target lets Tab continue from there.
 */
export function jumpTo(id: string, { focus = true, instant = false } = {}): boolean {
  const top = stackTop(id)
  if (top === null) return false
  markJumping(true)
  window.scrollTo(instant ? { top, behavior: 'instant' } : { top })
  if (focus) {
    const target = document.getElementById(id)!
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    jumping = true
    target.focus({ preventScroll: true })
    jumping = false
  }
  return true
}

/** The id a hash names ('' for none or a malformed one). */
function hashId(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return ''
  }
}

/** Runs the stack on the Cyberpunk page: modes, sticky tops and holds, jumps, and focus. */
export function useSectionStack() {
  useEffect(() => {
    const root = document.documentElement
    const media = PLAIN.map((q) => window.matchMedia(q))
    const native = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()') && CSS.supports('timeline-scope: --a')
    let frame = 0

    function measure() {
      const list = windows()
      const vh = window.innerHeight
      const room = vh - inset()
      const names: string[] = []
      list.forEach((w, i) => {
        const { top, extra } = holdFor(w.offsetHeight, room, i < list.length - 1 ? Math.round(vh * HOLD) : 0)
        w.style.setProperty('--stack-top', `${top}px`)
        w.style.setProperty('--stack-hold', `${extra}px`)
        // Scroll timelines (tier 1, cyberpunk-stack.css): each window names its own and the next one's.
        const { own, next } = timelineNames(i, list.length)
        for (const [key, name] of [['own', own], ['next', next]] as const) {
          if (name) w.style.setProperty(`--stack-${key}`, name)
          else w.style.removeProperty(`--stack-${key}`)
          w.toggleAttribute(`data-stack-${key}`, !!name)
        }
        if (own) names.push(own)
      })
      // The names are shared by siblings, so they are declared on their parent (an empty value declares none).
      list[0]?.parentElement?.style.setProperty('timeline-scope', names.join(', '))
    }

    function mode() {
      const on = !media.some((m) => m.matches)
      if (on) root.dataset.stack = fits({ w: window.innerWidth, h: window.innerHeight }) ? 'fit' : 'tall'
      else delete root.dataset.stack
      // The viewport height as a plain number, for sizes CSS cannot divide by a length (the wallet's fan).
      root.style.setProperty('--stack-vh', String(window.innerHeight))
      if (!native) root.toggleAttribute('data-stack-js', on)
      measure()
      paint()
    }

    // Fallback tier (no scroll-driven animations): the same recede from a passive scroll frame.
    function paint() {
      frame = 0
      if (native) return
      const list = windows()
      const on = !!root.dataset.stack
      const tops = on ? flowTops(list) : []
      const vh = window.innerHeight - inset()
      const y = window.scrollY + inset()
      list.forEach((w, i) => {
        const clamp = (v: number) => Math.min(1, Math.max(0, v)).toFixed(3)
        // Fully covered (p = 1): hidden, as in the native tier, so it costs no paint.
        const p = on && i < list.length - 1 ? clamp(1 - (tops[i + 1] - y) / vh) : '0'
        w.style.setProperty('--stack-p', p)
        // Only a receding window carries a transform and filter layer.
        w.toggleAttribute('data-stack-active', Number(p) > 0)
        w.toggleAttribute('data-stack-covered', p === '1.000')
        w.style.setProperty('--stack-q', on && i > 0 ? clamp(1 - (tops[i] - y) / vh) : '0')
      })
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }

    // Jumps: an in-page link to a section scrolls to its window's place in the stack.
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
      if (!(link instanceof HTMLAnchorElement)) return
      const id = hashId(link.hash)
      if (!id || !jumpTo(id)) return
      event.preventDefault()
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`)
    }

    // Back, Forward and a hand-edited hash: the browser's own anchor scroll misses a sticky window.
    function onHistory() {
      const id = hashId(location.hash)
      if (id) jumpTo(id)
    }

    // Focus never sits in a covered or receded window: a sticky box counts as already in view, so the
    // browser may not scroll to it. Put its window on top (and, when tall, the element in view).
    function onFocusIn(event: FocusEvent) {
      const target = event.target
      if (jumping || scrolling || !root.dataset.stack || !(target instanceof HTMLElement)) return
      const list = windows()
      const at = list.findIndex((w) => w.contains(target))
      if (at < 0 || list[at] === target || target.closest('dialog')) return
      const fix = () => {
        const vh = window.innerHeight
        const bar = inset()
        const r = target.getBoundingClientRect()
        const next = list[at + 1]?.getBoundingClientRect().top ?? Infinity
        const pinned = list[at].getBoundingClientRect().top >= bar - 1 || list[at].offsetHeight > vh - bar
        if (r.top >= bar && r.bottom <= Math.min(vh, next + 1) && pinned && next >= vh - 1) return
        const top = flowTops(list)[at] - bar
        window.scrollTo({ top, behavior: 'instant' })
        const r2 = target.getBoundingClientRect()
        if (r2.bottom > vh - 24 || r2.top < bar) {
          const end = top + list[at].offsetHeight - (vh - bar)
          window.scrollTo({ top: Math.max(top, Math.min(end, top + r2.top - vh * 0.3)), behavior: 'instant' })
        }
      }
      // After the browser's own focus scroll, which can land a frame later.
      requestAnimationFrame(() => {
        fix()
        requestAnimationFrame(fix)
      })
    }

    const observer = new ResizeObserver(() => {
      measure()
      onScroll()
    })
    windows().forEach((w) => observer.observe(w))
    // A page mounted part way down (a design switch keeps the visitor's place) stays on the same section.
    const ids = windows().flatMap((w) => [
      ...(w.matches('section[id]') ? [w.id] : []),
      ...[...w.querySelectorAll('section[id]')].map((el) => el.id),
    ])
    const anchor = window.scrollY > 0 ? pickAnchor(ids.map((id) => ({ id, top: document.getElementById(id)!.getBoundingClientRect().top })), window.innerHeight / 4) : null
    mode()
    const top = anchor && stackTop(anchor.id)
    if (typeof top === 'number') window.scrollTo({ top, behavior: 'instant' })
    window.addEventListener('resize', mode)
    window.addEventListener('scroll', onScroll, { passive: true })
    for (const m of media) m.addEventListener('change', mode)
    document.addEventListener('click', onClick)
    window.addEventListener('hashchange', onHistory)
    window.addEventListener('popstate', onHistory)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', mode)
      window.removeEventListener('scroll', onScroll)
      for (const m of media) m.removeEventListener('change', mode)
      document.removeEventListener('click', onClick)
      window.removeEventListener('hashchange', onHistory)
      window.removeEventListener('popstate', onHistory)
      document.removeEventListener('focusin', onFocusIn)
      delete root.dataset.stack
      root.removeAttribute('data-stack-js')
      root.style.removeProperty('--stack-vh')
      windows().forEach((w) => {
        ;['--stack-top', '--stack-hold', '--stack-own', '--stack-next', '--stack-p', '--stack-q'].forEach((p) => w.style.removeProperty(p))
        w.removeAttribute('data-stack-covered')
        w.removeAttribute('data-stack-active')
        w.removeAttribute('data-stack-own')
        w.removeAttribute('data-stack-next')
      })
      document.querySelector('main')?.style.removeProperty('timeline-scope')
    }
  }, [])
}
