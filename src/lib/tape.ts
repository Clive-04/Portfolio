/**
 * The Personnel shard's entries (shard reader v2 spec V20): education, organizations and "now"
 * from the profile, plus one small tick per dated credential. Everything is read from content,
 * and parsed here once so the component never splits strings.
 */
import type { Certification, Profile } from '../content/types.ts'

export type TapeKind = 'education' | 'org' | 'now' | 'cert-tick'

export interface TapeEntry {
  kind: TapeKind
  /** ISO date or a bare year; empty for "now", which always sorts last. */
  date: string
  /** The card title: school, organization, what Clive is looking for, or the credential name. */
  label: string
  /** The muted line under it: program, role, focus areas, or the issuer. */
  detail?: string
  /** The card's date span as written in content ("2023 – present"); records only. */
  span?: string
}

const YEAR = /\d{4}/

export function tapeEntries(profile: Profile, certifications: Certification[]): TapeEntry[] {
  const dated: TapeEntry[] = []
  const { school, program, years } = profile.education
  dated.push({ kind: 'education', date: years.match(YEAR)?.[0] ?? '', label: school, detail: program, span: years })
  for (const text of profile.affiliations) {
    // Content format: "Role, Organization (years)". Only the first ", " splits, so an organization may hold commas.
    const m = text.match(/^(.*?)\s*\((.*)\)\s*$/)
    const name = m ? m[1] : text
    const cut = name.indexOf(', ')
    const [role, org] = cut < 0 ? [undefined, name] : [name.slice(0, cut), name.slice(cut + 2)]
    dated.push({ kind: 'org', date: (m?.[2] ?? text).match(YEAR)?.[0] ?? '', label: org, detail: role, span: m?.[2] })
  }
  for (const c of certifications) {
    if (c.published === false || !c.issued) continue
    dated.push({ kind: 'cert-tick', date: c.issued, label: c.name, detail: c.issuer })
  }
  // Stable: equal dates keep their content order.
  // An undated entry sorts after the dated ones (still before "now"), never first.
  const key = (e: TapeEntry) => e.date || '￿'
  dated.sort((a, b) => key(a).localeCompare(key(b)))
  return [...dated, { kind: 'now', date: '', label: profile.lookingFor, detail: profile.focus.join(' · '), span: 'Now' }]
}
