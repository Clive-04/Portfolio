import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { abbr, questLabels } from '../../content/fieldGuide'
import { projects } from '../../content/projects'
import type { Project } from '../../content/types'
import { lumikitSay } from '../../lib/fieldGuide/lumikitSay'
import { cleared, statusLabel, trailSections, type CampId } from '../../lib/fieldGuide/quest'
import type { BandName } from '../../lib/fieldGuide/scenery'
import { usePhone } from '../../lib/fieldGuide/usePhone'
import type { WipeKind } from '../../lib/fieldGuide/transitions'
import { CartFace } from './Cart'
import { Lumikit } from './Lumikit'
import { Scenery } from './Scenery'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const css = (v: Record<string, string | number>) => v as CSSProperties
const NEAR: Record<string, [BandName, number]> = { careertrack: ['skyline', 3], 'pasa-buy': ['skyline', 21], pedalya: ['pines', 8], smartfeather: ['grass', 5] }

/** Restarts a CSS animation class on an element. */
function replay(el: Element | null, cls: string) {
  if (!el) return
  el.classList.remove(cls)
  if (reducedMotion()) return
  void (el as HTMLElement).offsetWidth
  el.classList.add(cls)
}

interface Camp { id: CampId; title: string; step: string; heading: string; tip: string; line: string; body: ReactNode }

