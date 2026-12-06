import { useEffect } from 'react'
import { sections } from '../content/sections'
import { fits, markJumping, stackTop } from './sectionStack'

const IDS: readonly string[] = ['top', ...sections.map((s) => s.id)]
const WHEEL_THRESHOLD = 20
const CUT_MID_MS = 110
const CUT_TOTAL_MS = 420
const LINK_MID_MS = 230
const LINK_TOTAL_MS = 580
const COOLDOWN_MS = 600
export const GLITCH_CUT_EVENT = 'cp:glitch-cut'

/**
 * Requests a v6 glitch-cut jump to any section id in the Cyberpunk deck.
 * Returns true if the active glitch deck handled it, false when the caller should fall back to a plain jump.
 */
export function requestGlitchCut(targetId: string, focusTarget = true): boolean {
  if (!deckEnabled() || modalOpen() || !IDS.includes(targetId)) return false
  const detail = { targetId, focusTarget, handled: false }
  window.dispatchEvent(new CustomEvent(GLITCH_CUT_EVENT, { detail }))
  return detail.handled
}

/** True when `target` is inside an element that can still scroll vertically in `dir` (+1 down, -1 up). */
function innerCanScroll(target: EventTarget | null, dir: number): boolean {
  let el = target instanceof HTMLElement ? target : null
  while (el && el !== document.body && el !== document.documentElement) {
    const style = getComputedStyle(el)
    const oy = style.overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
      if (dir > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 2) return true
      if (dir < 0 && el.scrollTop > 2) return true
    }
    el = el.parentElement
  }
  return false
}

/** Flow top for a section id — uses stackTop() so sticky windows never collapse to 0. */
function topFor(id: string): number {
  const s = stackTop(id)
  if (s !== null) return s
  const el = document.getElementById(id)
  return el ? el.getBoundingClientRect().top + window.scrollY : 0
}

/**
 * Finds the active section index from window.scrollY compared against each section's un-stuck
 * flow top. Using getBoundingClientRect() fails on position:sticky windows because passed
 * windows all stick at top: 0 and tie with the current section.
 */
function currentSectionIndex(): number {
  const y = window.scrollY
  const threshold = y + window.innerHeight * 0.35
  let active = 0
  for (let i = 0; i < IDS.length; i++) {
    if (topFor(IDS[i]) <= threshold) active = i
    else break
  }
  return active
}

function deckEnabled(): boolean {
  if (document.documentElement.dataset.design !== 'classic') return false
  if (document.documentElement.dataset.neuralDive) return false
  if (!fits({ w: window.innerWidth, h: window.innerHeight })) return false
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(forced-colors: active)').matches
  ) {
    return false
  }
  return true
}

function modalOpen(): boolean {
  return Boolean(document.querySelector('dialog[open], [data-profile-drawer]:not([inert])'))
}

/**
 * Cyberpunk v6 glitch-cut section engine:
 * Intercepts desktop wheel/trackpad, PageUp/PageDown, and in-page section links so visitors
 * experience the v6 glitch-out -> 3-band RGB slice tear -> instant swap -> glitch-in cut
 * instead of watching a scrolling page.
 */
