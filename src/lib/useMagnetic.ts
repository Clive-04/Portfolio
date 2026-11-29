import { useEffect, type RefObject } from 'react'
import { magnetOffset } from './magnet.ts'

const PLATE = ':scope > [data-cp-layer="plate"]'
/** Every one must match for the pull to run; each is watched for changes. */
const QUERIES = ['(pointer: fine)', '(hover: hover)', '(prefers-reduced-motion: no-preference)']

/**
 * Magnetic pull (interactions spec I4): while a fine pointer moves over the
 * element, writes `--cp-mag-x` / `--cp-mag-y` on it, and CSS leans only the
 * Cyberpunk plate layer toward the pointer. The element's own box never moves.
 *
 * Does nothing when the element has no plate (Pixel renders none), when the
 * computed `--cp-magnet-max` is 0 (reduced motion, frame variants), for touch,
 * or when any media query above stops matching. Resets on leave.
 */
export function useMagnetic(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const media = QUERIES.map((q) => window.matchMedia(q))
    let enabled = media.every((m) => m.matches)
    let frame = 0
    let pending: { x: number; y: number } | null = null

    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      pending = null
      el!.style.removeProperty('--cp-mag-x')
      el!.style.removeProperty('--cp-mag-y')
    }

    function apply() {
      frame = 0
      if (!pending) return
      el!.style.setProperty('--cp-mag-x', `${pending.x}px`)
      el!.style.setProperty('--cp-mag-y', `${pending.y}px`)
    }

    function onPointerMove(event: PointerEvent) {
      if (!enabled || event.pointerType === 'touch' || !el!.querySelector(PLATE)) return
      const max = parseFloat(getComputedStyle(el!).getPropertyValue('--cp-magnet-max')) || 0
      if (max <= 0) return reset()
      pending = magnetOffset({ x: event.clientX, y: event.clientY }, el!.getBoundingClientRect(), max)
      if (!frame) frame = requestAnimationFrame(apply)
    }

    function onMediaChange() {
      enabled = media.every((m) => m.matches)
      if (!enabled) reset()
    }

    el.addEventListener('pointermove', onPointerMove, { passive: true })
    el.addEventListener('pointerleave', reset)
    for (const m of media) m.addEventListener('change', onMediaChange)
    return () => {
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerleave', reset)
      for (const m of media) m.removeEventListener('change', onMediaChange)
      reset()
    }
  }, [ref])
}
