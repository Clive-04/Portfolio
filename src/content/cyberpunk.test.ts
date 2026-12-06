/**
 * Cyberpunk vocabulary (docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md,
 * decisions D1, D9, D12). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CYBER_PROFILE_TAG, IDENTITY_DIRECTIVES, cyberStatus, nodeCode, personnelLegend } from './cyberpunk.ts'
import { published, stats } from './derived.ts'
import { projects } from './projects.ts'
import { sections, sectionCyber } from './sections.ts'

describe('Cyberpunk vocabulary', () => {
  it('names every section with the approved term', () => {
    assert.deepEqual(
      sections.map((s) => [s.id, s.cyber]),
      [
        ['about', 'Identity shard'],
        ['projects', 'Gig archive'],
        ['skills', 'Cyberware loadout'],
        ['resume', 'Personnel shard'],
        ['certifications', 'Verified credentials'],
        ['contact', 'Secure comms'],
      ],
    )
    assert.equal(sectionCyber('projects'), 'Gig archive')
  })

  it('keeps the short plain labels as anchors', () => {
    assert.deepEqual(
      sections.map((s) => s.label),
      ['About', 'Projects', 'Skills', 'Résumé', 'Certifications', 'Contact'],
    )
  })

  it('maps every project status to a themed word', () => {
    assert.deepEqual(cyberStatus, { completed: 'Contract closed', 'in-progress': 'Gig active', planned: 'Queued by fixer' })
  })

  it('formats node codes and the profile tag', () => {
    assert.equal(nodeCode(0), 'NODE 01')
    assert.equal(nodeCode(5), 'NODE 06')
    assert.equal(CYBER_PROFILE_TAG, 'CLV-04 // NETRUNNER PROFILE')
  })

  it('keeps Identity directives to exactly 3 lines of at most 7 words each', () => {
    assert.equal(IDENTITY_DIRECTIVES.length, 3)
    for (const line of IDENTITY_DIRECTIVES) {
      const words = line.trim().split(/\s+/).length
      assert.ok(words <= 7, `directive too long (${words} words): "${line}"`)
    }
  })

  it('keeps the Personnel legend to one line of at most 12 words', () => {
    const legend = personnelLegend(published.length)
    assert.ok(!legend.includes('\n'))
    const words = legend.trim().split(/\s+/).length
    assert.ok(words <= 12, `legend too long (${words} words): "${legend}"`)
    assert.ok(legend.includes(String(published.length)))
  })

  it('derives telemetry counts from content rather than literals', () => {
    const [projStat, credStat, liveStat] = stats
    assert.equal(projStat.value, projects.length)
    assert.equal(credStat.value, published.length)
    assert.equal(liveStat.value, projects.filter((p) => p.links.live).length)
  })
})
