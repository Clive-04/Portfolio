import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Certification, CredentialKind } from '../../content/types'
import { cpHooks } from '../../lib/cpHooks'
import { useEntrance } from '../../lib/useEntrance'
import { usePreferences } from '../../lib/usePreferences'
import styles from './BadgeWallet.module.css'

const KIND_LABEL: Record<CredentialKind, string> = { certification: 'Certifications', 'course-badge': 'Course badges' }
const KIND_ONE: Record<CredentialKind, string> = { certification: 'Certification', 'course-badge': 'Course badge' }

/** The middle chip, so the fan spreads to both sides. */
const middle = (n: number) => Math.max(0, Math.floor((n - 1) / 2))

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

  if (list.length === 0) return null

  const go = (i: number) => {
    setCur((i + list.length) % list.length)
    setFlipped(false)
  }
  const flip = () => {
    const on = !flipped
    // A chip without a Verify link has nothing to land on, so focus goes to its back face.
    focusNext.current = !on ? '[data-wallet-front]' : list[at].verificationUrl ? '[data-wallet-verify]' : '[data-wallet-back]'
    setFlipped(on)
  }
  /** One step toward a neighbor; the ends do not wrap (there is no side button there either). */
  const step = (delta: number) => {
    const to = at + delta
    if (to >= 0 && to < list.length) go(to)
  }
  /** A side button that is about to vanish (the new chip is at an end) hands focus to the new front instead of dropping it. */
  const sideClick = (delta: number) => {
    const to = at + delta + delta
    if (to < 0 || to >= list.length) focusNext.current = '[data-wallet-front]'
    step(delta)
  }
  const pick = (k: CredentialKind | 'all') => {
    setKind(k)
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

  // The holo highlight follows a mouse only; touch and reduced motion hold still.
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--hx', `${Math.round(((e.clientX - r.left) / r.width) * 100)}%`)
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
              <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} data-wallet-filter onClick={() => pick(k)} {...cpHooks(design, 'control')}>
                {k === 'all' ? 'All' : KIND_LABEL[k]} · {count(k)}
              </button>
            ))}
          </div>
        )}
        {extra}
      </div>
      <p className={styles.count} aria-live="polite" data-wallet-count>
        {pad(at + 1)} <small>/ {pad(list.length)} · {current.name}</small>
      </p>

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
        {at > 0 && (
          <button type="button" className={`${styles.side} ${styles.prev}`} aria-label={`Previous: ${list[at - 1].name}`} data-wallet-side="prev" onClick={() => sideClick(-1)}>
            <span aria-hidden="true">◂</span>
          </button>
        )}
        {list.map((c, i) => {
          const d = i - at
          const a = Math.abs(d)
          const here = i === at
          const on = here && flipped
          return (
            <div
              key={c.name}
              className={`${styles.card} ${c.kind === 'course-badge' ? styles.badge : ''}`}
              style={{ '--d': d, '--a': a, '--i': i, zIndex: 50 - a } as CSSProperties}
              data-a={Math.min(a, 3)}
              data-flipped={on ? '' : undefined}
              data-wallet-card
              aria-hidden={!here}
              inert={!here}
              onPointerMove={onMove}
            >
              <div className={styles.inner} data-wallet-inner>
                <button
                  type="button"
                  className={`${styles.face} ${styles.front}`}
                  {...(design === 'classic' ? { 'data-cp-chamfer': '' } : {})}
                  inert={on}
                  aria-pressed={on}
                  data-wallet-front
                  onClick={flip}
                >
                  <span className={styles.chiptop}>
                    <span>Credential {pad(i + 1)}</span>
                    <span className={styles.pads} aria-hidden="true"><i /><i /><i /><i /></span>
                  </span>
                  {c.image ? (
                    <img className={styles.art} src={c.image} alt="" width={68} height={68} loading={near ? "eager" : "lazy"} decoding="async" data-wallet-image />
                  ) : c.motif === 'database' ? (
                    <svg className={styles.glyph} viewBox="0 0 72 72" width="68" height="68" aria-hidden="true" focusable="false" data-wallet-glyph>
                      <polygon points="18,4 54,4 70,36 54,68 18,68 2,36" fill="none" stroke="currentColor" strokeWidth="2" />
                      <ellipse cx="36" cy="24" rx="14" ry="5" fill="none" stroke="currentColor" strokeWidth="2" />
                      <path d="M22 24v24c0 3 6 5 14 5s14-2 14-5V24M22 36c0 3 6 5 14 5s14-2 14-5" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <span className={styles.mark} aria-hidden="true" data-wallet-glyph>{c.issuerMark}</span>
                  )}
                  <span className={styles.title}>{c.name}</span>
                  <span className={styles.meta}>{c.issuer} · {when(c.issued)}</span>
                  <span className={styles.kind} data-wallet-kind>{KIND_ONE[c.kind]}</span>
                  <span className={styles.cue} aria-hidden="true" data-wallet-cue>Flip for details ⟲</span>
                </button>
                <div
                  className={`${styles.face} ${styles.back}`}
                  {...(design === 'classic' ? { 'data-cp-chamfer': '' } : {})}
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
                  <div>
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
        {at < list.length - 1 && (
          <button type="button" className={`${styles.side} ${styles.next}`} aria-label={`Next: ${list[at + 1].name}`} data-wallet-side="next" onClick={() => sideClick(1)}>
            <span aria-hidden="true">▸</span>
          </button>
        )}
      </div>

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
      <p className={styles.help} data-wallet-help>Swipe or click the side chips · ← → move · Enter flips · Esc back</p>
    </div>
  )
}
