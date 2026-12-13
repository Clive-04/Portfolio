import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Certification, CredentialKind } from '../../content/types'
import { cpHooks } from '../../lib/cpHooks'
import { useEntrance } from '../../lib/useEntrance'
import { dampen, pointerTilt } from '../../lib/tilt'
import { usePreferences } from '../../lib/usePreferences'
import { dealOrder, shouldFlash } from '../../lib/wallet'
import { playSound } from '../../lib/sound'
import { CYBER_PHONE, useMedia } from '../../lib/useMedia'
import styles from './BadgeWallet.module.css'

const KIND_LABEL: Record<CredentialKind, string> = { certification: 'Certifications', 'course-badge': 'Course badges' }
/** Short enough for one row of filters on a phone. */
const KIND_SHORT: Record<CredentialKind, string> = { certification: 'Certs', 'course-badge': 'Badges' }
const KIND_ONE: Record<CredentialKind, string> = { certification: 'Certification', 'course-badge': 'Course badge' }

/** The middle chip, so the fan spreads to both sides. */
const middle = (n: number) => Math.max(0, Math.floor((n - 1) / 2))

/** The card leans toward a fine pointer by at most this many degrees. */
const TILT_MAX = 6
/** Cards past this deal rank are off-screen, so their delay stops growing (keeps the deal inside 980 ms). */
const DEAL_RANK_MAX = 6

/** Kept outside the component: it is read only in event handlers, never while rendering. */
const clock = () => performance.now()

const pad = (n: number) => String(n).padStart(2, '0')

function when(iso?: string): string {
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Date not listed'
}

/** "https://www.credly.com/badges/…" → "credly.com", so the link says where it goes. */
function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^(www|verify)\./, '')
  } catch {
    return 'the issuer'
  }
}

/** Newest first; undated last. */
const byNewest = (a: Certification, b: Certification) => (b.issued ?? '').localeCompare(a.issued ?? '')

/**
 * Holo badge wallet (shard reader v2 spec V9): credentials as a fan of holo ID chips. The front shows title, issuer, date
 * and kind as text, and the whole front is one button that flips the chip; the back holds the dates, ID, skills and the real Verify link. Arrow keys, Home and End move through
 * the fan, Enter or Space flips the front chip, Esc (or a click on the back) flips back. A filter by kind (with counts), a counter and an index
 * strip keep 20+ credentials usable. Nothing moves on its own; reduced motion drops the 3D and swaps the faces.
 */