export function useGlitchDeck() {
  useEffect(() => {
    let lockedUntil = 0
    let cutTimer = 0
    let endTimer = 0
    let activeFrom: HTMLElement | null = null
    let activeTo: HTMLElement | null = null

    const clearPhases = () => {
      activeFrom?.removeAttribute('data-glitch-phase')
      activeTo?.removeAttribute('data-glitch-phase')
      activeFrom?.removeAttribute('data-link-phase')
      activeTo?.removeAttribute('data-link-phase')
      activeFrom = null
      activeTo = null
      delete document.documentElement.dataset.glitchCut
      delete document.documentElement.dataset.linkCut
    }

    const cutTo = (fromIdx: number, toIdx: number, focusTarget = false) => {
      if (toIdx < 0 || toIdx >= IDS.length || toIdx === fromIdx) return
      const targetId = IDS[toIdx]
      const target = document.getElementById(targetId)
      if (!target) return

      const now = performance.now()
      lockedUntil = now + COOLDOWN_MS
      window.clearTimeout(cutTimer)
      window.clearTimeout(endTimer)
      clearPhases()

      const dir: 'down' | 'up' = toIdx > fromIdx ? 'down' : 'up'
      const isHeroBoundary = (fromIdx === 0 && toIdx === 1) || (fromIdx === 1 && toIdx === 0)
      const fromScene = document.querySelector<HTMLElement>(`[data-scene="${IDS[fromIdx]}"]`)
      const toScene = document.querySelector<HTMLElement>(`[data-scene="${targetId}"]`)

      activeFrom = fromScene
      activeTo = toScene

      const root = document.documentElement
      if (isHeroBoundary) {
        root.dataset.linkCut = dir
        if (fromScene) fromScene.dataset.linkPhase = 'out'
      } else {
        root.dataset.glitchCut = dir
        if (fromScene) fromScene.dataset.glitchPhase = 'out'
      }
      markJumping(true)

      const midMs = isHeroBoundary ? LINK_MID_MS : CUT_MID_MS
      const totalMs = isHeroBoundary ? LINK_TOTAL_MS : CUT_TOTAL_MS

      cutTimer = window.setTimeout(() => {
        const top = topFor(targetId)
        window.scrollTo({ top, behavior: 'instant' })
        if (isHeroBoundary) {
          fromScene?.removeAttribute('data-link-phase')
          if (toScene) toScene.dataset.linkPhase = 'in'
        } else {
          fromScene?.removeAttribute('data-glitch-phase')
          if (toScene) toScene.dataset.glitchPhase = 'in'
        }
        if (focusTarget) {
          if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
          target.focus({ preventScroll: true })
        }
      }, midMs)

      endTimer = window.setTimeout(() => {
        clearPhases()
        markJumping(false)
      }, totalMs)
    }

    const onWheel = (event: WheelEvent) => {
      if (!deckEnabled() || modalOpen()) return
      if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return

      const dir = Math.sign(event.deltaY)
      if (dir === 0) return
      if (innerCanScroll(event.target, dir)) return

      const cur = currentSectionIndex()
      const next = cur + dir
      // Allow natural scroll past the last section into the footer, or at the very top.
      if (next < 0 || next >= IDS.length) return

      event.preventDefault()

      const now = performance.now()
      if (now < lockedUntil) return
      if (Math.abs(event.deltaY) < WHEEL_THRESHOLD) return

      cutTo(cur, next, false)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!deckEnabled() || modalOpen()) return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const active = document.activeElement
      if (active && active.closest('input, textarea, select, [contenteditable="true"], [role="tablist"], [role="menu"]')) return
      let dir = 0
      if (event.key === 'PageDown') dir = 1
      else if (event.key === 'PageUp') dir = -1
      else if (event.key === 'ArrowDown' && (!active || active === document.body || active.id === 'main' || IDS.includes(active.id))) dir = 1
      else if (event.key === 'ArrowUp' && (!active || active === document.body || active.id === 'main' || IDS.includes(active.id))) dir = -1
      if (dir === 0) return

      const cur = currentSectionIndex()
      const next = cur + dir
      if (next < 0 || next >= IDS.length) return
      event.preventDefault()
      if (performance.now() < lockedUntil) return
      cutTo(cur, next, false)
    }

    // Intercept NodeLine / section anchor clicks so jumping by nav also plays the v6 glitch-cut.
    const onClick = (event: MouseEvent) => {
      if (!deckEnabled() || modalOpen()) return
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
      if (!(link instanceof HTMLAnchorElement)) return
      const id = link.hash.slice(1)
      const toIdx = IDS.indexOf(id)
      if (toIdx < 0) return
      const cur = currentSectionIndex()
      if (toIdx === cur) return
      event.preventDefault()
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`)
      cutTo(cur, toIdx, true)
    }

    const onCutEvent = (event: Event) => {
      const custom = event as CustomEvent<{ targetId: string; focusTarget: boolean; handled: boolean }>
      if (!deckEnabled() || modalOpen()) return
      const toIdx = IDS.indexOf(custom.detail?.targetId)
      if (toIdx < 0) return
      const cur = currentSectionIndex()
      if (toIdx === cur) return
      custom.detail.handled = true
      cutTo(cur, toIdx, custom.detail.focusTarget)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(GLITCH_CUT_EVENT, onCutEvent)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(GLITCH_CUT_EVENT, onCutEvent)
      document.removeEventListener('click', onClick, true)
      window.clearTimeout(cutTimer)
      window.clearTimeout(endTimer)
      clearPhases()
      markJumping(false)
    }
  }, [])
}
