import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { certifications } from '../../content/certifications'
import { personnelLegend } from '../../content/cyberpunk'
import { profile } from '../../content/profile'
import { decodeFrame } from '../../lib/decode'
import { byTime, igniteDelay } from '../../lib/scanner'
import { tapeEntries, type TapeEntry } from '../../lib/tape'
import { useEntrance } from '../../lib/useEntrance'
import styles from './PersonnelShard.module.css'

/** A bare year counts as January 1; an ISO date as itself. "Now" and unreadable dates have no time. */
const time = (e: TapeEntry) => {
  const t = e.date ? Date.parse(e.date.length <= 4 ? `${e.date}-01-01` : e.date) : NaN
  return Number.isFinite(t) ? t : null
}

const YEAR_DECODE_MS = 180

function buildTimeline() {
  const all = tapeEntries(profile, certifications)
  const records = all.filter((e) => e.kind !== 'cert-tick')
  const tickTimes = all.filter((e) => e.kind === 'cert-tick').map(time).filter((t): t is number => t !== null)
  const recordTimes = records.map(time).filter((t): t is number => t !== null)
  const times = [...recordTimes, ...tickTimes]
  if (times.length === 0) return { records, tickTimes, marks: [], years: [], cardDelays: records.map(() => igniteDelay(0)) }
  const first = new Date(Math.min(...times)).getUTCFullYear()
  const last = new Date(Math.max(...times)).getUTCFullYear() + 1
  const from = Date.UTC(first, 0, 1)
  const to = Date.UTC(last, 0, 1)
  const pct = (t: number) => 3 + (94 * (t - from)) / (to - from)
  // Ticks that would overlap an earlier mark step up into the next free lane above the line (a diamond takes two).
  // shortcut: gaps are in % of the line, so on a phone-width line close ticks can still touch; fine at desktop widths.
  const placed: { x: number; main: boolean; lanes: number[]; recordIndex: number | null }[] = []
  const cardDelays: number[] = []
  records.forEach((r, idx) => {
    const t = time(r)
    if (t !== null) {
      const p = pct(t)
      placed.push({ x: p, main: true, lanes: [0, 1], recordIndex: idx })
      cardDelays.push(igniteDelay(p))
    } else {
      cardDelays.push(igniteDelay(100))
    }
  })
  for (const t of tickTimes) {
    let p = pct(t)
    // Keep every credential tick on the horizontal timeline line; nudge slightly along X if two share a date.
    while (placed.some((m) => Math.abs(m.x - p) < 1.15)) {
      p = Math.min(96.5, p + 1.25)
    }
    placed.push({ x: p, main: false, lanes: [0], recordIndex: null })
  }
  const marks = byTime(placed).map((m) => ({
    x: `${m.x.toFixed(2)}%`,
    main: m.main,
    lift: 0,
    delay: igniteDelay(m.x),
    recordIndex: m.recordIndex,
  }))
  const years = Array.from({ length: last - first + 1 }, (_, i) => {
    const p = pct(Date.UTC(first + i, 0, 1))
    return { y: first + i, x: `${p.toFixed(2)}%`, delay: igniteDelay(p) }
  })
  return { records, tickTimes, marks, years, cardDelays }
}

const TIMELINE = buildTimeline()

/**
 * Personnel shard (shard reader v2 spec V20 + FUI v6 spec 7.6): a decorative dated line with a
 * scanner-head sweep, chronological mark ignition, year decode, and chamfered hardware cards.
 * Cyberpunk only (CSS is scoped to it). Entrance once per load; reduced motion shows the final state.
 */
