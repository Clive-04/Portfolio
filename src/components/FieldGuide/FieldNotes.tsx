import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { routeCaption } from '../../content/fieldGuide'
import { fieldNotes } from '../../content/fieldNotes'
import { Particles } from './Particles'
import { Scenery } from './Scenery'

const TILT = ['-1.2deg', '1deg', '-.6deg', '.8deg', '-1deg', '1.1deg']
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Field notes pinned to a map table; a trail through the pins draws itself as the table scrolls in. */
export function FieldNotes() {
  const map = useRef<HTMLDivElement>(null)
  const [trail, setTrail] = useState({ d: '', w: 0, h: 0, pts: [] as number[][] })

  // The trail runs through every pin; redo it when the layout changes.
  useLayoutEffect(() => {
    const layout = () => {
      const m = map.current
      if (!m) return
      const pts = [...m.querySelectorAll<HTMLElement>('.note')].map((n) => [n.offsetLeft + n.offsetWidth / 2, n.offsetTop + 2])
      let d = `M${pts[0][0]} ${pts[0][1]}`
      for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], mx = (x0 + x1) / 2; d += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}` }
      setTrail({ d, w: m.clientWidth, h: m.clientHeight, pts })
    }
    layout()
    document.fonts.ready.then(layout)
    addEventListener('resize', layout)
    return () => removeEventListener('resize', layout)
  }, [])

  // How much of the trail is drawn follows the scroll.
  useEffect(() => {
    const m = map.current
    if (!m) return
    let raf = 0
    const frame = () => {
      raf = 0
      const r = m.getBoundingClientRect()
      const draw = reducedMotion() ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.9 - r.top) / (r.height * 0.9)))
      m.style.setProperty('--draw', draw.toFixed(3))
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(frame) }
    request()
    addEventListener('scroll', request, { passive: true })
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', request) }
  }, [])

  return (
    <section className="area notes" id="notes" aria-labelledby="notes-title">
      <Particles className="motes fx" count={12} />
      <Scenery band="grass" seed={23} />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('notes')}</p>
          <h2 id="notes-title">Field notes</h2>
          <p>Things I learned on the way, pinned where I learned them.</p>
        </header>
        <div className="map" ref={map}>
          <svg className="trail" aria-hidden="true" viewBox={`0 0 ${trail.w} ${trail.h}`}>
            <path className="base" d={trail.d} />
            <path className="draw" pathLength={1} d={trail.d} />
            <g className="marks">{trail.pts.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={7} />)}</g>
          </svg>
          {fieldNotes.map((n, i) => (
            <article
              key={n.title} className="note" style={{ '--tilt': TILT[i % TILT.length], '--i': i % 3 } as CSSProperties}
              // Settle after the drop, so hovering never replays it.
              onAnimationEnd={(e) => { if (e.animationName === 'pinDrop') e.currentTarget.classList.add('settled') }}
            >
              <span className="pin" />
              <small><span>{n.project}</span><span className="kind">{n.kind}</span></small>
              <h3>{n.title}</h3>
              <p>{n.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
