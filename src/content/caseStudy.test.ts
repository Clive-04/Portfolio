/**
 * The hologram viewer's five pages (Cyberpunk FUI v6 spec 7.4). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { caseStudyPages, pageNumber } from './caseStudy.ts'
import { projects } from './projects.ts'

const full = projects[0]
const ids = (p: typeof full) => caseStudyPages(p).map((page) => page.id)

describe('caseStudyPages', () => {
  it('lists the five pages in order for a full project', () => {
    assert.deepEqual(caseStudyPages(full), [
      { id: 'img', label: 'Preview' },
      { id: 'what', label: 'What it is' },
      { id: 'how', label: 'How it works' },
      { id: 'did', label: 'What I did' },
      { id: 'proof', label: 'Proof & limits' },
    ])
  })

  it('skips a page whose data is empty, never showing an empty page', () => {
    assert.deepEqual(ids({ ...full, screenshots: [] }), ['what', 'how', 'did', 'proof'])
    assert.deepEqual(ids({ ...full, flow: undefined, stack: [] }), ['img', 'what', 'did', 'proof'])
    assert.deepEqual(ids({ ...full, ownership: undefined, role: '' }), ['img', 'what', 'how', 'proof'])
    assert.deepEqual(ids({ ...full, validation: [], limitations: [] }), ['img', 'what', 'how', 'did'])
  })

  it('keeps the other pages when only one half of a pair is filled', () => {
    assert.ok(ids({ ...full, flow: undefined }).includes('how'))
    assert.ok(ids({ ...full, ownership: undefined }).includes('did'))
    assert.ok(ids({ ...full, validation: [] }).includes('proof'))
  })

  it('always keeps what it is', () => {
    const bare = { ...full, screenshots: [], flow: undefined, stack: [], ownership: undefined, role: '', validation: [], limitations: [] }
    assert.deepEqual(ids(bare), ['what'])
  })

  it('gives every real project a four-step flow and something it owned', () => {
    for (const project of projects) {
      assert.equal(project.flow?.length, 4, project.slug)
      assert.ok((project.ownership?.owned.length ?? 0) > 0, project.slug)
      assert.equal(ids(project).length, 5, project.slug)
    }
  })
})

describe('pageNumber', () => {
  it('numbers the pages 01 to 05', () => {
    assert.deepEqual(caseStudyPages(full).map((page) => pageNumber(page.id)), ['01', '02', '03', '04', '05'])
  })
})

describe('caseStudyPages: empty groups', () => {
  it('leaves out What I did when the ownership has nothing owned and the role is empty', () => {
    assert.ok(!ids({ ...full, ownership: { owned: [], team: ['x'] }, role: '' }).includes('did'))
    assert.ok(ids({ ...full, ownership: { owned: [], team: ['x'] }, role: 'Lead' }).includes('did'))
    assert.ok(ids({ ...full, ownership: { owned: ['x'] }, role: '' }).includes('did'))
  })
})
