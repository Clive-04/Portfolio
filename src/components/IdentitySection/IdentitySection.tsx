import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { courseBadges, examCertifications, stats } from '../../content/derived'
import { projects } from '../../content/projects'
import type { Profile } from '../../content/types'
import { countUp } from '../../lib/countUp'
import { decodeFrame } from '../../lib/decode'
import { CLOCK_ZONE, useManilaTime } from '../../lib/useManilaTime'
import styles from './IdentitySection.module.css'

interface IdentitySectionProps {
  profile: Profile
}

// Provisional copy (spec V12): three short lines; the full profile sits behind "Read full profile".
const BIO_LINES = [
  'Interfaces first, then the APIs and databases behind them.',
  'Strongest on the frontend, growing into full-stack.',
  'Small, documented steps: confirm, build, test, record.',
]

/** Arrival timings (ms from the section entering view), 1.6x the first pace so it can be watched. The last piece finishes by about 2.7 s. */
const AT = { kicker: 192, name: 288, brackets: 608, id: 832, role: 896, readouts: 1024, bio: 1696, more: 2304 }
const STEP = { readout: 96, bio: 240, count: 96 }
const COUNT_FROM = 1312
const dl = (ms: number) => ({ '--dl': `${ms}ms` }) as CSSProperties

/** Cancels a running arrival piece; every timer and frame it starts registers one. */
type Stops = Array<() => void>

/** Runs `fn` after `ms`; cleanup cancels it. */
function later(stops: Stops, ms: number, fn: () => void) {
  const id = window.setTimeout(fn, ms)
  stops.push(() => window.clearTimeout(id))
}

