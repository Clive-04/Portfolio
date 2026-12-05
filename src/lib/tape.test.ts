/** Personnel shard entries (shard reader v2 spec V20). Run with `npm test`. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { certifications } from '../content/certifications.ts'
import { profile } from '../content/profile.ts'
import type { Certification } from '../content/types.ts'
import { tapeEntries } from './tape.ts'

const cert = (name: string, issued?: string, published = true): Certification => ({
  name, issuer: 'X', issuerMark: 'X', kind: 'certification', issued, skills: [], published,
})

describe('tapeEntries', () => {
  const entries = tapeEntries(profile, certifications)

  it('sorts by date and puts "now" last', () => {
    const dated = entries.filter((e) => e.kind !== 'now')
    assert.deepEqual(dated.map((e) => e.date), [...dated.map((e) => e.date)].sort())
    assert.equal(entries.at(-1)?.kind, 'now')
    assert.equal(entries.filter((e) => e.kind === 'now').length, 1)
  })

  it('starts with education and holds the organization', () => {
    assert.equal(entries[0].kind, 'education')
    assert.equal(entries[0].label, profile.education.school)
    assert.equal(entries[0].detail, profile.education.program)
    assert.equal(entries[0].span, profile.education.years)
    assert.ok(entries.some((e) => e.kind === 'org' && profile.affiliations[0].includes(e.label)))
  })

  it('splits an affiliation into role and organization on the first ", " only', () => {
    const orgs = (list: string[]) => tapeEntries({ ...profile, affiliations: list }, []).filter((e) => e.kind === 'org')
    assert.deepEqual(orgs(['Lead, Acme, Inc. (2024 – 2025)']).map((e) => [e.detail, e.label, e.span, e.date]), [['Lead', 'Acme, Inc.', '2024 – 2025', '2024']])
    assert.deepEqual(orgs(['Acme Club (2024)']).map((e) => [e.detail, e.label]), [[undefined, 'Acme Club']])
    assert.deepEqual(orgs(['Acme Club']).map((e) => [e.label, e.span, e.date]), [['Acme Club', undefined, '']])
  })

  it('makes one tick per dated, published credential', () => {
    const ticks = entries.filter((e) => e.kind === 'cert-tick')
    const expected = certifications.filter((c) => c.published !== false && c.issued)
    assert.equal(ticks.length, expected.length)
    assert.ok(ticks.length > 0 && ticks.every((t) => t.span === undefined))
  })

  it('skips unpublished and undated credentials', () => {
    const out = tapeEntries(profile, [cert('A', '2025-01-01'), cert('B', undefined), cert('C', '2025-02-01', false)])
    assert.deepEqual(out.filter((e) => e.kind === 'cert-tick').map((e) => e.label), ['A'])
  })
})

describe('tapeEntries with an undated entry', () => {
  it('sorts it after the dated ones and before "now", never first', () => {
    const odd = { ...profile, education: { ...profile.education, years: 'ongoing' } }
    const out = tapeEntries(odd, [cert('A', '2025-01-01')])
    assert.equal(out.at(-1)?.kind, 'now')
    assert.equal(out.at(-2)?.kind, 'education')
    assert.equal(out.at(-2)?.date, '')
    assert.notEqual(out[0].kind, 'education')
  })
})
