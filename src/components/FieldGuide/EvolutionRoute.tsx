import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { routeCaption } from '../../content/fieldGuide'
import { journey } from '../../content/journey'
import { reached } from '../../lib/fieldGuide/route'
import { Lumikit } from './Lumikit'
import { Scenery } from './Scenery'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const KEY = [['Education', 'var(--violet)'], ['Credential', 'var(--cyan)'], ['Quest', 'var(--ember)'], ['Next checkpoint', 'var(--green)']]

/** The evolution route: Lumikit walks down the timeline as it scrolls, and each stop lights up once reached. */
export function EvolutionRoute() {
  const list = useRef<HTMLDivElement>(null)
  const [passed, setPassed] = useState(() => journey.map(() => false))

  useEffect(() => {
    const el = list.current
    if (!el) return
    let raf = 0
    const frame = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const route = reducedMotion() ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height))
      el.style.setProperty('--route', route.toFixed(3))
      const stops = [...el.querySelectorAll<HTMLElement>('.stop')].map((s) => (s.getBoundingClientRect().top + 14 - r.top) / r.height)
      const now = reached(route, stops)
      // Once reached, a stop stays lit.
      setPassed((was) => (now.some((v, i) => v && !was[i]) ? was.map((v, i) => v || now[i]) : was))
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(frame) }
    request()
    addEventListener('scroll', request, { passive: true })
    addEventListener('resize', request)
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', request); removeEventListener('resize', request) }
  }, [])

  return (
    <section className="area evolution" id="evolution" aria-labelledby="evo-title">
      <div className="mist fx" aria-hidden="true" />
      <Scenery band="mountains" seed={2} height={180} />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('evolution')}</p>
          <h2 id="evo-title">Evolution route</h2>
          <p>Education, credentials, and project milestones, in order.</p>
        </header>
        <p className="kind-key">{KEY.map(([label, color]) => <span key={label} style={{ '--k': color } as CSSProperties}>{label}</span>)}</p>
        <div className="route-wrap" ref={list}>
          <span className="route-fill" aria-hidden="true" />
          <div className="traveler" aria-hidden="true"><Lumikit /></div>
          <ol className="route">
            {journey.map((s, i) => (
              <li key={s.title} className={`stop${passed[i] ? ' reached' : ''}`} data-kind={s.kind}>
                <span className="check" />
                <div className="card">
                  <time>{s.when}{s.kind === 'next' && <> <span className="flag" aria-hidden="true" /></>}</time>
                  <h3>{s.title.split(' ').map((w, n) => <Fragment key={n}>{n > 0 && ' '}<span className="w" style={{ '--w': n } as CSSProperties}>{w}</span></Fragment>)}</h3>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
