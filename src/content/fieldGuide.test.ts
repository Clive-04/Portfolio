import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { explored, FIELD_SECTIONS, legacyHash, questLabels } from './fieldGuide.ts'
import { projects } from './projects.ts'

describe('field guide content', () => {
  it('labels every project as a quest', () => {
    for (const p of projects) assert.ok(questLabels[p.slug], p.slug)
  })
  it('lists the eight areas in route order', () => {
    assert.deepEqual(FIELD_SECTIONS.map((s) => s.id), ['route', 'trainer', 'skills', 'creds', 'quests', 'notes', 'evolution', 'encounter'])
  })
  it('turns scroll into an explored percentage', () => {
    assert.equal(explored(0, 1000), 0)
    assert.equal(explored(1000, 1000), 100)
    assert.equal(explored(500, 0), 100)
    assert.equal(explored(-20, 1000), 0)
  })
  it('maps the old section links to the new areas', () => {
    assert.equal(legacyHash('#projects'), '#quests')
    assert.equal(legacyHash('#about'), '#trainer')
    assert.equal(legacyHash('#skills'), null)
  })
})

describe('skill emblems', () => {
  it('abbreviates a skill name to two letters', async () => {
    const { abbr } = await import('./fieldGuide.ts')
    assert.equal(abbr('Python · FastAPI'), 'PF')
    assert.equal(abbr('React'), 'Re')
    assert.equal(abbr('HTML & CSS'), 'HC')
    assert.equal(abbr('git'), 'Gi')
  })
})

describe('passport stamps', () => {
  it('has a short label for every published credential', async () => {
    const { credShort } = await import('./fieldGuide.ts')
    const { published } = await import('./derived.ts')
    for (const c of published) assert.ok(credShort[c.name], c.name)
  })
})