function camps(p: Project): Camp[] {
  const all: Record<CampId, Omit<Camp, 'id' | 'title'>> = {
    problem: {
      step: 'scout', heading: 'The problem', tip: 'Scout first: what’s the real problem?', line: 'what stood in the way.',
      body: (
        <div className="duo">
          <div className="speech" style={css({ '--c': 'var(--ember)', '--i': 0 })}><span className="who">The challenge</span><p>{p.problem}</p></div>
          <div className="speech" style={css({ '--c': 'var(--qc)', '--i': 1 })}><span className="who">The plan</span><p>{p.summary}</p></div>
        </div>
      ),
    },
    process: {
      step: 'plan', heading: 'How it flows', tip: 'Watch me hop through each turn!', line: `${p.flow?.length ?? 0} turns from start to finish.`,
      body: (
        <div className="cine" style={css({ '--n': p.flow?.length ?? 0 })}>
          <span className="rail" aria-hidden="true"><i /></span>
          <span className="runner" aria-hidden="true"><Lumikit /></span>
          <ol className="turns">
            {p.flow?.map((f, k) => (
              <li key={f.label} className="turn" style={css({ '--i': k })}>
                <span className="num" aria-hidden="true">{k + 1}</span>
                <div className="card"><b>{f.label}</b><p>{f.detail}</p></div>
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    build: {
      step: 'make', heading: 'What I built', tip: `This is the part Clive ${p.teamLabel.startsWith('Solo') ? 'built alone' : 'owned'}.`, line: 'what Clive built.',
      body: (
        <ul className="move-grid">
          {p.ownership?.owned.map((t, k) => <li key={t} className="move" style={css({ '--i': k })}><span className="chip" aria-hidden="true"><i />Part {k + 1}</span><p>{t}</p></li>)}
        </ul>
      ),
    },
    result: {
      step: 'check', heading: 'How it was checked', tip: 'Proof, not promises.', line: 'how it was checked.',
      body: <ul className="loot-rows">{p.validation.map((t, k) => <li key={t} style={css({ '--i': k })}><span className="ok" aria-hidden="true">✓</span><span>{t}</span></li>)}</ul>,
    },
    lessons: {
      step: 'debrief', heading: 'Lessons and limits', tip: 'Every quest leaves something to fix next.', line: 'what to fix next time.',
      body: <ol className="journal">{p.limitations.map((t, k) => <li key={t} style={css({ '--i': k })}><span>{t}</span></li>)}</ol>,
    },
  }
  return trailSections(p).map((s) => ({ ...s, ...all[s.id] }))
}

/** Types a line into the journal bar, one letter at a time (at once under reduced motion). */
function useTyped(text: string) {
  // Progress is tied to its line, so a new line starts empty instead of flashing the old one.
  const [typed, setTyped] = useState({ text: '', n: 0 })
  useEffect(() => {
    if (reducedMotion()) return
    let n = 0
    const id = setInterval(() => { n++; setTyped({ text, n }); if (n >= text.length) clearInterval(id) }, 22)
    return () => clearInterval(id)
  }, [text])
  if (reducedMotion()) return text
  return typed.text === text ? text.slice(0, typed.n) : ''
}

/** A plain left click: modified or middle clicks keep the browser's own behavior (new tab, new window). */
const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

/** The expedition log: a lantern trail of camps (ARIA tabs); the walker and the cleared fog follow the selected camp. */
function LanternTrail({ list }: { list: Camp[] }) {
  const [at, setAt] = useState(0)
  const map = useRef<HTMLDivElement>(null)
  const walker = useRef<HTMLSpanElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const runTimers = useRef<number[]>([])
  const [path, setPath] = useState({ d: '', w: 0, h: 0 })
  const last = list.length - 1
  const journal = useTyped(`Camp ${at + 1}, ${list[at].step}: ${list[at].line}`)

  const centre = useCallback((k: number) => {
    const fire = tabs.current[k]?.querySelector('.fire')?.getBoundingClientRect(), m = map.current?.getBoundingClientRect()
    return fire && m ? [fire.left + fire.width / 2 - m.left, fire.top + fire.height - m.top] : [0, 0]
  }, [])

  const placeWalker = useCallback(() => {
    const [x, y] = centre(at)
    if (walker.current) { walker.current.style.left = `${x - 30}px`; walker.current.style.top = `${y}px` }
  }, [at, centre])

  // Lay the path through every campfire; redo on resize and once fonts settle.
  useLayoutEffect(() => {
    const layout = () => {
      const m = map.current
      if (!m) return
      const pts = list.map((_, k) => centre(k))
      let d = `M0 ${pts[0][1]} L${pts[0][0]} ${pts[0][1]}`
      for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], mx = (x0 + x1) / 2; d += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}` }
      setPath({ d: `${d} L${m.clientWidth} ${pts[pts.length - 1][1]}`, w: m.clientWidth, h: m.clientHeight })
    }
    layout()
    document.fonts.ready.then(layout)
    addEventListener('resize', layout)
    return () => removeEventListener('resize', layout)
  }, [list, centre])

  useLayoutEffect(() => { placeWalker() }, [placeWalker, path])

  // On every camp change: walk, sweep the log, play the panel's entrance; the Process camp runs its hop sequence.
  useEffect(() => {
    replay(walker.current, 'walk')
    const panel = panels.current[at]
    replay(panel, 'enter')
    runTimers.current.forEach(clearTimeout)
    runTimers.current = []
    const runner = panel?.querySelector<HTMLElement>('.runner')
    const turns = [...(panel?.querySelectorAll<HTMLElement>('.turn') ?? [])]
    if (!runner) return
    turns.forEach((t) => t.classList.remove('active'))
    if (getComputedStyle(runner).display === 'none' || reducedMotion()) { turns.forEach((t) => t.classList.add('active')); return }
    const place = (k: number) => { runner.style.left = `${turns[k].offsetLeft}px` }
    place(0)
    turns.forEach((t, k) => runTimers.current.push(window.setTimeout(() => { place(k); replay(runner, 'q-hop'); t.classList.add('active') }, 500 + k * 560)))
    return () => runTimers.current.forEach(clearTimeout)
  }, [at])

  const select = (k: number, user: boolean) => {
    if (k === at) return
    setAt(k)
    if (user) { tabs.current[k]?.focus(); lumikitSay(list[k].tip); replay(log.current, 'q-sweep') }
  }
  const onKey = (e: KeyboardEvent) => {
    const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last } as Record<string, number>)[e.key]
    if (to === undefined) return
    e.preventDefault()
    select(Math.min(last, Math.max(0, to)), true)
  }

  return (
    <>
      <p className="hint"><i aria-hidden="true" />{usePhone() ? 'Tap' : 'Click'} a camp to walk Lumikit there.</p>
      <div className="frame">
        <div className="trail-map" ref={map}>
          <svg className="path" aria-hidden="true" viewBox={`0 0 ${path.w} ${path.h}`}><path d={path.d} /></svg>
          <div className="fog" aria-hidden="true" style={css({ '--clear': `${((at + 1) / list.length) * 100}%` })} />
          <div className="camps" role="tablist" aria-label="Case study sections" onKeyDown={onKey}>
            {list.map((s, k) => (
              <button
                key={s.id} ref={(el) => { tabs.current[k] = el }}
                className={`camp${k <= at ? ' lit' : ''}${k === at + 1 ? ' next-up' : ''}`}
                role="tab" data-sound="lantern" id={`t${k}`} aria-controls={`p${k}`} aria-selected={k === at} tabIndex={k === at ? 0 : -1}
                onClick={() => select(k, true)}
              >
                <span className="fire" aria-hidden="true"><span className="flame" /></span>
                <span className="plate"><small>Camp {k + 1}</small><b>{s.title}</b><em>{k === at ? 'You are here' : 'Visit ▸'}</em></span>
              </button>
            ))}
          </div>
          <span className="walker" ref={walker} aria-hidden="true"><Lumikit /></span>
        </div>
        <div className="journal-bar">
          <p>{journal}</p>
          {at < last && <button className="btn btn--small" type="button" data-sound="lantern" onClick={() => select(at + 1, false)}>Next camp ▸</button>}
        </div>
        <div className="log" ref={log}>
          {list.map((s, k) => (
            <div key={s.id} ref={(el) => { panels.current[k] = el }} className="panel sec" role="tabpanel" id={`p${k}`} aria-labelledby={`t${k}`} hidden={k !== at}>
              <h3 className="sec-title">{s.heading}</h3>
              {s.body}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/** One project as its own quest page: header, stats, party, lantern trail, loot, and the next quest. */
export function QuestView({ slug, onBoard, onQuest }: { slug: string; onBoard: () => void; onQuest: (slug: string, kind: WipeKind) => void }) {
  const i = projects.findIndex((p) => p.slug === slug)
  const q = projects[i], label = questLabels[q.slug]
  const prev = projects[(i + projects.length - 1) % projects.length], next = projects[(i + 1) % projects.length]
  const shot = q.screenshots[0]
  const [go, setGo] = useState(false)
  const [phone, setPhone] = useState(() => matchMedia('(max-width: 40rem)').matches)
  const [near, seed] = NEAR[q.slug] ?? ['pines', 4]
  const links = [
    q.links.live && { label: 'Live app', href: q.links.live },
    q.links.repository && { label: 'Repository', href: q.links.repository },
    q.links.history && { label: 'Original history', href: q.links.history },
  ].filter((l): l is { label: string; href: string } => !!l)

  useEffect(() => {
    const was = document.title
    document.title = `${q.title}: quest ${i + 1} of ${projects.length}`
    const raf = requestAnimationFrame(() => setGo(true))
    const t = setTimeout(() => lumikitSay(`${label?.foe ?? 'Fog'}? My lantern clears fog. Follow me!`), reducedMotion() ? 0 : 1800)
    return () => { cancelAnimationFrame(raf); clearTimeout(t); document.title = was }
  }, [q.title, i, label])

  // Party: open on wide screens, a dropdown on phones.
  useEffect(() => {
    const mq = matchMedia('(max-width: 40rem)')
    const sync = () => setPhone(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Parallax on the world layers.
  const far = useRef<HTMLDivElement>(null), nearL = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (reducedMotion()) return
    const onScroll = () => {
      if (far.current) far.current.style.transform = `translateY(${scrollY * -0.04}px)`
      if (nearL.current) nearL.current.style.transform = `translateY(${scrollY * -0.1}px)`
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  const travel = (to: string) => (e: MouseEvent) => { if (!plainClick(e)) return; e.preventDefault(); onQuest(to, 'sweep') }
  const trail = useMemo(() => camps(q), [q])

  return (
    <div className={`quest-page${go ? ' go' : ''}`} style={css({ '--qc': label?.color ?? 'var(--cyan)' })}>
      <div className="world" aria-hidden="true">
        <span className="orb" /><span className="stars-bg" />
        <div className="layer far" ref={far}><Scenery band="mountains" seed={(i + 1) * 7} /></div>
        <div className="layer near" ref={nearL}><Scenery band={near} seed={seed} /></div>
        <div className="shade" />
      </div>
      <nav className="bar" aria-label="Quest navigation">
        <a href={`${location.pathname}#quests`} data-sound="back" onClick={(e) => { if (!plainClick(e)) return; e.preventDefault(); onBoard() }}>← Quest board</a>
        <span className="count">Quest {i + 1} of {projects.length}</span>
        <span className="pn">
          <a href={`?quest=${prev.slug}`} aria-label={`Previous quest: ${prev.title}`} data-sound="travel" onClick={travel(prev.slug)}>◂ Prev</a>
          <a href={`?quest=${next.slug}`} aria-label={`Next quest: ${next.title}`} data-sound="travel" onClick={travel(next.slug)}>Next ▸</a>
        </span>
      </nav>
      <div className="wrap">
        <header className="head">
          <p className="tag">Quest {i + 1}</p>
          {shot && <div className="hero-card"><img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} /></div>}
          <div className="title-row">
            <h1>{q.title}</h1>
            <div className="brief">
              <p className="tag">The fog ahead</p>
              <h2>{label?.foe}</h2>
              <p>{q.problem}</p>
              <div className="hp"><span>Cleared</span><span className="track"><i style={css({ '--w': `${cleared(q.status)}%` })} /></span></div>
            </div>
          </div>
        </header>
        <div className="intro-rest">
          <dl className="stats">
            <div className="stat"><span className="ico role" aria-hidden="true" /><dt>My role</dt><dd>{q.teamLabel}</dd></div>
            <div className="stat"><span className="ico status" aria-hidden="true" /><dt>Status</dt><dd>{statusLabel(q.status)}</dd></div>
            <div className="stat"><span className="ico region" aria-hidden="true" /><dt>Region</dt><dd>{label?.region}</dd></div>
          </dl>
        </div>
        <details className="party-box" open={!phone} key={String(phone)}>
          <summary className="section-label">Party ({q.stack.length} technologies)</summary>
          <ul className="party">{q.stack.map((t, k) => <li key={t.name} style={css({ '--i': k })}><span className="mono" aria-hidden="true">{abbr(t.name.replace('/', ' '))}</span>{t.name}</li>)}</ul>
        </details>
        <section className="battle" id="battle" aria-labelledby="battle-title">
          <h2 className="section-label" id="battle-title">Expedition log</h2>
          <LanternTrail key={q.slug} list={trail} />
        </section>
        <section aria-labelledby="loot-title">
          <h2 className="section-label" id="loot-title">Loot (links)</h2>
          <div className="loot">
            {links.map((l, k) => <a key={l.href} className={`btn ${k === 0 ? 'btn--primary' : 'btn--ghost'}`} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>)}
          </div>
        </section>
        <a className="next window" href={`?quest=${next.slug}`} data-sound="travel" onClick={travel(next.slug)} style={css({ '--nc': questLabels[next.slug]?.color ?? 'var(--cyan)' })}>
          <div><p className="tag">Next quest</p><h2>{next.title}</h2><p>{next.summary}</p><span className="press" aria-hidden="true">Press to insert</span></div>
          <span className="cart" aria-hidden="true" style={css({ '--c': questLabels[next.slug]?.color ?? 'var(--cyan)' })}><CartFace project={next} /></span>
        </a>
      </div>
    </div>
  )
}
