import { useEffect, useMemo, useRef, useState } from 'react'
import { certifications } from '../../content/certifications'
import { profile } from '../../content/profile'
import { tapeEntries, type TapeEntry } from '../../lib/tape'
import styles from './DataTape.module.css'

const KIND_LABEL: Record<TapeEntry['kind'], string> = {
  education: 'Education',
  org: 'Organization',
  now: 'Now',
  'cert-tick': 'Credential',
}

/** "2025-02-10" → "Feb 10, 2025"; a bare year stays; "now" has no date. */
function when(e: TapeEntry): string {
  if (e.kind === 'now') return 'Now'
  if (!e.date) return 'Date not listed'
  if (e.date.length <= 4) return e.date
  return new Date(`${e.date}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

/**
 * Personnel data tape (shard reader v2 spec V8): education, organizations and "now" as marks on a tape,
 * scrubbed with the slider, arrow keys or the marks. Credentials are small ticks that link to #certifications.
 * Cyberpunk only (CSS is scoped to it). The playhead glides only when moved; reduced motion jumps.
 */
export function DataTape() {
  const all = useMemo(() => tapeEntries(profile, certifications), [])
  // Evenly spaced slots (ticks included) so every target keeps room for a 44 px tap on a phone.
  const mains = useMemo(() => all.map((e, slot) => ({ e, slot })).filter((x) => x.e.kind !== 'cert-tick'), [all])
  const [idx, setIdx] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  // The slider's aria-valuetext already announces its own moves; the readout speaks only for mark clicks.
  const [viaMark, setViaMark] = useState(false)
  const cur = mains[idx]
  const pct = (slot: number) => `${((slot + 0.5) / all.length) * 100}%`

  // After the reader moves the playhead, keep it in view inside a scrolled phone strip.
  useEffect(() => {
    const box = scroller.current
    if (!moved.current || !box) return
    const left = (cur.slot + 0.5) * (box.scrollWidth / all.length) - box.clientWidth / 2
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollTo({ left, behavior: still ? 'auto' : 'smooth' })
  }, [cur.slot, all.length])

  const go = (i: number) => {
    moved.current = true
    setIdx(i)
  }
  const valueText = cur.e.kind === 'now' ? `Now: ${cur.e.label}` : `${KIND_LABEL[cur.e.kind]}, ${when(cur.e)}: ${cur.e.label}`

  return (
    <div className={styles.tape} data-tape>
      <p className={styles.hint}>Scrub the tape with the slider, the arrow keys or the marks. Short ticks under the line are credentials. The tape is not to scale.</p>
        <div className={styles.scroller} ref={scroller}>
          <div className={styles.strip} style={{ '--slots': all.length } as React.CSSProperties}>
            <span className={styles.head} data-tape-head style={{ left: pct(cur.slot) }} aria-hidden="true" />
            {mains.map((m, i) => (
              <button
                key={m.slot}
                type="button"
                className={styles.mark}
                data-tape-mark
                data-kind={m.e.kind}
                style={{ left: pct(m.slot) }}
                aria-label={`${when(m.e)}: ${m.e.label}`}
                aria-current={i === idx ? 'true' : undefined}
                onClick={() => {
                  setViaMark(true)
                  go(i)
                }}
              >
                <i />
              </button>
            ))}
            {all.map((e, slot) =>
              e.kind === 'cert-tick' ? (
                <a
                  key={slot}
                  className={styles.tick}
                  data-tape-tick
                  style={{ left: pct(slot) }}
                  href={e.href}
                  aria-label={`${when(e)}: ${e.label}. See it in Certifications`}
                  title={e.label}
                >
                  <i />
                </a>
              ) : null,
            )}
          </div>
        </div>
      <div className={styles.scrub}>
        <label htmlFor="tape-scrub" className={styles.scrubLabel}>
          Scrub tape
        </label>
        <input
          id="tape-scrub"
          type="range"
          min={0}
          max={mains.length - 1}
          step={1}
          value={idx}
          aria-valuetext={valueText}
          onChange={(ev) => {
            setViaMark(false)
            go(Number(ev.target.value))
          }}
        />
        <span className={styles.pos}>
          {String(idx + 1).padStart(2, '0')} / {String(mains.length).padStart(2, '0')}
        </span>
      </div>
      <ul className={styles.summary} data-tape-summary>
        {mains.map(({ e }) => (
          <li key={e.kind + e.label}>
            <span>{e.kind === 'now' ? 'Now' : when(e)}</span> {e.label}
            {e.detail ? ` · ${e.detail}` : ''}
          </li>
        ))}
      </ul>
      <dl key={idx} className={styles.read} aria-live={viaMark ? 'polite' : 'off'} data-tape-read>
        <dt>Date</dt>
        <dd>{when(cur.e)}</dd>
        <dt>Entry</dt>
        <dd>{KIND_LABEL[cur.e.kind]}</dd>
        <dt>Record</dt>
        <dd className={styles.title}>{cur.e.label}</dd>
        {cur.e.detail && (
          <>
            <dt>Detail</dt>
            <dd>{cur.e.detail}</dd>
          </>
        )}
      </dl>
    </div>
  )
}
