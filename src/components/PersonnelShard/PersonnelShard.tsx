import { useMemo, useRef, type CSSProperties } from 'react'
import { certifications } from '../../content/certifications'
import { profile } from '../../content/profile'
import { tapeEntries, type TapeEntry } from '../../lib/tape'
import { useEntrance } from '../../lib/useEntrance'
import styles from './PersonnelShard.module.css'

/** A bare year counts as January 1; an ISO date as itself. "Now" has no date. */
const time = (e: TapeEntry) => (e.date ? Date.parse(e.date.length <= 4 ? `${e.date}-01-01` : e.date) : null)
const month = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** One card's three lines, split from the shared entries: education "program · years", "Role, Organization (years)". */
function card(e: TapeEntry): { span: string; title: string; line: string } {
  if (e.kind === 'now') return { span: 'Now', title: e.label, line: e.detail ?? '' }
  if (e.kind === 'education') {
    const cut = (e.detail ?? '').lastIndexOf(' · ')
    return { span: e.detail?.slice(cut + 3) ?? e.date, title: e.label, line: cut < 0 ? '' : (e.detail ?? '').slice(0, cut) }
  }
  const cut = e.label.indexOf(', ')
  return { span: e.detail ?? e.date, title: cut < 0 ? e.label : e.label.slice(cut + 2), line: cut < 0 ? '' : e.label.slice(0, cut) }
}

/**
 * Personnel shard (shard reader v2 spec V20): a decorative dated line (a diamond per dated record, a small tick per
 * dated credential, positioned by real date) above one card per record, all read from content via tapeEntries.
 * Cyberpunk only (CSS is scoped to it). Entrance once per load; reduced motion shows the final state.
 */
export function PersonnelShard() {
  const root = useRef<HTMLDivElement>(null)
  const phase = useEntrance(root)
  const { records, ticks, years, from, to } = useMemo(() => {
    const all = tapeEntries(profile, certifications)
    const records = all.filter((e) => e.kind !== 'cert-tick')
    const ticks = all.filter((e) => e.kind === 'cert-tick')
    const times = all.map(time).filter((t): t is number => t !== null)
    const first = new Date(Math.min(...times)).getUTCFullYear()
    const last = new Date(Math.max(...times)).getUTCFullYear() + 1
    return {
      records,
      ticks,
      years: Array.from({ length: last - first + 1 }, (_, i) => first + i),
      from: Date.UTC(first, 0, 1),
      to: Date.UTC(last, 0, 1),
    }
  }, [])
  const x = (t: number) => `${(3 + (94 * (t - from)) / (to - from)).toFixed(2)}%`
  const tickTimes = ticks.map((t) => time(t) as number)
  const marks = [...records.filter((r) => time(r) !== null).map((r) => ({ at: time(r) as number, main: true })), ...tickTimes.map((at) => ({ at, main: false }))]

  return (
    <div ref={root} className={styles.shard} data-personnel data-phase={phase}>
      <div className={styles.strip} aria-hidden="true" data-personnel-strip>
        <i className={styles.line} />
        {marks.map((m, i) => (
          <i key={i} className={m.main ? `${styles.mark} ${styles.main}` : styles.mark} data-mark={m.main ? 'record' : 'credential'} style={{ '--x': x(m.at), '--i': i } as CSSProperties} />
        ))}
        {years.map((y) => (
          <span key={y} className={styles.year} data-year style={{ '--x': x(Date.UTC(y, 0, 1)) } as CSSProperties}>
            {y}
          </span>
        ))}
      </div>
      <ol className={styles.cards}>
        {records.map((r, i) => {
          const c = card(r)
          return (
            <li key={r.kind + r.label} className={styles.card} data-record style={{ '--i': i } as CSSProperties}>
              <span className={styles.span}>{c.span}</span>
              <h3>{c.title}</h3>
              {c.line && <p>{c.line}</p>}
            </li>
          )
        })}
      </ol>
      {ticks.length > 0 && (
        <p className={styles.note}>
          The small ticks on the line are the {ticks.length} {ticks.length === 1 ? 'credential' : 'credentials'}, dated from {month(Math.min(...tickTimes))} to {month(Math.max(...tickTimes))}.
        </p>
      )}
    </div>
  )
}
