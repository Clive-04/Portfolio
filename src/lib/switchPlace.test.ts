/** Tests for pickAnchor: which section a design switch keeps in place (Task 6a). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickAnchor } from './switchPlace.ts'

const tops = [
  { id: 'top', top: -2400 },
  { id: 'about', top: -1600 },
  { id: 'skills', top: 0 },
  { id: 'resume', top: 700 },
]

describe('pickAnchor', () => {
  it('keeps the last section whose top is at or above the line', () => {
    assert.deepEqual(pickAnchor(tops, 200), { id: 'skills', top: 0 })
  })

  it('keeps a section that has scrolled partly past the top', () => {
    assert.deepEqual(pickAnchor([{ id: 'about', top: -300 }, { id: 'skills', top: 500 }], 200), { id: 'about', top: -300 })
  })

  it('ignores sections still below the line', () => {
    assert.deepEqual(pickAnchor(tops, -100), { id: 'about', top: -1600 })
  })

  it('returns null when every section is below the line', () => {
    assert.equal(pickAnchor([{ id: 'skills', top: 400 }], 200), null)
  })
})
