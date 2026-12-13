import { useEffect, useRef, useState } from 'react'
import { guideLines, type AreaId } from '../../content/fieldGuide'
import { SAY } from '../../lib/fieldGuide/lumikitSay'
import { PHONE } from '../../lib/fieldGuide/usePhone'
import { Lumikit } from './Lumikit'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Lumikit in the corner: types one line on reaching an area, hides the bubble
 * after 5s (3s on phones, where it covers more), and cycles tips when tapped. Closing the bubble mutes new areas
 * until Lumikit is tapped again. Away in areas with no lines, unless a page
 * gives it `tips`; any page can also make it speak with `lumikitSay(text)` (lib/fieldGuide/lumikitSay).
 */
export function Guide({ area, tips }: { area?: AreaId; tips?: string[] }) {
  const lines = tips ?? (area ? guideLines[area] : undefined)
  const [text, setText] = useState('')
  // The whole line, set once: screen readers hear it once, not letter by letter.
  const [said, setSaid] = useState('')
  const [shown, setShown] = useState(false)
  const pal = useRef<HTMLButtonElement>(null)
  const tip = useRef(0)
  const muted = useRef(false)
  const timers = useRef<number[]>([])

  const speak = (line: string) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setShown(true)
    setSaid(line)
    const el = pal.current
    if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop') }
    const done = () => timers.current.push(window.setTimeout(() => setShown(false), matchMedia(PHONE).matches ? 3000 : 5000))
    if (reducedMotion()) { setText(line); done(); return }
    for (let i = 1; i <= line.length; i++) timers.current.push(window.setTimeout(() => { setText(line.slice(0, i)); if (i === line.length) done() }, i * 22))
  }

  useEffect(() => {
    tip.current = 0
    const first = area ? guideLines[area]?.[0] : undefined
    if (first && !muted.current) speak(first)
    // Speak only when the area changes.
  }, [area])
  // The listener stays put; it reads the latest speak through a ref.
  const speakRef = useRef(speak)
  useEffect(() => { speakRef.current = speak })
  useEffect(() => {
    const onSay = (e: Event) => speakRef.current((e as CustomEvent<string>).detail)
    addEventListener(SAY, onSay)
    return () => removeEventListener(SAY, onSay)
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  return (
    <aside className={`guide${lines ? '' : ' away'}`} aria-label="Lumikit, your guide" inert={!lines}>
      <p className="sr-only" role="status">{said}</p>
      <div className={`bubble${shown ? '' : ' hidden'}`} inert={!shown}>
        <span className="who" aria-hidden="true">Lumikit</span>
        <span className="say" aria-hidden="true">{text}</span>
        <button className="close" type="button" data-sound="back" aria-label="Hide Lumikit’s message" onClick={() => { muted.current = true; setShown(false) }}>×</button>
      </div>
      <button
        ref={pal}
        className="pal"
        type="button"
        data-sound="chirp"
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
