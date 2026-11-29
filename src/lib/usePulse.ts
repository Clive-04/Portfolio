import { useEffect, type RefObject } from 'react'

/** Longest a pulse may stay marked if `animationend` never comes (reduced motion, forced colors). */
const BACKUP_MS = 360

/**
 * The confirm pulse (interactions spec §5.3): on press (primary pointer button,
 * or Enter, plus Space on a <button>), sets `data-cp-pulse` on the element so
 * CSS runs one energy pulse along its circuit layer, then removes it on the
 * circuit's `animationend`, with a timer as the backup.
 *
 * Only elements opted into the Cyberpunk acquire layer (`data-cp-acquire`) are
 * marked, so Pixel never gets the attribute.
 */
export function usePulse(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let timer = 0

    function end() {
      window.clearTimeout(timer)
      timer = 0
      el!.removeAttribute('data-cp-pulse')
    }

    function start() {
      if (!el!.hasAttribute('data-cp-acquire')) return
      // A press during a pulse restarts it: one pulse per press, never stacked.
      if (el!.hasAttribute('data-cp-pulse')) {
        el!.removeAttribute('data-cp-pulse')
        void el!.offsetWidth // flush styles so the animation starts again
      }
      window.clearTimeout(timer)
      el!.setAttribute('data-cp-pulse', '')
      timer = window.setTimeout(end, BACKUP_MS)
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button === 0) start()
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat) return
      if (event.key === 'Enter' || (event.key === ' ' && el instanceof HTMLButtonElement)) start()
    }

    function onAnimationEnd(event: AnimationEvent) {
      if ((event.target as Element).matches('[data-cp-layer="circuit"]')) end()
    }

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('keydown', onKeyDown)
    el.addEventListener('animationend', onAnimationEnd)
    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('keydown', onKeyDown)
      el.removeEventListener('animationend', onAnimationEnd)
      end()
    }
  }, [ref])
}