export function PersonnelShard() {
  const root = useRef<HTMLDivElement>(null)
  const yearRefs = useRef<(HTMLSpanElement | null)[]>([])
  const phase = useEntrance(root)
  const [litRecord, setLitRecord] = useState<number | null>(null)
  const { records, tickTimes, marks, years, cardDelays } = TIMELINE

  // Decode year labels directly into DOM refs during 'go' so React never re-renders per frame.
  useEffect(() => {
    if (phase !== 'go' || years.length === 0 || window.matchMedia('(forced-colors: active)').matches) return
    const nodes = yearRefs.current
    let raf = 0
    const start = performance.now()
    const settleAll = () => {
      years.forEach(({ y }, i) => {
        const el = nodes[i]
        if (el) el.textContent = String(y)
      })
    }
    const maxEnd = Math.max(...years.map((y) => y.delay)) + YEAR_DECODE_MS
    const safety = window.setTimeout(settleAll, maxEnd + 80)
    const step = (now: number) => {
      const elapsed = now - start
      let active = false
      years.forEach(({ y, delay }, i) => {
        const el = nodes[i]
        if (!el) return
        const text = String(y)
        if (elapsed < delay) {
          active = true
        } else if (elapsed < delay + YEAR_DECODE_MS) {
          el.textContent = decodeFrame(text, (elapsed - delay) / YEAR_DECODE_MS)
          active = true
        } else {
          el.textContent = text
        }
      })
      if (active) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      window.clearTimeout(safety)
      cancelAnimationFrame(raf)
      settleAll()
    }
  }, [phase, years])

  return (
    <div ref={root} className={styles.shard} data-personnel data-phase={phase}>
      {marks.length > 0 && (
        <div className={styles.strip} aria-hidden="true" data-personnel-strip data-cp-chamfer="frame">
          <i className={styles.line} />
          <span className={styles.scanTrack} aria-hidden="true">
            <i className={styles.scanner} data-scanner />
          </span>
          {marks.map((m, i) => (
            <i
              key={i}
              className={m.main ? `${styles.mark} ${styles.main}` : styles.mark}
              data-mark={m.main ? 'record' : 'credential'}
              data-lit={m.recordIndex !== null && litRecord === m.recordIndex ? 'true' : undefined}
              style={{ '--x': m.x, '--lift': m.lift, '--delay': `${m.delay}ms`, '--i': i } as CSSProperties}
            />
          ))}
          {years.map(({ y, x, delay }, i) => (
            <span
              key={y}
              ref={(el) => {
                yearRefs.current[i] = el
              }}
              className={styles.year}
              data-year
              style={{ '--x': x, '--delay': `${delay}ms` } as CSSProperties}
            >
              {y}
            </span>
          ))}
        </div>
      )}
      <ol className={styles.cards}>
        {records.map((r, i) => {
          const isCurrent = r.kind === 'now'
          return (
            <li
              key={`${r.kind}|${r.date}|${r.label}`}
              className={styles.card}
              data-record
              data-cp-chamfer="frame"
              data-current={isCurrent ? 'true' : undefined}
              tabIndex={0}
              onPointerEnter={() => setLitRecord(i)}
              onPointerLeave={() => setLitRecord((cur) => (cur === i ? null : cur))}
              onFocus={() => setLitRecord(i)}
              onBlur={() => setLitRecord((cur) => (cur === i ? null : cur))}
              style={{ '--delay': `${cardDelays[i]}ms`, '--i': i } as CSSProperties}
            >
              <div className={styles.cardHead}>
                <span className={styles.span}>{r.span ?? r.date}</span>
                <span className={styles.cardMeta}>
                  {isCurrent && <span className={styles.activeTag}>ACTIVE</span>}
                  <span className={styles.recIdx} aria-hidden="true">
                    REC // {String(i + 1).padStart(2, '0')}
                  </span>
                </span>
              </div>
              <h3>{r.label}</h3>
              {r.detail && <p>{r.detail}</p>}
            </li>
          )
        })}
      </ol>
      {tickTimes.length > 0 && (
        <p className={styles.note}>
          {personnelLegend(tickTimes.length)}{' '}
          <a href="#certifications">Certifications</a>
        </p>
      )}
    </div>
  )
}
