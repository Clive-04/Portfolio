import { useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { credShort, routeCaption } from '../../content/fieldGuide'
import { courseBadges, examCertifications } from '../../content/derived'
import type { Certification } from '../../content/types'
import { formatDate } from '../../lib/format'
import { Scenery } from './Scenery'

const certs: Certification[] = [...examCertifications, ...courseBadges]
const COLORS = ['#2c5d80', '#7a2f4b', '#3d6b2e', '#5b3b2a', '#4b3a8a']
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const count = (n: number) => WORDS[n] ?? String(n)
const short = (c: Certification) => credShort[c.name] ?? c.name
const issued = (c: Certification) => (c.issued ? formatDate(c.issued) : 'Undated')
const css = (v: Record<string, string | number>) => v as CSSProperties
const flat = () => matchMedia('(prefers-reduced-motion: reduce), (max-width: 40rem)').matches

type View = number // -1 = the stamp index, else a credential's detail spread
interface Turn { dir: 1 | -1; from: View; to: View; id: number }

/** The field passport: stamps on the index spread; a stamp turns the page to that credential's details. */
export function Passport() {
  const [view, setView] = useState<View>(-1)
  const [turn, setTurn] = useState<Turn | null>(null)
  const pass = useRef<HTMLDivElement>(null)
  const leaf = useRef<HTMLDivElement>(null)
  const focusAfter = useRef<(() => void) | null>(null)
  const turns = useRef(0)
  /** The Previous or Next button last pressed, and where it was on screen. */
  const pressed = useRef<{ button: HTMLElement; top: number } | null>(null)
  // Where the passport is, or is turning to: a press mid-turn continues from there.
  const at = turn ? turn.to : view

  const go = (to: View, dir: 1 | -1, focus: () => void) => {
    focusAfter.current = focus
    if (flat()) { setView(to); setTurn(null); return }
    setView(at)
    setTurn({ dir, from: at, to, id: ++turns.current })
  }
  const open = (i: number, dir: 1 | -1) => go(i, dir, () => pass.current?.querySelector<HTMLElement>('#cred-h')?.focus({ preventScroll: true }))
  const back = () => { if (at < 0) return; pressed.current = null; const was = at; go(-1, -1, () => pass.current?.querySelector<HTMLElement>(`[data-cred="${was}"]`)?.focus({ preventScroll: true })) }

  // Entries differ in height: keep the pressed button under the pointer, so it can be pressed again.
  useLayoutEffect(() => {
    const p = pressed.current
    if (p?.button.isConnected) window.scrollBy({ top: p.button.getBoundingClientRect().top - p.top, behavior: 'instant' })
    if (!turn) pressed.current = null
  }, [view, turn])

  // After every settled view (flat swap or finished turn), move focus where the visitor expects it.
  useEffect(() => {
    if (turn || !focusAfter.current) return
    focusAfter.current()
    focusAfter.current = null
  }, [view, turn])

  // If the turn's animation never ends (a resize to the flat layout mid-turn), settle it anyway.
  useEffect(() => {
    if (!turn) return
    const t = window.setTimeout(() => { setView(turn.to); setTurn(null) }, 1500)
    return () => clearTimeout(t)
  }, [turn])

  const onLeafEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target !== leaf.current || !turn) return
    setView(turn.to)
    setTurn(null)
  }

  const stamp = (i: number, n: number) => {
    const c = certs[i]
    return (
      <button key={i} className="stamp-btn" type="button" data-sound="stamp" data-cred={i} onClick={() => open(i, 1)} style={css({ '--r': `${((i * 37) % 11) - 5}deg`, '--sc': COLORS[i % 5], '--i': n })}>
        {c.image && <img src={c.image} alt="" width="58" height="58" />}
        <b>{short(c)}</b><small>{issued(c)}</small>
        <span className="sr-only">: open details for {c.name}</span>
      </button>
    )
  }
  const ids = (kind: Certification['kind']) => certs.map((c, i) => (c.kind === kind ? i : -1)).filter((i) => i >= 0)

  const left = (v: View): ReactNode => {
    if (v < 0) return <><h3><span>Certifications</span><span>p. 1</span></h3><div className="stamps">{ids('certification').map(stamp)}</div></>
    const c = certs[v]
    return (
      <div className="badge-page ink" style={css({ '--sc': COLORS[v % 5] })}>
        <p className="kind">{c.kind === 'certification' ? 'Certification' : 'Course badge'}, entry {v + 1} of {certs.length}</p>
        {c.image && <div className="seal"><img src={c.image} alt={`${c.name} badge`} width="190" height="190" /></div>}
        <h4>{c.name}</h4>
        <p className="date-stamp">Stamped {issued(c)}</p>
      </div>
    )
  }
  const right = (v: View, live: boolean): ReactNode => {
    if (v < 0) return <><h3><span>Course badges</span><span>p. 2</span></h3><div className="stamps">{ids('course-badge').map(stamp)}</div></>
    const c = certs[v]
    const nav = (d: 1 | -1) => (e: MouseEvent<HTMLButtonElement>) => {
      if (at < 0) return // already turning back to the stamps
      pressed.current = { button: e.currentTarget, top: e.currentTarget.getBoundingClientRect().top }
      open((at + d + certs.length) % certs.length, d)
    }
    return (
      <div className="info-page ink">
        <h4 tabIndex={-1} id={live ? 'cred-h' : undefined}>Details: {short(c)}</h4>
        <dl>
          <div><dt>Issuer</dt><dd>{c.issuer}</dd></div>
          <div><dt>Issued</dt><dd>{issued(c)}</dd></div>
          <div><dt>Type</dt><dd>{c.kind === 'certification' ? 'Certification exam' : 'Course badge, not an exam'}</dd></div>
          {c.credentialId && <div><dt>Credential ID</dt><dd>{c.credentialId}</dd></div>}
        </dl>
        <h4>Skills covered</h4>
        <ul>{c.skills.map((s) => <li key={s}>{s}</li>)}</ul>
        {c.verificationUrl && (
          <a className="btn btn--small verify" href={c.verificationUrl} target="_blank" rel="noreferrer">
            Verify on {c.verificationUrl.includes('credly') ? 'Credly' : 'Certiport'}
          </a>
        )}
        <div className="pnav">
          <button type="button" data-sound="page" onClick={nav(-1)}>◂ Previous</button>
          <button type="button" data-sound="back" onClick={back}>Back to stamps</button>
          <button type="button" data-sound="page" onClick={nav(1)}>Next ▸</button>
        </div>
      </div>
    )
  }

  // During a turn the spread shows the pages that stay put; the leaf carries the turning sheet.
  const t = turn
  const L = t ? (t.dir > 0 ? t.from : t.to) : view
  const R = t ? (t.dir > 0 ? t.to : t.from) : view
  const leafFront = t ? (t.dir > 0 ? right(t.from, false) : right(t.to, false)) : null
  const leafBack = t ? (t.dir > 0 ? left(t.to) : left(t.from)) : null

  return (
    <section className="area creds" id="creds" aria-labelledby="creds-title">
      <Scenery band="crystals" seed={9} className="stalactites" />
      <Scenery band="crystals" seed={3} />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('creds')}</p>
          <h2 id="creds-title">Credentials</h2>
          <p>
            {count(examCertifications.length)} certifications and {count(courseBadges.length).toLowerCase()} Cisco Networking Academy course badges, stamped in my field
            passport. Tap a stamp to turn to its page.
          </p>
        </header>
        <div className="passport reveal" id="passport" ref={pass}>
          <div className="spread">
            <div className="page left">{left(L)}</div>
            <div className="page right">{right(R, !t)}</div>
          </div>
          {/* A fresh leaf per turn, so its animation always starts (a class swap alone can reuse a finished one). */}
          <div key={t?.id ?? 0} ref={leaf} className={`leaf${t ? (t.dir > 0 ? ' fwd' : ' bwd') : ''}`} aria-hidden="true" inert onAnimationEnd={onLeafEnd}>
            <div className="lf page">{leafFront}</div>
            <div className="lb page">{leafBack}</div>
          </div>
        </div>
      </div>
    </section>
  )
}
