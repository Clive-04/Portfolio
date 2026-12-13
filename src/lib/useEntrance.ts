import { useEffect, useState, type RefObject } from 'react'
import { playSound } from './sound.ts'

export type EntrancePhase = 'pre' | 'go' | 'done'

/** How long 'go' lasts before 'done'. Every entrance's CSS must finish inside it (spec V16: 1.2 s at most). */
export const DONE_MS = 1000

/** Reduced motion, or no IntersectionObserver: the section shows its final state at once. */
export function skipsEntrance(win: Window = window): boolean {
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in win)
}

/** The share of the section that must show: the threshold, or less for a section too tall to ever show that much. */
export function entranceRatio(threshold: number, height: number, viewportHeight: number): number {
  return Math.min(threshold, (0.9 * viewportHeight) / Math.max(1, height))
}

/**
 * A section's entrance, once per page load: 'pre' (hidden), 'go' once `threshold` of the element is in view,
 * then 'done' after DONE_MS. Callers put the phase on the root as `data-phase` and style it in CSS.
 * Reduced motion returns 'done' at once.
 */
export function useEntrance(ref: RefObject<HTMLElement | null>, threshold = 0.3): EntrancePhase {
  const [phase, setPhase] = useState<EntrancePhase>(() => (skipsEntrance() ? 'done' : 'pre'))

  useEffect(() => {
    const el = ref.current
    if (phase !== 'pre' || !el) return
    const need = entranceRatio(threshold, el.getBoundingClientRect().height, window.innerHeight)
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= need - 0.001)) setPhase('go')
      },
      { threshold: [Math.max(0.01, need - 0.001), need] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [phase, ref, threshold])

  useEffect(() => {
    if (phase !== 'go') return
    playSound('arrive')
    const id = window.setTimeout(() => setPhase('done'), DONE_MS)
    return () => window.clearTimeout(id)
  }, [phase])

  return phase
}
