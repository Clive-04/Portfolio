/**
 * Dot-line (sync rail) logic for the Cyberpunk design. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { currentNode, isAtTop, nodeStates, scrollProgress, syncLabel } from './syncNodes.ts'

const ids = ['about', 'projects', 'skills'] as const

describe('syncNodes', () => {
  it('has no current node at the top of the page, even if a section was active before (D11)', () => {
    assert.equal(currentNode('contact', true), null)
    assert.equal(currentNode('projects', false), 'projects')
    assert.equal(currentNode(null, false), null)
  })

  it('marks passed, current, and upcoming nodes', () => {
    assert.deepEqual(nodeStates(ids, 'projects'), ['passed', 'current', 'upcoming'])
    assert.deepEqual(nodeStates(ids, null), ['upcoming', 'upcoming', 'upcoming'])
    assert.deepEqual(nodeStates(ids, 'unknown'), ['upcoming', 'upcoming', 'upcoming'])
  })

  it('is at the top until the page scrolls', () => {
    assert.equal(isAtTop(0), true)
    assert.equal(isAtTop(1), true)
    assert.equal(isAtTop(2), false)
    assert.equal(isAtTop(800), false)
  })

  it('clamps scroll progress to 0..1 and survives short pages', () => {
    assert.equal(scrollProgress(0, 2000, 800), 0)
    assert.equal(scrollProgress(600, 2000, 800), 0.5)
    assert.equal(scrollProgress(5000, 2000, 800), 1)
    assert.equal(scrollProgress(0, 500, 800), 0)
  })

  it('formats the sync readout as a zero-padded whole percent', () => {
    assert.equal(syncLabel(0), 'SYNC 000%')
    assert.equal(syncLabel(0.42), 'SYNC 042%')
    assert.equal(syncLabel(1), 'SYNC 100%')
  })
})
