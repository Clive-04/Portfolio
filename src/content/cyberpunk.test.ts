/**
 * Cyberpunk vocabulary (docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md,
 * decisions D1, D9, D12). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CYBER_PROFILE_TAG, cyberHeroActions, cyberStatus, nodeCode } from './cyberpunk.ts'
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

  it('names the two hero actions (interactions spec I7)', () => {
    assert.deepEqual(cyberHeroActions, { projects: 'Access completed gigs', resume: 'Extract personnel shard' })
  })
})
