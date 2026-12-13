import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { CYBER_PROFILE_TAG, IDENTITY_DIRECTIVES } from '../../content/cyberpunk'
import { stats } from '../../content/derived'
import type { Profile } from '../../content/types'
import { playSound } from '../../lib/sound'
import { countUp } from '../../lib/countUp'
import { cpHooks } from '../../lib/cpHooks'
import { decodeFrame } from '../../lib/decode'
import { useManilaTime } from '../../lib/useManilaTime'
import { usePreferences } from '../../lib/usePreferences'
import styles from './IdentitySection.module.css'

export const IDENTITY_REPLAY_EVENT = 'cp:identity-replay'

interface IdentitySectionProps {
  profile: Profile
}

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
 * Cyberpunk's Identity section (shard reader spec V4, V5 + FUI v6 spec 7.8): the dossier.
 * Who and status first, then a 2-tier console (telemetry: projects, credentials, live apps;
 * spec strip: Manila · live PHT, school, stack focus), then 3 crisp directives, with the
 * full profile one click away.
 */
export function IdentitySection({ profile }: IdentitySectionProps) {
  const { design } = usePreferences()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  /** True while the arrival waits: the readouts and the button are not focusable yet. */
  const [pre, setPre] = useState(
    () =>
      typeof window !== 'undefined' &&
      'IntersectionObserver' in window &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const fullId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const closer = useRef<HTMLButtonElement>(null)
  const time = useManilaTime({ seconds: true })
  const photo = profile.hologram || profile.photo
  const [projectStat, credentials, live] = stats

  // Hide the pieces before paint (counts seeded at 0, so no number flashes its final value first), then
  // play the arrival when `#about` enters view — and ALWAYS replay cleanly when `IDENTITY_REPLAY_EVENT` fires
  // (e.g. clicking "Dive into the net" from Hero Intro).
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !('IntersectionObserver' in window)) return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (query.matches) return

    const counts = [...el.querySelectorAll<HTMLElement>('[data-count]')]
    const nameEl = el.querySelector<HTMLElement>('[data-vis="name"]')!
    const bioEls = [...el.querySelectorAll<HTMLElement>('[data-vis="bio"]')]
    const stops: Stops = []

    const stopRunning = () => {
      while (stops.length) stops.pop()!()
    }

    const settleFinal = () => {
      stopRunning()
      delete el.dataset.phase
      setPre(false)
      nameEl.textContent = profile.name
      counts.forEach((span) => (span.textContent = span.dataset.count ?? ''))
      bioEls.forEach((span, i) => (span.textContent = IDENTITY_DIRECTIVES[i]))
    }

    const playArrival = () => {
      if (query.matches) {
        settleFinal()
        return
      }
      stopRunning()
      playSound('arrive')
      // Reset to pre-state and force a style flush so CSS arrival keyframes restart from frame 0.
      el.dataset.phase = 'pre'
      counts.forEach((span) => (span.textContent = '0'))
      void el.offsetWidth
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
          animate(stops, 416, (t) => (span.textContent = decodeFrame(IDENTITY_DIRECTIVES[i], t)), () => (span.textContent = IDENTITY_DIRECTIVES[i])),
        )
      })
    }

    el.dataset.phase = 'pre'
    counts.forEach((span) => (span.textContent = '0'))
    const need = Math.min(0.3, (0.9 * window.innerHeight) / Math.max(1, el.getBoundingClientRect().height))
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= need - 0.001)) return
        io.disconnect()
        playArrival()
      },
      { threshold: [Math.max(0.01, need - 0.001), need] },
    )
    io.observe(el)

    const onReplay = () => {
      io.disconnect()
      playArrival()
    }
    const onReducedChange = () => {
      if (query.matches) {
        io.disconnect()
        settleFinal()
      }
    }
    window.addEventListener(IDENTITY_REPLAY_EVENT, onReplay)
    query.addEventListener('change', onReducedChange)

    return () => {
      io.disconnect()
      window.removeEventListener(IDENTITY_REPLAY_EVENT, onReplay)
      query.removeEventListener('change', onReducedChange)
      settleFinal()
    }
  }, [profile.name])

  // Native <dialog> opened via showModal() provides top-layer isolation, built-in focus trapping,
  // full-document inertness, Escape handling, and global.css scroll locking.
  const wasOpen = useRef(false)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) dialog.showModal()
      closer.current?.focus({ preventScroll: true })
    } else {
      if (dialog.open) dialog.close()
      if (wasOpen.current) opener.current?.focus({ preventScroll: true })
    }
    wasOpen.current = open
  }, [open])

  function close() {
    setOpen(false)
  }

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
      <div className={styles.portraitCol} inert={open} data-cp-chamfer="frame">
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
          <span>CLV-04 // BIO</span>
          <span className="visually-hidden">{CYBER_PROFILE_TAG}</span>
          <span className={styles.verified}>● VERIFIED</span>
        </p>
      </div>

      <div inert={open}>
        <p className={styles.name} data-seq="" data-name={profile.name} data-identity-part="name" style={dl(AT.name)}>
          <span className="visually-hidden">{profile.name}</span>
          <span aria-hidden="true" data-vis="name">
            {profile.name}
          </span>
        </p>
        <div className={styles.roleline} data-seq="" style={dl(AT.role)}>
          <p className={styles.role} data-identity-part="role">{profile.title}</p>
          <span className={styles.avail} data-identity-part="status">{profile.status}</span>
        </div>

        <div className={styles.console}>
          <div className={styles.telemetry} role="list" aria-label="Telemetry" data-telemetry data-cp-chamfer="frame">
            {[projectStat, credentials, live].map((stat, i) => (
              <div key={stat.label} className={styles.ro} role="listitem" tabIndex={0} inert={pre} data-seq="readout" style={dl(AT.readouts + i * STEP.readout)}>
                {counted(stat.value)}
                <span className={styles.label}>{stat.label}</span>
              </div>
            ))}
          </div>

          <div className={styles.specs} role="list" aria-label="Specs" data-specs>
            <div className={styles.spec} role="listitem" tabIndex={0} inert={pre} data-seq="readout" style={dl(AT.readouts + 3 * STEP.readout)}>
              <span className={styles.label}>Location · Live time</span>
              <span className={`${styles.value} ${styles.sm} ${styles.monoCyan}`}>
                {profile.location} ·{' '}
                <span className="visually-hidden">{time.replace(/:\d{2}(?= )/, '')}</span>
                <span aria-hidden="true" data-clock className={styles.clock}>
                  {time || '\u00a0'}
                </span>{' '}
                <small>PHT</small>
              </span>
            </div>
            <div className={styles.spec} role="listitem" tabIndex={0} inert={pre} data-seq="readout" style={dl(AT.readouts + 4 * STEP.readout)}>
              <span className={styles.label}>Base</span>
              <span className={`${styles.value} ${styles.sm}`}>
                {profile.education.short ?? profile.education.school} · BSIT WMA
                <span className="visually-hidden"> ({profile.education.program})</span>
              </span>
            </div>
            <div className={styles.spec} role="listitem" tabIndex={0} inert={pre} data-seq="readout" style={dl(AT.readouts + 5 * STEP.readout)}>
              <span className={styles.label}>Stack focus</span>
              <ul role="list" className={`${styles.value} ${styles.sm} ${styles.focus}`}>
                {profile.focus.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <ul role="list" className={styles.bio}>
          {IDENTITY_DIRECTIVES.map((line, i) => (
            <li key={line} data-n={`0${i + 1}`} data-seq="" style={dl(AT.bio + i * STEP.bio)}>
              <span className="visually-hidden">{line}</span>
              <span aria-hidden="true" data-vis="bio">
                {line}
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.more} data-seq="" style={dl(AT.more)}>
          <button ref={opener} type="button" inert={pre} aria-expanded={open} aria-controls={fullId} onClick={() => setOpen((v) => !v)} {...cpHooks(design, 'control')}>
            {open ? 'Hide full profile' : 'Full profile'}
            <span aria-hidden="true" className={styles.btnArrow}>↗</span>
            <span aria-hidden="true" className={styles.btnCode}>BIO</span>
          </button>
        </div>
      </div>

      {/* Full Profile opens as a native top-layer <dialog> with built-in focus trap, full-page inertness, and scroll lock. */}
      <dialog
        ref={dialogRef}
        id={fullId}
        className={styles.drawer}
        aria-labelledby={`${fullId}-title`}
        data-profile-drawer
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) close()
        }}
      >
        <div className={styles.drawerPanel} data-cp-chamfer="frame">
          <div className={styles.drawerBar}>
            <div className={styles.drawerHead}>
              <span className={styles.drawerKicker} aria-hidden="true">CLV-04 // EXTENDED DOSSIER</span>
              <h3 id={`${fullId}-title`}>Full profile</h3>
            </div>
            <button ref={closer} type="button" className={styles.drawerClose} onClick={close}>
              <span>Close</span>
              <span className={styles.drawerEsc} aria-hidden="true">ESC</span>
            </button>
          </div>
          <div className={styles.fullBody} tabIndex={0}>
            {profile.about.map((paragraph, index) => (
              <p key={paragraph.slice(0, 24)} className={styles.fullPara}>
                <span className={styles.paraIndex} aria-hidden="true">0{index + 1}</span>
                <span>{paragraph}</span>
              </p>
            ))}
            <div className={styles.fullMeta}>
              <div className={styles.metaBlock}>
                <span className={styles.metaLabel}>Affiliation</span>
                <span className={styles.metaVal}>{profile.affiliations.join(' · ')}</span>
              </div>
              <div className={styles.metaBlock}>
                <span className={styles.metaLabel}>Looking for</span>
                <span className={styles.metaVal}>{profile.lookingFor}</span>
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  )
}
