import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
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

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Same ease-out as the playhead's CSS curve, close enough for the phone strip to travel with it. */
const easeOut = (t: number) => 1 - (1 - t) ** 4
const GLIDE_MS = 280

/**
 * Personnel data tape (shard reader v2 spec V8): education, organizations and "now" as marks on a tape,
 * scrubbed with the slider, arrow keys or the marks. Credentials are small ticks that link to #certifications.
 * Cyberpunk only (CSS is scoped to it). Dragging the slider moves the playhead 1:1 with the pointer; on release,
 * and for keys and mark clicks, it glides (transform only) to the entry. Reduced motion jumps.
 */
export function DataTape() {
  const all = useMemo(() => tapeEntries(profile, certifications), [])
  // Evenly spaced slots (ticks included) so every target keeps room for a 44 px tap on a phone.
  const mains = useMemo(() => all.map((e, slot) => ({ e, slot })).filter((x) => x.e.kind !== 'cert-tick'), [all])
  const last = mains.length - 1
  const [idx, setIdx] = useState(0)
  // While a drag is held: the slider's continuous position (0 to last). Otherwise null.
  const [drag, setDrag] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLDListElement>(null)
  const moved = useRef(false)
  const tween = useRef(0)
  // The slider's aria-valuetext already announces its own moves; the readout speaks only for mark clicks.
  const [viaMark, setViaMark] = useState(false)

  const pos = drag ?? idx
  const shown = Math.min(last, Math.max(0, Math.round(pos)))
  const cur = mains[shown]
  // The playhead's fraction along the strip, interpolated between the entries either side of `pos`.
  const lo = Math.min(last, Math.floor(pos))
  const hi = Math.min(last, lo + 1)
  const slotAt = mains[lo].slot + (mains[hi].slot - mains[lo].slot) * (pos - lo)
  const head = (slotAt + 0.5) / all.length
  const pct = (slot: number) => `${((slot + 0.5) / all.length) * 100}%`

  // Keep the playhead in view inside a scrolled phone strip: follow a drag at once, tween to a settled entry.
  useEffect(() => {
    const box = scroller.current
    if (!moved.current || !box) return
    const to = Math.max(0, head * box.scrollWidth - box.clientWidth / 2)
    cancelAnimationFrame(tween.current)
    if (drag !== null || reduced()) {
      box.scrollLeft = to
      return
    }
    const from = box.scrollLeft
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / GLIDE_MS)
      box.scrollLeft = from + (to - from) * easeOut(t)
      if (t < 1) tween.current = requestAnimationFrame(step)
    }
    tween.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(tween.current)
  }, [head, drag])

  // The readout cross-fades as the shown entry changes (no remount, so no flash).
  useEffect(() => {
    if (!moved.current || reduced()) return
    readout.current?.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
  }, [shown])

  const go = (i: number, fromMark = false) => {
    moved.current = true
    setViaMark(fromMark)
    setIdx(Math.min(last, Math.max(0, i)))
    setDrag(null)
  }
  const release = () => drag !== null && go(Math.round(drag))
  // Keys step one entry at a time (a continuous slider would otherwise step by fractions).
  const onKeyDown = (ev: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[ev.key]
    const to = ev.key === 'Home' ? 0 : ev.key === 'End' ? last : step === undefined ? null : idx + step
    if (to === null) return
    ev.preventDefault()
    go(to)
  }
  const valueText = cur.e.kind === 'now' ? `Now: ${cur.e.label}` : `${KIND_LABEL[cur.e.kind]}, ${when(cur.e)}: ${cur.e.label}`

  return (
    <div className={styles.tape} data-tape>
      <p className={styles.hint}>Scrub the tape with the slider, the arrow keys or the marks. Short ticks under the line are credentials. The tape is not to scale.</p>
      <div className={styles.scroller} ref={scroller}>
        <div className={styles.strip} style={{ '--slots': all.length, '--head': head } as CSSProperties}>
          <span className={styles.head} data-tape-head data-dragging={drag !== null ? '' : undefined} aria-hidden="true" />
          {mains.map((m, i) => (
            <button
              key={m.slot}
              type="button"
              className={styles.mark}
              data-tape-mark
              data-kind={m.e.kind}
              style={{ left: pct(m.slot) }}
              aria-label={`${when(m.e)}: ${m.e.label}`}
              aria-current={i === shown ? 'true' : undefined}
              onClick={() => go(i, true)}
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
          max={last}
          step="any"
          value={pos}
          aria-valuetext={valueText}
          onKeyDown={onKeyDown}
          onPointerDown={() => setDrag(idx)}
          onPointerUp={release}
          onPointerCancel={release}
          onChange={(ev) => {
            moved.current = true
            setViaMark(false)
            const v = Number(ev.target.value)
            // Held pointer: follow it. Anything else (an assistive tool setting a value): go to the nearest entry.
            if (drag !== null) setDrag(v)
            else go(Math.round(v))
          }}
        />
        <span className={styles.pos}>
          {String(shown + 1).padStart(2, '0')} / {String(mains.length).padStart(2, '0')}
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
      <dl ref={readout} className={styles.read} aria-live={viaMark ? 'polite' : 'off'} data-tape-read>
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
