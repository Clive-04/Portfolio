import { useEffect, type RefObject } from 'react'
import { dampen, pointerTilt } from '../../lib/tilt'

/** How long after the last pointer move the loop keeps easing before it stops. */
const SETTLE_MS = 200

/**
 * Leans the element toward the pointer, at most `--cp-tilt-max` degrees, by
 * writing `--tilt-x` / `--tilt-y` on it (no React re-renders). Mouse and
 * trackpad only; nothing under reduced motion. The animation loop runs only
 * while the pointer moves, then stops (spec G2: no motion that keeps going).
 */
export function usePointerTilt(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia) return
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const max = parseFloat(getComputedStyle(el).getPropertyValue('--cp-tilt-max')) || 6
    const current = { rx: 0, ry: 0 }
    let target = { rx: 0, ry: 0 }
    let lastMove = 0
    let frame = 0

    // While the entry gate is up (or diving) the card stays flat, so the dive measures it true.
    const gated = () => !!document.documentElement.dataset.gate
    function flatten() {
      current.rx = current.ry = target.rx = target.ry = 0
      el!.style.removeProperty('--tilt-x')
      el!.style.removeProperty('--tilt-y')
    }

    function step(now: number) {
      if (gated()) {
        flatten()
        frame = 0
        return
      }
      current.rx = dampen(current.rx, target.rx, 0.15)
      current.ry = dampen(current.ry, target.ry, 0.15)
      el!.style.setProperty('--tilt-x', `${current.rx.toFixed(2)}deg`)
      el!.style.setProperty('--tilt-y', `${current.ry.toFixed(2)}deg`)
      const settled = Math.abs(current.rx - target.rx) < 0.05 && Math.abs(current.ry - target.ry) < 0.05
      frame = now - lastMove > SETTLE_MS && settled ? 0 : requestAnimationFrame(step)
    }

    function onMove(event: PointerEvent) {
      if (gated()) return flatten()
      target = pointerTilt(event.clientX, event.clientY, el!.getBoundingClientRect(), max)
      lastMove = performance.now()
      if (!frame) frame = requestAnimationFrame(step)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [ref])
}
