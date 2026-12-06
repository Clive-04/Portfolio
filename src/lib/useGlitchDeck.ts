import { useEffect } from 'react'
import { sections } from '../content/sections'
import { fits, markJumping, stackTop } from './sectionStack'

const IDS = sections.map((s) => s.id)
const WHEEL_THRESHOLD = 24
const CUT_MID_MS = 110
const CUT_TOTAL_MS = 260
const COOLDOWN_MS = 520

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

/** Finds the index of the section closest to the current viewport top. */
function currentSectionIndex(): number {
  let best = 0
  let bestDist = Infinity
  IDS.forEach((id, i) => {
    const el = document.getElementById(id)
    if (!el) return
    const dist = Math.abs(el.getBoundingClientRect().top)
    if (dist < bestDist) {
      bestDist = dist
      best = i
    }
  })
  return best
}

/**
 * Cyberpunk glitch-cut section controller (Clive's live review direction, 2026-12-06):
 * On desktop Cyberpunk (`fits()`), wheel/trackpad scroll triggers a 260 ms RGB slice-tear
 * glitch-cut and instant-swaps straight to the next/previous section at the midpoint,
 * so visitors experience a crisp futuristic cut instead of watching a page scroll past.
 * Pixel never mounts this hook; reduced motion, forced colors, open dialogs/drawers,
 * and inner scrollers bypass it cleanly.
 */
export function useGlitchDeck() {
  useEffect(() => {
    let lockedUntil = 0
    let cutTimer = 0
    let endTimer = 0

    const cutTo = (index: number, dir: 'up' | 'down') => {
      const targetId = IDS[index]
      const target = document.getElementById(targetId)
      if (!target) return

      const now = performance.now()
      lockedUntil = now + COOLDOWN_MS
      window.clearTimeout(cutTimer)
      window.clearTimeout(endTimer)

      const root = document.documentElement
      root.dataset.glitchCut = dir
      markJumping(true)

      cutTimer = window.setTimeout(() => {
        const win = target.closest<HTMLElement>('[data-window]') ?? target
        const top = stackTop(targetId) ?? win.getBoundingClientRect().top + window.scrollY
        window.scrollTo({ top, behavior: 'instant' })
      }, CUT_MID_MS)

      endTimer = window.setTimeout(() => {
        delete root.dataset.glitchCut
        markJumping(false)
      }, CUT_TOTAL_MS)
    }

    const onWheel = (event: WheelEvent) => {
      if (document.documentElement.dataset.design !== 'classic') return
      if (!fits({ w: window.innerWidth, h: window.innerHeight })) return
      if (
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        window.matchMedia('(forced-colors: active)').matches
      ) {
        return
      }
      if (document.querySelector('dialog[open], [data-profile-drawer]:not([inert])')) return
      if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return

      const dir = Math.sign(event.deltaY)
      if (dir === 0) return
      if (innerCanScroll(event.target, dir)) return

      const cur = currentSectionIndex()
      const next = cur + dir
      // Let the visitor reach the footer below the last section naturally.
      if (next < 0 || next >= IDS.length) return

      event.preventDefault()

      const now = performance.now()
      if (now < lockedUntil) return
      if (Math.abs(event.deltaY) < WHEEL_THRESHOLD) return

      cutTo(next, dir > 0 ? 'down' : 'up')
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.clearTimeout(cutTimer)
      window.clearTimeout(endTimer)
      delete document.documentElement.dataset.glitchCut
    }
  }, [])
}
