import { useEffect } from 'react'
import { jumpTo, stackTop } from './sectionStack.ts'

/**
 * Scrolls the element a #hash names into view, at once and to its top (so its
 * scroll-margin is respected). Returns whether it scrolled. An empty hash or an
 * id with no element is ignored. Focus and history are not touched.
 */
export function applyDeepLink(hash: string, find: (id: string) => Pick<Element, 'scrollIntoView'> | null): boolean {
  let id = hash.replace(/^#/, '')
  try {
    id = decodeURIComponent(id)
  } catch {
    return false
  }
  const element = id ? find(id) : null
  if (!element) return false
  element.scrollIntoView({ behavior: 'instant', block: 'start' })
  return true
}

/**
 * Returns whether the page load should return to the Cyberpunk Hero (`#top`) instead
 * of jumping to a lingering `#section` hash. Reloading while in Cyberpunk mode always
 * returns to Hero; opening a fresh shared deep-link (`/portfolio/#projects`) still jumps.
 */
export function shouldReturnToHeroOnLoad(isCyberpunk: boolean, navType?: string): boolean {
  return isCyberpunk && navType === 'reload'
}

let applied = false

// Decided while the module loads, before the browser restores the old scroll (the page sets data-design before its first paint).
if (typeof document !== 'undefined' && document.documentElement.dataset.design === 'classic') history.scrollRestoration = 'manual'

/**
 * A first load at /#projects: the browser tries its own fragment scroll before
 * React has rendered the page (#projects does not exist yet), and nothing tries
 * again. Once the page is in the DOM, do it ourselves, once per page load. Later
 * design switches keep their own place (switchPlace.ts), so this never re-runs.
 */
export function useDeepLink(isCyberpunk: boolean) {
  // The setting outlives the page (it belongs to the history entry), so Pixel puts the default back.
  useEffect(() => {
    history.scrollRestoration = isCyberpunk ? 'manual' : 'auto'
  }, [isCyberpunk])

  useEffect(() => {
    if (applied) return // StrictMode runs effects twice in dev
    applied = true
    // A microtask later: StrictMode's second effect pass (development only) must run first, or the section stack's mount anchor
    // re-places the page from the jumped scroll position, measured on the plain layout, and can land one window off.
    const jump = () => {
      const navEntry = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined
      const navType = navEntry?.type
      if (shouldReturnToHeroOnLoad(isCyberpunk, navType)) {
        if (window.location.hash) {
          history.replaceState(history.state, '', window.location.pathname + window.location.search)
        }
        window.scrollTo(0, 0)
        return
      }
      // Cyberpunk starts at the top on a load without a hash, so every entrance plays; a fresh #hash still goes to its place.
      if (isCyberpunk && !window.location.hash) window.scrollTo(0, 0)
      // In the Cyberpunk section stack a sticky window counts as already in view, so scroll to its place instead.
      applyDeepLink(window.location.hash, (id) =>
        stackTop(id) === null ? document.getElementById(id) : { scrollIntoView: () => void jumpTo(id, { focus: false, instant: true }) },
      )
    }
    // Pixel has no section stack, so it keeps its jump exactly as before.
    if (isCyberpunk) queueMicrotask(jump)
    else jump()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per page load
  }, [])
}
