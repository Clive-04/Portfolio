/**
 * The hologram viewer's pages (shard reader spec V6c). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { caseStudyPages, pageNumber } from './caseStudy.ts'
import { projects } from './projects.ts'

const full = projects[0]

describe('caseStudyPages', () => {
  it('lists the screenshot, then the seven story pages in V6c order', () => {
    assert.deepEqual(caseStudyPages(full), [
      { id: 'img', label: 'Screenshot' },
      { id: 'overview', label: 'Overview' },
      { id: 'problem', label: 'Problem' },
      { id: 'built', label: 'What I built' },
      { id: 'features', label: 'Key features' },
      { id: 'stack', label: 'Tech stack' },
      { id: 'proof', label: 'Proof' },
      { id: 'limits', label: 'Limits' },
    ])
  })

  it('gives each real project a page per filled field (SmartFeather lists no validation, so no Proof)', () => {
    for (const project of projects) {
      const ids = caseStudyPages(project).map((page) => page.id)
      assert.equal(ids.includes('proof'), project.validation.length > 0, project.slug)
      assert.equal(ids.length, project.validation.length > 0 ? 8 : 7, project.slug)
    }
  })

  it('skips a page whose field is empty, never showing an empty page', () => {
    const ids = (p: typeof full) => caseStudyPages(p).map((page) => page.id)
    assert.deepEqual(ids({ ...full, screenshots: [] }), ['overview', 'problem', 'built', 'features', 'stack', 'proof', 'limits'])
    assert.deepEqual(ids({ ...full, limitations: [] }), ['img', 'overview', 'problem', 'built', 'features', 'stack', 'proof'])
    assert.deepEqual(ids({ ...full, validation: [], features: [], stack: [] }), ['img', 'overview', 'problem', 'built', 'limits'])
  })

  it('keeps the overview when there is no live link (only the Live button goes)', () => {
    const pages = caseStudyPages({ ...full, links: { repository: full.links.repository } })
    assert.equal(pages.length, 8)
  })
})

describe('pageNumber', () => {
  it('shows IMG for the screenshot and the V6c number for each story page', () => {
    assert.deepEqual(caseStudyPages(full).map((page) => pageNumber(page.id)), ['IMG', '01', '02', '03', '04', '05', '06', '07'])
  })
})
