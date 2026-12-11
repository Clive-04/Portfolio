import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { questFromSearch, questHref, statusLabel, trailSections } from './quest.ts'
import type { Project } from '../../content/types.ts'

const slugs = ['careertrack', 'pedalya']

describe('quest view routing', () => {
  it('reads a known quest from the URL', () => {
    assert.equal(questFromSearch('?quest=pedalya', slugs), 'pedalya')
    assert.equal(questFromSearch('?x=1&quest=careertrack', slugs), 'careertrack')
  })
  it('ignores unknown or missing quests', () => {
    assert.equal(questFromSearch('?quest=nope', slugs), null)
    assert.equal(questFromSearch('', slugs), null)
  })
  it('builds the link for a quest, or back to the board', () => {
    assert.equal(questHref('pedalya'), '?quest=pedalya')
    assert.equal(questHref(null), '#quests')
  })
})

describe('quest view content', () => {
  const base = { problem: 'P', validation: ['v'], limitations: ['l'], flow: [{ label: 'a', detail: 'b' }], ownership: { owned: ['o'] }, status: 'completed' } as unknown as Project
  it('lists the trail camps in order', () => {
    assert.deepEqual(trailSections(base).map((s) => s.id), ['problem', 'process', 'build', 'result', 'lessons'])
  })
  it('skips camps with nothing to show', () => {
    const bare = { ...base, flow: undefined, ownership: undefined, limitations: [] } as unknown as Project
    assert.deepEqual(trailSections(bare).map((s) => s.id), ['problem', 'result'])
  })
  it('names each status', () => {
    assert.equal(statusLabel('in-progress'), 'In progress')
  })
})
