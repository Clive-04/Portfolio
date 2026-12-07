/**
 * The decode scramble's frames (interactions spec §5.5). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { decodeFrame } from './decode.ts'

const LABELS = ['Access completed gigs', 'Extract personnel shard', 'OK', '']

describe('decodeFrame', () => {
  it('settles to the real text at t = 1', () => {
    for (const text of LABELS) assert.equal(decodeFrame(text, 1), text)
  })
  it('stays the real text past the end', () => {
    assert.equal(decodeFrame('Access completed gigs', 1.5), 'Access completed gigs')
  })
  it('keeps the same length at every t, so the copy never changes width by glyph count', () => {
    for (const text of LABELS) {
      for (let t = -0.25; t <= 1; t += 0.05) assert.equal(decodeFrame(text, t).length, text.length, `${text} at t=${t}`)
    }
  })
  it('is scrambled before the end', () => {
    assert.notEqual(decodeFrame('Extract personnel shard', 0), 'Extract personnel shard')
    assert.notEqual(decodeFrame('Extract personnel shard', 0.5), 'Extract personnel shard')
  })
  it('keeps spaces where they are', () => {
    const frame = decodeFrame('Access completed gigs', 0.2)
    assert.deepEqual([...frame].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i >= 0), [6, 16])
  })
  it('is deterministic for the same t', () => {
    assert.equal(decodeFrame('Extract personnel shard', 0.3), decodeFrame('Extract personnel shard', 0.3))
  })
})