/** Runs `frame(t)` each animation frame with t = elapsed / ms, until t reaches 1; `settle` runs on a timer too, so a background tab still lands. */
function animate(stops: Stops, ms: number, frame: (t: number) => void, settle: () => void) {
  const start = performance.now()
  let raf = 0
  const step = (now: number) => {
    const t = (now - start) / ms
    frame(t)
    if (t < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  stops.push(() => cancelAnimationFrame(raf))
  later(stops, ms + 150, settle)
}

/**
 * Cyberpunk's Identity section (shard reader spec V4, V5): the dossier. Who and status first, then
 * seven readouts that each reveal a context line on hover or focus, then three short lines, with the
 * full profile one click away. The arrival plays once at 30% in view; every piece's real text is in
 * the DOM from the start, so the animation is visual only. Reduced motion shows the final state.
 */
/** Speed and start pause of the detail ticker (spec: about 40-60 px/s, about 0.8 s hold). */
const TICKER = { speed: 50, hold: 0.8 }

/**
 * The small detail line. Text that fits stays still. Longer text gets a second, aria-hidden copy and the
 * distance of one loop as CSS variables; the stylesheet scrolls it (transform only) while the item is hovered or focused.
 */
function Ticker({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const track = useRef<HTMLSpanElement>(null)
  const copy = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = box.current
    const tr = track.current
    const first = copy.current
    if (!el || !tr || !first) return
    const measure = () => {
      const over = first.offsetWidth > el.clientWidth
      if (over) {
        const dist = first.offsetWidth + (parseFloat(getComputedStyle(tr).columnGap) || 0)
        const dur = TICKER.hold + dist / TICKER.speed
        el.style.setProperty('--dist', `${dist}px`)
        el.style.setProperty('--dur', `${dur}s`)
        el.style.setProperty('--hold', `${(TICKER.hold / dur) * 100}%`)
      }
      if (over) el.dataset.flow = ''
      else delete el.dataset.flow
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    void document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [text])
  return (
    <span className={styles.context} ref={box}>
      <span className={styles.track} ref={track}>
        <span ref={copy}>{text}</span>
        <span aria-hidden="true" className={styles.dup}>
          {text}
        </span>
      </span>
    </span>
  )
}

export function IdentitySection({ profile }: IdentitySectionProps) {
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  /** True while the arrival waits: the readouts and the button are not focusable yet. */
  const [pre, setPre] = useState(false)
  const fullId = useId()
  const opener = useRef<HTMLButtonElement>(null)
  const closer = useRef<HTMLButtonElement>(null)
  const time = useManilaTime({ seconds: true })
  const photo = profile.hologram || profile.photo
  const [projectStat, credentials, live] = stats

  // Hide the pieces before paint (counts seeded at 0, so no number flashes its final value first), then
  // play the arrival once. It starts at 30% in view, or sooner on a screen too short to ever show 30%.
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const counts = [...el.querySelectorAll<HTMLElement>('[data-count]')]
    const nameEl = el.querySelector<HTMLElement>('[data-vis="name"]')!
    const bioEls = [...el.querySelectorAll<HTMLElement>('[data-vis="bio"]')]
    el.dataset.phase = 'pre'
    setPre(true)
    counts.forEach((span) => (span.textContent = '0'))
    const stops: Stops = []
    const need = Math.min(0.3, (0.9 * window.innerHeight) / Math.max(1, el.getBoundingClientRect().height))
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= need - 0.001)) return
        io.disconnect()
        el.dataset.phase = 'go'
        setPre(false)
        animate(stops, 960, (t) => (nameEl.textContent = decodeFrame(profile.name, t)), () => (nameEl.textContent = profile.name))
        counts.forEach((span, i) => {
          const to = Number(span.dataset.count)
          later(stops, COUNT_FROM + i * STEP.count, () =>
            animate(stops, 512, (t) => (span.textContent = String(countUp(to, t))), () => (span.textContent = String(to))),
          )
        })
        bioEls.forEach((span, i) => {
          later(stops, AT.bio + i * STEP.bio, () =>
            animate(stops, 416, (t) => (span.textContent = decodeFrame(BIO_LINES[i], t)), () => (span.textContent = BIO_LINES[i])),
          )
        })
      },
      { threshold: [Math.max(0.01, need - 0.001), need] },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      stops.forEach((stop) => stop())
      delete el.dataset.phase
      setPre(false)
      nameEl.textContent = profile.name
      counts.forEach((span) => (span.textContent = span.dataset.count ?? ''))
      bioEls.forEach((span, i) => (span.textContent = BIO_LINES[i]))
    }
  }, [profile.name])

  // The drawer takes focus when it opens; closing it (Close, Esc) hands focus back to "Read full profile".
  // That button is inert while the drawer is open, so focus returns once the page has re-rendered.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) closer.current?.focus({ preventScroll: true })
    else if (wasOpen.current) opener.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])
  function close() {
    setOpen(false)
  }

  // Reduced motion can switch on while the page is open: show the final state at once.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const settle = () => {
      if (query.matches && root.current) delete root.current.dataset.phase
    }
    query.addEventListener('change', settle)
    return () => query.removeEventListener('change', settle)
  }, [])

  const readout = (label: string, value: ReactNode, context: string, index: number, wide = false) => (
    <div className={`${styles.ro} ${wide ? styles.wide : ''}`} role="listitem" tabIndex={0} inert={pre} data-seq="readout" style={dl(AT.readouts + index * STEP.readout)}>
      <span className={styles.label}>{label}</span>
      {value}
      <Ticker text={context} />
    </div>
  )
  const counted = (n: number) => (
    <span className={styles.value}>
      <span className="visually-hidden">{n}</span>
      <span aria-hidden="true" data-count={n}>
        {n}
      </span>
    </span>
  )

  return (
    <div className={styles.dossier} ref={root} data-dossier data-dock-target>
      <div className={styles.portraitCol} inert={open}>
        {photo && (
          <figure className={styles.portrait} data-identity-portrait>
            <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
            {['tl', 'tr', 'bl', 'br'].map((corner) => (
              <span key={corner} className={`${styles.bracket} ${styles[corner]}`} data-seq="bracket" style={dl(AT.brackets)} aria-hidden="true" />
            ))}
            <i className={styles.scan} aria-hidden="true" />
          </figure>
        )}
        <p className={styles.idline} aria-hidden="true" data-seq="" style={dl(AT.id)}>
          {CYBER_PROFILE_TAG}
        </p>
      </div>

      <div inert={open}>
        <p className={styles.kicker} aria-hidden="true" data-seq="" style={dl(AT.kicker)}>
          Node 01 // Identity shard
        </p>
        <h1 className={styles.name} data-seq="" data-name={profile.name} data-identity-part="name" style={dl(AT.name)}>
          <span className="visually-hidden">{profile.name}</span>
          <span aria-hidden="true" data-vis="name">
            {profile.name}
          </span>
        </h1>
        <div className={styles.roleline} data-seq="" style={dl(AT.role)}>
          <p className={styles.role} data-identity-part="role">{profile.title}</p>
          <span className={styles.avail} data-identity-part="status">{profile.status}</span>
        </div>

        <div className={styles.readouts} role="list">
          {readout('Location', <span className={`${styles.value} ${styles.sm}`}>{profile.location}</span>, `Based in ${profile.location} · live local time next`, 0)}
          {readout(
            'Local time',
            <span className={`${styles.value} ${styles.sm}`}>
              {/* The seconds tick is visual only; the spoken time stays at the minute. */}
              <span className="visually-hidden">{time.replace(/:d{2}(?= )/, '')}</span>
              <span aria-hidden="true" data-clock className={styles.clock}>
                {time || ' '}
              </span>
              <small>PHT</small>
            </span>,
            `${CLOCK_ZONE} · live`,
            1,
          )}
          {readout(
            'Stack focus',
            <ul role="list" className={`${styles.value} ${styles.sm} ${styles.focus}`}>
              {profile.focus.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>,
            profile.lookingFor,
            2,
            true,
          )}
          {readout(projectStat.label, counted(projectStat.value), projects.map((project) => project.title).join(' · '), 3)}
          {readout(
            credentials.label,
            counted(credentials.value),
            `${examCertifications.length} certifications · ${courseBadges.length} course badges`,
            4,
          )}
          {readout(live.label, counted(live.value), projects.filter((project) => project.links.live).map((project) => project.title).join(' · '), 5)}
          {readout(
            'Base',
            <span className={`${styles.value} ${styles.sm}`}>{profile.education.short ?? profile.education.school}</span>,
            `${profile.education.program} · ${profile.education.years}`,
            6,
          )}
        </div>

        <ul role="list" className={styles.bio}>
          {BIO_LINES.map((line, i) => (
            <li key={line} data-n={`0${i + 1}`} data-seq="" style={dl(AT.bio + i * STEP.bio)}>
              <span className="visually-hidden">{line}</span>
              <span aria-hidden="true" data-vis="bio">
                {line}
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.more} data-seq="" style={dl(AT.more)}>
          <button ref={opener} type="button" inert={pre} aria-expanded={open} aria-controls={fullId} onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide full profile' : 'Read full profile'}
          </button>
        </div>
      </div>

      {/* The full profile opens as a drawer over the dossier, so the section never changes height (spec V14). */}
      <div
        id={fullId}
        className={`${styles.drawer} ${open ? styles.drawerOpen : ''}`}
        inert={!open}
        data-profile-drawer
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            close()
          }
        }}
      >
        <div className={styles.drawerPanel} role="region" aria-labelledby={`${fullId}-title`}>
          <div className={styles.drawerBar}>
            <h3 id={`${fullId}-title`}>Full profile</h3>
            <button ref={closer} type="button" onClick={close}>
              Close
            </button>
          </div>
          <div className={styles.fullBody} tabIndex={0}>
            {profile.about.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
            <p className={styles.fine}>
              {profile.affiliations.join(' · ')} · Looking for: {profile.lookingFor.charAt(0).toLowerCase()}
              {profile.lookingFor.slice(1)}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
