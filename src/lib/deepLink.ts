import { useEffect } from 'react'
import { stackTop } from './sectionStack.ts'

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

let applied = false

/**
 * A first load at /#projects: the browser tries its own fragment scroll before
 * React has rendered the page (#projects does not exist yet), and nothing tries
 * again. Once the page is in the DOM, do it ourselves, once per page load. Later
 * design switches keep their own place (switchPlace.ts), so this never re-runs.
 */
export function useDeepLink() {
  useEffect(() => {
    if (applied) return // StrictMode runs effects twice in dev
    applied = true
    // In the Cyberpunk section stack a sticky window counts as already in view, so scroll to its place instead.
    applyDeepLink(window.location.hash, (id) => {
      const top = stackTop(id)
      return top === null ? document.getElementById(id) : { scrollIntoView: () => window.scrollTo({ top, behavior: 'instant' }) }
    })
  }, [])
}
