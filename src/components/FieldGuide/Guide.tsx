import { useEffect, useRef, useState } from 'react'
import { guideLines, type AreaId } from '../../content/fieldGuide'
import { Lumikit } from './Lumikit'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Lumikit in the corner: types one line on reaching an area, hides the bubble
 * after 5s, and cycles tips when tapped. Closing the bubble mutes new areas
 * until Lumikit is tapped again. Away in areas with no lines.
 */
export function Guide({ area }: { area: AreaId }) {
  const lines = guideLines[area]
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const pal = useRef<HTMLButtonElement>(null)
  const tip = useRef(0)
  const muted = useRef(false)
  const timers = useRef<number[]>([])

  const speak = (line: string) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setShown(true)
    const el = pal.current
    if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop') }
    const done = () => timers.current.push(window.setTimeout(() => setShown(false), 5000))
    if (reducedMotion()) { setText(line); done(); return }
    for (let i = 1; i <= line.length; i++) timers.current.push(window.setTimeout(() => { setText(line.slice(0, i)); if (i === line.length) done() }, i * 22))
  }

  useEffect(() => {
    tip.current = 0
    const first = guideLines[area]?.[0]
    if (first && !muted.current) speak(first)
    // Speak only when the area changes.
  }, [area])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  return (
    <aside className={`guide${lines ? '' : ' away'}`} aria-label="Lumikit, your guide">
      <div className={`bubble${shown ? '' : ' hidden'}`} role="status" aria-live="polite">
        <span className="who">Lumikit</span>
        <span className="say">{text}</span>
        <button className="close" type="button" aria-label="Hide Lumikit’s message" onClick={() => { muted.current = true; setShown(false) }}>×</button>
      </div>
      <button
        ref={pal}
        className="pal"
        type="button"
        aria-label="Ask Lumikit for another tip"
        onClick={() => {
          muted.current = false
          const l = lines ?? guideLines.trainer!
          tip.current = (tip.current + 1) % l.length
          speak(l[tip.current])
        }}
      >
        <Lumikit />
      </button>
    </aside>
  )
}
