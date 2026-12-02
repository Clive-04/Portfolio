import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { courseBadges, examCertifications, stats } from '../../content/derived'
import type { Profile } from '../../content/types'
import { countUp } from '../../lib/countUp'
import { decodeFrame } from '../../lib/decode'
import { useManilaTime } from '../../lib/useManilaTime'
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

/** Arrival timings (ms from the section entering view). The last piece finishes by about 1.7 s. */
const AT = { kicker: 120, name: 180, brackets: 380, id: 520, role: 560, readouts: 640, bio: 1060, more: 1440 }
const COUNT_FROM = 820
const dl = (ms: number) => ({ '--dl': `${ms}ms` }) as CSSProperties

/** Scrambles `el` toward `text` over `ms`; settles on a timer even when frames are paused (a background tab). */
function decodeInto(el: HTMLElement, text: string, ms: number) {
  const start = performance.now()
  const step = (now: number) => {
    const t = (now - start) / ms
    el.textContent = decodeFrame(text, t)
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
  window.setTimeout(() => {
    el.textContent = text
  }, ms + 150)
}

/**
 * Cyberpunk's Identity section (shard reader spec V4, V5): the dossier. Who and status first, then
 * seven readouts that each reveal a context line on hover or focus, then three short lines, with the
 * full profile one click away. The arrival plays once at 30% in view; every piece's real text is in
 * the DOM from the start, so the animation is visual only. Reduced motion shows the final state.
 */
export function IdentitySection({ profile }: IdentitySectionProps) {
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const fullId = useId()
  const time = useManilaTime()
  const photo = profile.hologram || profile.photo
  const [projects, credentials, live] = stats

  // Hide the pieces before paint, then play the arrival once when 30% of the dossier is in view.
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.dataset.phase = 'pre'
    const timers: number[] = []
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        io.disconnect()
        el.dataset.phase = 'go'
        decodeInto(el.querySelector<HTMLElement>('[data-vis="name"]')!, profile.name, 600)
        el.querySelectorAll<HTMLElement>('[data-count]').forEach((span, i) => {
          const to = Number(span.dataset.count)
          timers.push(
            window.setTimeout(() => {
              const t0 = performance.now()
              const frame = (now: number) => {
                const t = (now - t0) / 320
                span.textContent = String(countUp(to, t))
                if (t < 1) requestAnimationFrame(frame)
              }
              requestAnimationFrame(frame)
              timers.push(window.setTimeout(() => (span.textContent = String(to)), 470))
            }, COUNT_FROM + i * 60),
          )
        })
        el.querySelectorAll<HTMLElement>('[data-vis="bio"]').forEach((span, i) => {
          timers.push(window.setTimeout(() => decodeInto(span, BIO_LINES[i], 260), AT.bio + i * 150))
        })
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      timers.forEach((id) => window.clearTimeout(id))
      delete el.dataset.phase
    }
  }, [profile.name])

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
    <div className={`${styles.ro} ${wide ? styles.wide : ''}`} role="listitem" tabIndex={0} data-seq="readout" style={dl(AT.readouts + index * 60)}>
      <span className={styles.label}>{label}</span>
      {value}
      <span className={styles.context}>{context}</span>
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
    <div className={styles.dossier} ref={root} data-dossier>
      <div className={styles.portraitCol}>
        {photo && (
          <figure className={styles.portrait}>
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

      <div>
        <p className={styles.kicker} aria-hidden="true" data-seq="" style={dl(AT.kicker)}>
          Node 01 // Identity shard
        </p>
        <p className={styles.name} data-seq="" style={dl(AT.name)}>
          <span className="visually-hidden">{profile.name}</span>
          <span aria-hidden="true" data-vis="name">
            {profile.name}
          </span>
        </p>
        <div className={styles.roleline} data-seq="" style={dl(AT.role)}>
          <p className={styles.role}>{profile.title}</p>
          <span className={styles.avail}>Open to internships</span>
        </div>

        <div className={styles.readouts} role="list">
          {readout('Location', <span className={`${styles.value} ${styles.sm}`}>Manila</span>, 'Based in Manila · live local time next', 0)}
          {readout(
            'Local time',
            <span className={`${styles.value} ${styles.sm}`}>
              {time || ' '}
              <small>PHT</small>
            </span>,
            'Asia/Manila · live',
            1,
          )}
          {readout(
            'Stack focus',
            <ul role="list" className={`${styles.value} ${styles.sm} ${styles.focus}`}>
              {profile.focus.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>,
            'Focus areas listed in my profile',
            2,
            true,
          )}
          {readout(projects.label, counted(projects.value), 'Case studies in the Gig archive', 3)}
          {readout(
            credentials.label,
            counted(credentials.value),
            `${examCertifications.length} certifications · ${courseBadges.length} course badges`,
            4,
          )}
          {readout(live.label, counted(live.value), 'Deployed and open to try', 5)}
          {readout(
            'Base',
            <span className={`${styles.value} ${styles.sm}`}>FEU Tech</span>,
            `${profile.education.program} · ${profile.education.years}`,
            6,
          )}
        </div>

        <ul role="list" className={styles.bio}>
          {BIO_LINES.map((line, i) => (
            <li key={line} data-n={`0${i + 1}`} data-seq="" style={dl(AT.bio + i * 150)}>
              <span className="visually-hidden">{line}</span>
              <span aria-hidden="true" data-vis="bio">
                {line}
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.more} data-seq="" style={dl(AT.more)}>
          <button type="button" aria-expanded={open} aria-controls={fullId} onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide full profile' : 'Read full profile'}
          </button>
          <div id={fullId} className={`${styles.full} ${open ? styles.fullOpen : ''}`} inert={!open}>
            <div>
              <div className={styles.fullBody}>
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
      </div>
    </div>
  )
}
