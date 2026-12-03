/**
 * The personnel data tape's entries (shard reader v2 spec V8): education, organizations and "now"
 * from the profile, plus one small tick per dated credential. Everything is read from content.
 */
import type { Certification, Profile } from '../content/types.ts'

export type TapeKind = 'education' | 'org' | 'now' | 'cert-tick'

export interface TapeEntry {
  kind: TapeKind
  /** ISO date or a bare year; empty for "now", which always sorts last. */
  date: string
  label: string
  /** A second line for the readout (program and years, years in an organization, focus areas). */
  detail?: string
  href?: string
}

const YEAR = /\d{4}/

export function tapeEntries(profile: Profile, certifications: Certification[]): TapeEntry[] {
  const dated: TapeEntry[] = []
  const { school, program, years } = profile.education
  dated.push({ kind: 'education', date: years.match(YEAR)?.[0] ?? '', label: school, detail: `${program} · ${years}` })
  for (const text of profile.affiliations) {
    const m = text.match(/^(.*?)\s*\((.*)\)\s*$/)
    const label = m ? m[1] : text
    dated.push({ kind: 'org', date: (m?.[2] ?? text).match(YEAR)?.[0] ?? '', label, detail: m?.[2] })
  }
  for (const c of certifications) {
    if (c.published === false || !c.issued) continue
    dated.push({ kind: 'cert-tick', date: c.issued, label: c.name, detail: c.issuer, href: '#certifications' })
  }
  // Stable: equal dates keep their content order.
  // An undated entry sorts after the dated ones (still before "now"), never first.
  const key = (e: TapeEntry) => e.date || '￿'
  dated.sort((a, b) => key(a).localeCompare(key(b)))
  return [...dated, { kind: 'now', date: '', label: profile.lookingFor, detail: profile.focus.join(' · ') }]
}
