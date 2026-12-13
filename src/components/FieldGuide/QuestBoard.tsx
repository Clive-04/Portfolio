import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { questLabels, routeCaption } from '../../content/fieldGuide'
import { projects } from '../../content/projects'
import { statusLabel } from '../../lib/fieldGuide/quest'
import { playSound } from '../../lib/sound'
import { CartFace } from './Cart'
import { Lumikit } from './Lumikit'
import { Scenery } from './Scenery'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const n = WORDS[projects.length] ?? String(projects.length)
/** The boot screen's load bar runs 450 ms + 900 ms (quests.css); the quest opens once it fills. */
const BOOT_MS = 1400

/**
 * The quest board: pick a cartridge, insert it, the console boots, then the
 * quest opens (`onInsert`). `focusSlug` returns focus to a cartridge after a quest closes.
 */
export function QuestBoard({ onInsert, focusSlug }: { onInsert: (slug: string) => void; focusSlug: string | null }) {
  const [cur, setCur] = useState(() => Math.max(0, projects.findIndex((p) => p.slug === focusSlug)))
  // flying: the cartridge is on its way to the slot. seated: it is in, the console boots.
  const [phase, setPhase] = useState<'idle' | 'flying' | 'seated'>('idle')
  const booting = phase !== 'idle', seated = phase === 'seated'
  const [status, setStatus] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const carts = useRef<(HTMLButtonElement | null)[]>([])
  const timer = useRef(0)
  // False once the board unmounts (a design switch mid-insert): the insert must stop there.
  const alive = useRef(true)
  const flying = useRef<Animation[]>([])
  const q = projects[cur]
  const label = questLabels[q.slug]

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; clearTimeout(timer.current); flying.current.forEach((a) => a.cancel()) }
  }, [])
  useEffect(() => {
    if (!focusSlug) return
    document.getElementById('quests')?.scrollIntoView({ behavior: 'instant', block: 'start' })
    carts.current[projects.findIndex((p) => p.slug === focusSlug)]?.focus({ preventScroll: true })
  }, [focusSlug])

  // On phones the cartridges are a swipe row: bring the picked one to the middle.
  useEffect(() => {
    const cart = carts.current[cur], row = cart?.parentElement
    if (!cart || !row || row.scrollWidth <= row.clientWidth) return
    const c = cart.getBoundingClientRect(), r = row.getBoundingClientRect()
    row.scrollBy({ left: c.left + c.width / 2 - r.left - r.width / 2, behavior: reducedMotion() ? 'instant' : 'smooth' })
  }, [cur])

  const insert = async () => {
    if (booting) return
    setStatus(`Loading ${q.title}`)
    const cart = carts.current[cur], w = wrap.current, s = slot.current
    if (reducedMotion() || !cart || !w || !s) { playSound('insert'); onInsert(q.slug); return }
    setPhase('flying')
    // Fly a copy of the cartridge into the slot, then push it down.
    const wr = w.getBoundingClientRect(), c = cart.getBoundingClientRect(), sr = s.getBoundingClientRect()
    const fly = cart.cloneNode(true) as HTMLElement
    fly.classList.add('fly'); fly.removeAttribute('aria-pressed'); fly.setAttribute('aria-hidden', 'true'); fly.tabIndex = -1
    Object.assign(fly.style, { left: `${c.left - wr.left}px`, top: `${c.top - wr.top}px`, width: `${c.width}px`, transformOrigin: '0 0', transform: 'none', filter: 'none' })
    w.appendChild(fly)
    cart.classList.add('gone')
    const k = (sr.width * 0.9) / c.width, th = c.height * k
    const dx = sr.left + (sr.width - c.width * k) / 2 - c.left, dy = sr.top - th + 4 - c.top
    const run = (a: Animation) => { flying.current = [a]; return a.finished }
    try {
      await run(fly.animate([
        { transform: 'translate(0,0) rotate(0) scale(1)' },
        { transform: `translate(${dx * 0.55}px, ${Math.min(dy, 0) - 90}px) rotate(-10deg) scale(${(1 + k) / 2})`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) rotate(0) scale(${k})` },
      ], { duration: 700, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' }))
      if (!alive.current) return
      await run(fly.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${k})` },
        { transform: `translate(${dx}px, ${dy + th * 0.6}px) scale(${k})` },
      ], { duration: 360, easing: 'cubic-bezier(.7,0,.9,.5)', fill: 'forwards' }))
    } catch {
      return // Cancelled on unmount.
    }
    if (!alive.current) return
    setPhase('seated')
    playSound('insert')
    timer.current = window.setTimeout(() => {
      if (!alive.current) return
      playSound('boot')
      timer.current = window.setTimeout(() => {
        if (!alive.current) return
        // The wipe covers the board with the cartridge still in the slot; the board
        // unmounts behind it. Reset only if it is still here (the wipe was refused).
        onInsert(q.slug)
        timer.current = window.setTimeout(() => {
          if (!alive.current) return
          fly.remove()
          cart.classList.remove('gone')
          setPhase('idle')
        }, 1500)
      }, BOOT_MS - 250)
    }, 250)
  }

  return (
    <section className="area quests" id="quests" aria-labelledby="quests-title">
      <div className="moonbeam" aria-hidden="true" />
      <Scenery band="skyline" seed={17} />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('quests')}</p>
          <h2 id="quests-title">Featured quests</h2>
          <p>{n} projects, {n.toLowerCase()} cartridges. Pick one, then insert it to play its full story.</p>
        </header>
        <div className="arcade reveal">
          <div className="console-wrap" ref={wrap}>
            <div className={`console${seated ? ' shake' : ''}`}>
              <span className="c-slot" ref={slot} aria-hidden="true" />
              <div className="c-body">
                <div className="dpad" aria-hidden="true" />
                <div className="bezel">
                  <span className={`c-led${seated ? ' on' : ''}`} aria-hidden="true" />
                  <div className={`screen${seated ? ' boot' : ''}`}>
                    {seated ? (
                      <div className="boot-logo">
                        <span className="mini"><Lumikit /></span>
                        <b>{q.title}</b><small>Quest {cur + 1} loading</small>
                        <span className="loadbar"><i /></span>
                      </div>
                    ) : (
                      <p className="idle"><span>Insert a cartridge</span><small>Selected: {q.title}</small></p>
                    )}
                  </div>
                  <p className="brand" aria-hidden="true">Field Guide</p>
                </div>
                <div className="ab" aria-hidden="true"><span>B</span><span>A</span></div>
              </div>
              <div className="c-chin" aria-hidden="true"><span /><span /></div>
            </div>
          </div>
          <div>
            <div className="carts" role="group" aria-label="Quest cartridges">
              {projects.map((p, i) => (
                <button
                  key={p.slug} ref={(el) => { carts.current[i] = el }}
                  className="cart" type="button" data-sound="select" aria-pressed={i === cur} aria-label={`${p.title} cartridge`}
                  style={{ '--c': questLabels[p.slug]?.color } as CSSProperties}
                  onClick={() => !booting && setCur(i)} onDoubleClick={insert}
                >
                  <CartFace project={p} />
                </button>
              ))}
            </div>
            <div key={cur} className="cart-info window swap">
              <p className="kind-tag" style={{ color: label?.color }}>Quest {cur + 1} of {projects.length}, {statusLabel(q.status)}</p>
              <h3>{q.title}</h3>
              <p className="meta-role">{q.teamLabel}</p>
              <p>{q.summary}</p>
              <button className="btn btn--primary" type="button" data-sound="none" onClick={insert}>Insert cartridge</button>
              <p className="sr-only" aria-live="polite">{status}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
