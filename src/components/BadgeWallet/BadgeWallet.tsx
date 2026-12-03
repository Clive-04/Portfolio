import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Certification, CredentialKind } from '../../content/types'
import styles from './BadgeWallet.module.css'

const KIND_LABEL: Record<CredentialKind, string> = { certification: 'Certifications', 'course-badge': 'Course badges' }
const KIND_ONE: Record<CredentialKind, string> = { certification: 'Certification', 'course-badge': 'Course badge' }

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
 * and kind as text; the back holds the dates, ID, skills and the real Verify link. Arrow keys, Home and End move through
 * the fan, Enter or Space flips the front chip, Esc flips back. A filter by kind (with counts), a counter and an index
 * strip keep 20+ credentials usable. Nothing moves on its own; reduced motion drops the 3D and swaps the faces.
 */
export function BadgeWallet({ items }: { items: Certification[] }) {
  const [kind, setKind] = useState<CredentialKind | 'all'>('all')
  const [cur, setCur] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const fanRef = useRef<HTMLDivElement>(null)
  // Where focus goes once the next render has made the target reachable (the faces are inert until then).
  const focusNext = useRef<string | null>(null)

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

  if (list.length === 0) return null

  const go = (i: number) => {
    setCur((i + list.length) % list.length)
    setFlipped(false)
  }
  const flip = () => {
    const on = !flipped
    // A chip without a Verify link has nothing to land on, so focus goes to its Flip back button.
    focusNext.current = !on ? '[data-wallet-front] [data-wallet-flip]' : list[at].verificationUrl ? '[data-wallet-verify]' : '[data-wallet-back] [data-wallet-flip]'
    setFlipped(on)
  }
  const pick = (k: CredentialKind | 'all') => {
    setKind(k)
    setCur(0)
    setFlipped(false)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step) {
      e.preventDefault()
      go(at + step)
      fanRef.current?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      go(e.key === 'Home' ? 0 : list.length - 1)
      fanRef.current?.focus()
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === fanRef.current) {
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

  const count = (k: CredentialKind | 'all') => all.filter((c) => k === 'all' || c.kind === k).length
  const current = list[at]

  return (
    <div className={styles.wallet} data-wallet>
      <div className={styles.bar}>
        {kinds.length > 1 && (
          <div className={styles.filters} role="group" aria-label="Filter by kind">
            {(['all', ...kinds] as const).map((k) => (
              <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} data-wallet-filter onClick={() => pick(k)}>
                {k === 'all' ? 'All' : KIND_LABEL[k]} · {count(k)}
              </button>
            ))}
          </div>
        )}
        <span className={styles.grow} />
        <p className={styles.count} aria-live="polite" data-wallet-count>
          {pad(at + 1)} <small>/ {pad(list.length)} · {current.name}</small>
        </p>
      </div>

      <div
        ref={fanRef}
        className={styles.fan}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Credential chips. Left and right arrows move, Enter flips."
        onKeyDown={onKey}
        data-wallet-fan
      >
        {list.map((c, i) => {
          const d = i - at
          const a = Math.abs(d)
          const here = i === at
          const on = here && flipped
          return (
            <div
              key={c.name}
              className={`${styles.card} ${c.kind === 'course-badge' ? styles.badge : ''}`}
              style={{ '--d': d, '--a': a, zIndex: 50 - a } as CSSProperties}
              data-a={Math.min(a, 3)}
              data-flipped={on ? '' : undefined}
              data-wallet-card
              aria-hidden={!here}
              inert={!here}
              onPointerMove={onMove}
              onClick={(e) => { if (!here && !(e.target as HTMLElement).closest('a')) go(i) }}
            >
              <div className={styles.inner} data-wallet-inner>
                <div className={`${styles.face} ${styles.front}`} inert={on} data-wallet-front>
                  <div className={styles.chiptop}>
                    <span>Credential {pad(i + 1)}</span>
                    <span className={styles.pads} aria-hidden="true"><i /><i /><i /><i /></span>
                  </div>
                  <span className={styles.mark} aria-hidden="true">{c.issuerMark}</span>
                  <p className={styles.title}>{c.name}</p>
                  <span className={styles.meta}>{c.issuer} · {when(c.issued)}</span>
                  <span className={styles.kind} data-wallet-kind>{KIND_ONE[c.kind]}</span>
                  <button type="button" className={styles.flipbtn} data-wallet-flip onClick={() => (here ? flip() : go(i))}>
                    Flip<span aria-hidden="true"> ⟲</span>
                    <span className="visually-hidden"> {c.name} to see details</span>
                  </button>
                </div>
                <div className={`${styles.face} ${styles.back}`} inert={!on} data-wallet-back>
                  <div className={styles.chiptop}>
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
                    <a className={styles.verify} href={c.verificationUrl} target="_blank" rel="noopener noreferrer" data-wallet-verify>
                      Verify at {host(c.verificationUrl)}<span aria-hidden="true"> ↗</span>
                      <span className="visually-hidden"> for {c.name} (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className={styles.nolink}>No public verification page listed</span>
                  )}
                  <button type="button" className={`${styles.flipbtn} ${styles.flipback}`} data-wallet-flip onClick={flip}>
                    Flip back<span aria-hidden="true"> ⟲</span>
                    <span className="visually-hidden"> to the front of {c.name}</span>
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className={styles.nav}>
        <button type="button" className={styles.btn} data-wallet-step onClick={() => go(at - 1)}>
          <span aria-hidden="true">◂ </span>Prev<span className="visually-hidden">ious credential</span>
        </button>
        <button type="button" className={`${styles.btn} ${styles.primary}`} data-wallet-flip-current onClick={flip}>
          {flipped ? 'Show front' : 'Flip chip'}
        </button>
        <button type="button" className={styles.btn} data-wallet-step onClick={() => go(at + 1)}>
          Next<span className="visually-hidden"> credential</span><span aria-hidden="true"> ▸</span>
        </button>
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
      <p className={styles.help}>← → move · Enter or Space flips · Home and End jump · Esc flips back</p>
    </div>
  )
}
