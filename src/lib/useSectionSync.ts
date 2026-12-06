import { useEffect, useRef, useState } from 'react'
import { stackTop } from './sectionStack'
import { isAtTop, scrollProgress } from './syncNodes'

/**
 * Tracks which section is in the middle of the screen, whether the reader is
 * still at the very top, and the page's reading progress.
 *
 * Progress goes to `onProgress` (typically writing a CSS variable through a
 * ref), never into React state, so scrolling does not re-render the page.
 * `activeId` and `atTop` are state, but they only change when a section
 * boundary is crossed.
 */
export function useSectionSync(ids: readonly string[], onProgress?: (progress: number) => void) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [atTop, setAtTop] = useState(true)
  // Latest callback without re-subscribing the scroll listeners.
  const progressRef = useRef(onProgress)
  progressRef.current = onProgress
  const key = ids.join('|')

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      progressRef.current?.(scrollProgress(window.scrollY, document.documentElement.scrollHeight, window.innerHeight))
      setAtTop(isAtTop(window.scrollY))
      // Sticky stack windows stay intersecting underneath newer windows, so compute activeId from un-stuck flow tops.
      if (document.documentElement.dataset.stack) {
        const threshold = window.scrollY + window.innerHeight * 0.35
        let best: string | null = ids[0] ?? null
        for (const id of ids) {
          const top = stackTop(id)
          if (top !== null && top <= threshold) best = id
        }
        setActiveId(best)
      }
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the contents of `ids`
  }, [key])

  // Highlight the section currently in the middle of the screen.
  useEffect(() => {
    const targets = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null)
    if (targets.length === 0 || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id)
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the contents of `ids`
  }, [key])

  return { activeId, atTop }
}
