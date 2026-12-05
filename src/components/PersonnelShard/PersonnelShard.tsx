import { useMemo, useRef, type CSSProperties } from 'react'
import { certifications } from '../../content/certifications'
import { profile } from '../../content/profile'
import { tapeEntries, type TapeEntry } from '../../lib/tape'
import { useEntrance } from '../../lib/useEntrance'
import styles from './PersonnelShard.module.css'

/** A bare year counts as January 1; an ISO date as itself. "Now" and unreadable dates have no time. */
const time = (e: TapeEntry) => {
  const t = e.date ? Date.parse(e.date.length <= 4 ? `${e.date}-01-01` : e.date) : NaN
  return Number.isFinite(t) ? t : null
}
const month = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/**
 * Personnel shard (shard reader v2 spec V20): a decorative dated line (a diamond per dated record, a small tick per
 * dated credential, positioned by real date) above one card per record, all read from content via tapeEntries.
 * Cyberpunk only (CSS is scoped to it). Entrance once per load; reduced motion shows the final state.
 */
export function PersonnelShard() {
  const root = useRef<HTMLDivElement>(null)
  const phase = useEntrance(root)
  const { records, tickTimes, marks, years } = useMemo(() => {
    const all = tapeEntries(profile, certifications)
    const records = all.filter((e) => e.kind !== 'cert-tick')
    const tickTimes = all.filter((e) => e.kind === 'cert-tick').map(time).filter((t): t is number => t !== null)
    const recordTimes = records.map(time).filter((t): t is number => t !== null)
    const times = [...recordTimes, ...tickTimes]
    if (times.length === 0) return { records, tickTimes, marks: [], years: [] }
    const first = new Date(Math.min(...times)).getUTCFullYear()
    const last = new Date(Math.max(...times)).getUTCFullYear() + 1
    const from = Date.UTC(first, 0, 1)
    const to = Date.UTC(last, 0, 1)
    const pct = (t: number) => 3 + (94 * (t - from)) / (to - from)
    // Ticks that would overlap an earlier mark step up into the next free lane above the line (a diamond takes two).
    // shortcut: gaps are in % of the line, so on a phone-width line close ticks can still touch; fine at desktop widths.
    const placed = recordTimes.map((t) => ({ p: pct(t), main: true, lanes: [0, 1] }))
    for (const t of tickTimes) {
      const p = pct(t)
      const used = placed.filter((m) => Math.abs(m.p - p) < (m.main ? 2 : 1.2)).flatMap((m) => m.lanes)
      let lane = 0
      while (used.includes(lane)) lane++
      placed.push({ p, main: false, lanes: [lane] })
    }
    return {
      records,
      tickTimes,
      marks: placed.map((m) => ({ x: `${m.p.toFixed(2)}%`, main: m.main, lift: m.main ? 0 : m.lanes[0] })),
      years: Array.from({ length: last - first + 1 }, (_, i) => ({ y: first + i, x: `${pct(Date.UTC(first + i, 0, 1)).toFixed(2)}%` })),
    }
  }, [])

  return (
    <div ref={root} className={styles.shard} data-personnel data-phase={phase}>
      {marks.length > 0 && (
        <div className={styles.strip} aria-hidden="true" data-personnel-strip>
          <i className={styles.line} />
          {marks.map((m, i) => (
            <i key={i} className={m.main ? `${styles.mark} ${styles.main}` : styles.mark} data-mark={m.main ? 'record' : 'credential'} style={{ '--x': m.x, '--lift': m.lift, '--i': i } as CSSProperties} />
          ))}
          {years.map(({ y, x }) => (
            <span key={y} className={styles.year} data-year style={{ '--x': x } as CSSProperties}>
              {y}
            </span>
          ))}
        </div>
      )}
      <ol className={styles.cards}>
        {records.map((r, i) => (
          <li key={`${r.kind}|${r.date}|${r.label}`} className={styles.card} data-record style={{ '--i': i } as CSSProperties}>
            <span className={styles.span}>{r.span ?? r.date}</span>
            <h3>{r.label}</h3>
            {r.detail && <p>{r.detail}</p>}
          </li>
        ))}
      </ol>
      {tickTimes.length > 0 && (
        <p className={styles.note}>
          The small ticks on the line are the {tickTimes.length} {tickTimes.length === 1 ? 'credential' : 'credentials'}, dated from {month(Math.min(...tickTimes))} to {month(Math.max(...tickTimes))}.{' '}
          <a href="#certifications">See them in Certifications</a>
        </p>
      )}
    </div>
  )
}
