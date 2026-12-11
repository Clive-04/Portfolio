import { useEffect, useState } from 'react'
import { explored } from '../../content/fieldGuide'

/**
 * One scroll/resize rAF for the shell: which area is current (its top above
 * 45% of the viewport) and how much of the page has been explored (0–100).
 */
export function useAreas(ids: readonly string[]) {
  const [state, setState] = useState({ current: 0, percent: 0 })
  useEffect(() => {
    let raf = 0
    const frame = () => {
      raf = 0
      let current = 0
      ids.forEach((id, i) => {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top < innerHeight * 0.45) current = i
      })
      const percent = explored(scrollY, document.documentElement.scrollHeight - innerHeight)
      setState((s) => (s.current === current && s.percent === percent ? s : { current, percent }))
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(frame) }
    request()
    addEventListener('scroll', request, { passive: true })
    addEventListener('resize', request)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', request)
      removeEventListener('resize', request)
    }
  }, [ids])
  return state
}