export function BadgeWallet({ items, extra }: { items: Certification[]; /** Sits beside the kind filter, on the same row (the "View all on Credly" link). */ extra?: ReactNode }) {
  const [kind, setKind] = useState<CredentialKind | 'all'>('all')
  const { design } = usePreferences()
  const phone = useMedia(CYBER_PHONE)
  const [cur, setCur] = useState(() => middle(items.length))
  const [flipped, setFlipped] = useState(false)
  const fanRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const phase = useEntrance(rootRef)
  // Outer fan cards sit off-screen, so lazy images would never load: once the wallet is near, load them all.
  const [near, setNear] = useState(false)
  // Where focus goes once the next render has made the target reachable (the faces are inert until then).
  const focusNext = useRef<string | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const swallow = useRef(false)
  // The last switch: the leading card, its travel direction, and whether it gets the flash and beam.
  const [lead, setLead] = useState<{ to: number; dir: number; flash: boolean } | null>(null)
  const lastSwitch = useRef(-Infinity)
  // Which way the front card last turned, so the lift and foil sweep play on a toggle but not on load.
  const [turn, setTurn] = useState<'on' | 'off' | null>(null)
  const tiltRef = useRef({ now: { x: 0, y: 0 }, to: { x: 0, y: 0 }, raf: 0, el: null as HTMLElement | null })

  const all = useMemo(() => [...items].sort(byNewest), [items])
  const kinds = useMemo(() => (Object.keys(KIND_LABEL) as CredentialKind[]).filter((k) => all.some((c) => c.kind === k)), [all])
  const list = useMemo(() => all.filter((c) => kind === 'all' || c.kind === kind), [all, kind])
  const at = Math.min(cur, list.length - 1)

  useEffect(() => {
    const want = focusNext.current
    if (!want) return
    focusNext.current = null
    const card = fanRef.current?.querySelector<HTMLElement>('[data-wallet-card][aria-hidden="false"]')
    card?.querySelector<HTMLElement>(want)?.focus({ preventScroll: true })
  }, [flipped, at])

  const hasList = list.length > 0
  useEffect(() => {
    const fan = fanRef.current
    if (near || !fan) return
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setNear(true)
    }, { rootMargin: '600px' })
    seen.observe(fan)
    return () => seen.disconnect()
  }, [near, hasList])

  useEffect(() => () => cancelAnimationFrame(tiltRef.current.raf), [])
  // Each card's place in the center-out deal (0 = the front card).
  const dealRank = useMemo(() => { const r: number[] = []; dealOrder(list.length, at).forEach((c, k) => { r[c] = k }); return r }, [list.length, at])

  if (list.length === 0) return null

  const go = (i: number) => {
    const to = (i + list.length) % list.length
    const now = clock()
    if (to !== at) {
      playSound('page')
      setLead({ to, dir: Math.sign(i - at), flash: shouldFlash(lastSwitch.current, now) })
    }
    lastSwitch.current = now
    resetTilt()
    setCur(to)
    setFlipped(false)
    setTurn(null)
  }
  const flip = () => {
    const on = !flipped
    playSound('flip')
    setTurn(on ? 'on' : 'off')
    // A chip without a Verify link has nothing to land on, so focus goes to its back face.
    focusNext.current = !on ? '[data-wallet-front]' : list[at].verificationUrl ? '[data-wallet-verify]' : '[data-wallet-back]'
    setFlipped(on)
  }
  /** One step toward a neighbor; the ends do not wrap. */
  const step = (delta: number) => {
    const to = at + delta
    if (to >= 0 && to < list.length) go(to)
  }
  const pick = (k: CredentialKind | 'all') => {
    setKind(k)
    setLead(null)
    setTurn(null)
    setCur(middle(all.filter((c) => k === 'all' || c.kind === k).length))
    setFlipped(false)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    swallow.current = false
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (delta) {
      e.preventDefault()
      step(delta)
      fanRef.current?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      go(e.key === 'Home' ? 0 : list.length - 1)
      fanRef.current?.focus()
    } else if ((e.key === 'Enter' || e.key === ' ') && (e.target === fanRef.current || (e.target as HTMLElement).hasAttribute('data-wallet-back'))) {
      e.preventDefault()
      flip()
    } else if (e.key === 'Escape' && flipped) {
      e.preventDefault()
      flip()
    }
  }

  // Tilt: a mouse (fine pointer with hover) leans the card up to TILT_MAX degrees, eased by rAF, and the foil sheen
  // slides with it. Touch and reduced motion hold still. Only transforms are written (the card's own `rotate`, so
  // the faces keep their place in the card's 3D context and stay clickable), so nothing repaints.
  const tiltOn = () => design === 'classic' && window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches
  const paintTilt = () => {
    const t = tiltRef.current
    if (!t.el) return
    t.now = { x: dampen(t.now.x, t.to.x, 0.15), y: dampen(t.now.y, t.to.y, 0.15) }
    const deg = Math.hypot(t.now.x, t.now.y)
    t.el.style.rotate = deg < 0.001 ? '' : `${t.now.x} ${t.now.y} 0 ${deg}deg`
    t.el.querySelector<HTMLElement>('[data-wallet-sheen]')!.style.transform = `translateX(${(t.now.y / TILT_MAX) * 10}%)`
    t.raf = Math.abs(t.to.x - t.now.x) + Math.abs(t.to.y - t.now.y) > 0.02 ? requestAnimationFrame(paintTilt) : 0
  }
  /** Lets go of the card: it and the sheen ease back to rest over 400 ms (a transition, so no rAF is needed). */
  const resetTilt = () => {
    const t = tiltRef.current
    cancelAnimationFrame(t.raf)
    t.raf = 0
    t.now = { x: 0, y: 0 }
    t.to = { x: 0, y: 0 }
    if (t.el) {
      t.el.removeAttribute('data-tilting')
      t.el.style.rotate = ''
      const sheen = t.el.querySelector<HTMLElement>('[data-wallet-sheen]')!
      sheen.style.transition = 'transform 400ms var(--cp-ease-glide)'
      sheen.style.transform = ''
    }
    t.el = null
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !tiltOn()) return
    const t = tiltRef.current
    if (t.el !== e.currentTarget) {
      resetTilt()
      t.el = e.currentTarget
      t.el.setAttribute('data-tilting', '')
      t.el.querySelector<HTMLElement>('[data-wallet-sheen]')!.style.transition = 'none'
    }
    const { rx, ry } = pointerTilt(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), TILT_MAX)
    // Both axes at full lean would tip 8.5 degrees at a corner: keep the total within TILT_MAX.
    const k = Math.min(1, TILT_MAX / (Math.hypot(rx, ry) || 1))
    t.to = { x: rx * k, y: ry * k }
    if (!t.raf) t.raf = requestAnimationFrame(paintTilt)
  }

  // Swipe or drag: a horizontal drag of 60 px or more moves one step. Capture starts only once a drag is under way,
  // so plain clicks on the buttons stay clicks; any drag (even a short one) swallows the click that follows it.
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    swallow.current = false
    // Never from the back face: its text, and the Verify link, stay usable for every pointer type.
    const skip = !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || (e.target as HTMLElement).closest('[data-wallet-back]')
    drag.current = skip ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
  }
  const onDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.moved || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d || !d.moved || d.id !== e.pointerId) return
    swallow.current = true
    setTimeout(() => { swallow.current = false }, 0) // the click follows pointerup at once; the flag must not outlive the gesture
    const dx = e.clientX - d.x
    if (Math.abs(dx) >= 60) step(dx < 0 ? 1 : -1)
  }

  const count = (k: CredentialKind | 'all') => all.filter((c) => k === 'all' || c.kind === k).length
  const current = list[at]

  return (
    <div
      ref={rootRef}
      className={styles.wallet}
      data-wallet
      data-phase={phase}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && flipped && !fanRef.current?.contains(e.target as Node)) setFlipped(false)
      }}
    >
      <div className={styles.bar}>
        {kinds.length > 1 && (
          <div className={styles.filters} role="group" aria-label="Filter by kind">
            {(['all', ...kinds] as const).map((k) => (
              <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} data-wallet-filter data-sound="filter" onClick={() => pick(k)} {...cpHooks(design, 'control')}>
                {phone ? `${k === 'all' ? 'All' : KIND_SHORT[k]} ${count(k)}` : <>{k === 'all' ? 'All' : KIND_LABEL[k]} · {count(k)}</>}
              </button>
            ))}
          </div>
        )}
        {!phone && (
          <p className={styles.count} aria-live="polite" data-wallet-count>
            {pad(at + 1)} <small>/ {pad(list.length)} · {current.name}</small>
          </p>
        )}
        {!phone && extra}
      </div>

      <div
        ref={fanRef}
        className={styles.fan}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Credential chips. Left and right arrows move, Enter flips."
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onDrag}
        onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; swallow.current = false }}
        onLostPointerCapture={(e) => { if (e.target === e.currentTarget) drag.current = null }}
        onClickCapture={(e) => {
          if (!swallow.current) return
          swallow.current = false
          e.stopPropagation()
          e.preventDefault()
        }}
        data-wallet-fan
      >
        {list.map((c, i) => {
          const d = i - at
          const a = Math.abs(d)
          const here = i === at
          const visibleSide = !here && a <= 2
          const on = here && flipped
          return (
            <div
              key={c.name}
              className={`${styles.card} ${c.kind === 'course-badge' ? styles.badge : ''}`}
              style={{ '--d': d, '--a': a, '--i': i, '--k': Math.min(dealRank[i], DEAL_RANK_MAX), zIndex: 50 - a } as CSSProperties}
              data-a={Math.min(a, 3)}
              data-side={visibleSide ? (d < 0 ? 'left' : 'right') : undefined}
              data-flipped={on ? '' : undefined}
              data-turn={here && turn ? turn : undefined}
              data-lead={here && lead?.to === i ? (lead.dir > 0 ? 'next' : 'prev') : undefined}
              data-wallet-card
              aria-hidden={!here}
              inert={!here && !visibleSide}
              onPointerMove={here ? onMove : undefined}
              onPointerLeave={here ? resetTilt : undefined}
            >
              <span className={styles.shadow} aria-hidden="true" />
              <div className={styles.inner} data-wallet-inner>
                <button
                  type="button"
                  className={`${styles.face} ${styles.front}`}
                  data-cp-chamfer={design === 'classic' ? 'frame' : undefined}
                  inert={on}
                  tabIndex={here ? 0 : -1}
                  aria-pressed={here ? on : undefined}
                  aria-label={here ? undefined : `Select ${c.name}`}
                  data-wallet-front
                  onClick={here ? flip : () => go(i)}
                >
                  {c.image ? (
                    <img className={styles.art} src={c.image} alt="" width={92} height={92} loading={near ? "eager" : "lazy"} decoding="async" data-wallet-image />
                  ) : c.motif === 'database' ? (
                    <svg className={styles.glyph} viewBox="0 0 72 72" width="92" height="92" aria-hidden="true" focusable="false" data-wallet-glyph>
                      <polygon points="18,4 54,4 70,36 54,68 18,68 2,36" fill="none" stroke="currentColor" strokeWidth="2" />
                      <ellipse cx="36" cy="24" rx="14" ry="5" fill="none" stroke="currentColor" strokeWidth="2" />
                      <path d="M22 24v24c0 3 6 5 14 5s14-2 14-5V24M22 36c0 3 6 5 14 5s14-2 14-5" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <span className={styles.mark} aria-hidden="true" data-wallet-glyph>{c.issuerMark}</span>
                  )}
                  <span className={styles.title}>{c.name}</span>
                  <span className={styles.meta}>{c.issuer} · {when(c.issued)}</span>
                  <span className={styles.foot}>
                    <span className={styles.kind} data-wallet-kind>{c.kind === 'certification' ? 'CERT' : 'BADGE'}<span className="visually-hidden"> ({KIND_ONE[c.kind]})</span></span>
                    <span className={styles.cueIcon} aria-hidden="true" data-wallet-cue>⟲</span>
                  </span>
                  {design === 'classic' && <span className={styles.sheen} aria-hidden="true" data-wallet-sheen />}
                  {design === 'classic' && here && lead?.to === i && lead.flash && (
                    <span className={styles.fx} aria-hidden="true" data-wallet-fx>
                      <i /><i /><i /><i /><b />
                    </span>
                  )}
                </button>
                <div
                  className={`${styles.face} ${styles.back}`}
                  data-cp-chamfer={design === 'classic' ? 'frame' : undefined}
                  inert={!on}
                  tabIndex={-1}
                  role="group"
                  aria-label={`Details: ${c.name}`}
                  data-wallet-back
                  onClick={(e) => {
                    // Only the empty space and the header flip it, so the ID and skills can be selected.
                    const t = e.target as HTMLElement
                    if ((t === e.currentTarget || t.closest('[data-wallet-top]')) && !window.getSelection()?.toString()) flip()
                  }}
                >
                  <div className={styles.chiptop} data-wallet-top>
                    <span>Details</span>
                    <span>{c.kind === 'certification' ? 'Cert' : 'Badge'}</span>
                  </div>
                  <p className={`${styles.title} ${styles.small}`}>{c.name}</p>
                  <dl className={styles.dl}>
                    <dt>Issuer</dt><dd>{c.issuer}</dd>
                    <dt>Issued</dt><dd className={styles.mono}>{when(c.issued)}</dd>
                    {c.expires && (<><dt>Expires</dt><dd className={styles.mono}>{when(c.expires)}</dd></>)}
                    {c.credentialId && (<><dt>ID</dt><dd className={styles.mono}>{c.credentialId}</dd></>)}
                    <dt>Kind</dt><dd>{c.kind === 'certification' ? 'Certification' : 'Course badge, not an exam certification'}</dd>
                  </dl>
                  <div className={styles.skillsWrap}>
                    {c.skills.map((s) => (<span key={s} className={styles.skill}>{s}</span>))}
                  </div>
                  {c.verificationUrl ? (
                    <a className={styles.verify} href={c.verificationUrl} target="_blank" rel="noopener noreferrer" data-wallet-verify {...cpHooks(design, 'control')}>
                      Verify at {host(c.verificationUrl)}<span aria-hidden="true"> ↗</span>
                      <span className="visually-hidden"> for {c.name} (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className={styles.nolink}>No public verification page listed</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {phone ? (
        <div className={styles.stepper} role="group" aria-label="Browse credentials">
          <button type="button" className={styles.stepBtn} onClick={() => go(at - 1)}>Previous</button>
          <p className={styles.count} aria-live="polite" data-wallet-count>
            {pad(at + 1)} / {pad(list.length)}<span className="visually-hidden"> · {current.name}</span>
          </p>
          <button type="button" className={styles.stepBtn} onClick={() => go(at + 1)}>Next</button>
        </div>
      ) : (
        <div className={styles.strip} role="group" aria-label="Jump to credential">
          {list.map((c, i) => (
            <button
              key={c.name}
              type="button"
              className={`${styles.tick} ${c.kind === 'course-badge' ? styles.tickBadge : ''}`}
              aria-label={c.name}
              aria-current={i === at ? 'true' : undefined}
              data-wallet-tick
              onClick={() => go(i)}
            >
              <i />
            </button>
          ))}
        </div>
      )}
      <p className={styles.help} data-wallet-help>
        {phone ? 'Swipe to browse. Tap the card for details.' : 'Swipe or click the side chips · ← → move · Enter flips · Esc back'}
      </p>
      {phone && extra}
    </div>
  )
}
