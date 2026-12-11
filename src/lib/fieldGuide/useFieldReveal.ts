import { useEffect } from 'react'

/**
 * Marks `.reveal`, `.note` and `.page` elements as seen the first time a fifth of them is on screen.
 * Pass a `view` key that changes when the page swaps its <main> (the quest view), so the observers move to the new one.
 */
export function useFieldReveal(view?: unknown) {
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return
      e.target.classList.add('in', 'reached', 'stamped')
      io.unobserve(e.target)
        // Any part 20% into view, so a block taller than the screen still reveals.
    }), { threshold: 0, rootMargin: '0px 0px -20% 0px' })
    const watch = () => document.querySelectorAll('.reveal:not(.in), .note:not(.in), .page:not(.in)').forEach((el) => io.observe(el))
    watch()
    // Sections render their content after mount (e.g. a quest view swap), so look again when the DOM changes.
    const mo = new MutationObserver(watch)
    mo.observe(document.getElementById('main') ?? document.body, { childList: true, subtree: true })
    return () => { io.disconnect(); mo.disconnect() }
  }, [view])
}
