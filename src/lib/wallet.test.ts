/**
 * Credential wallet motion helpers (Cyberpunk spec 7.5). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dealOrder, shouldFlash } from './wallet.ts'

describe('dealOrder', () => {
  it('deals from the front card outward, left first', () => {
    assert.deepEqual(dealOrder(5, 2), [2, 1, 3, 0, 4])
    assert.deepEqual(dealOrder(4, 0), [0, 1, 2, 3])
    assert.deepEqual(dealOrder(4, 3), [3, 2, 1, 0])
  })
  it('handles a single card and an empty list', () => {
    assert.deepEqual(dealOrder(1, 0), [0])
    assert.deepEqual(dealOrder(0, -1), [])
  })
})

describe('shouldFlash', () => {
  it('skips the flash when the last switch was within 340 ms (<= 3 flashes/s)', () => {
    assert.equal(shouldFlash(0, 200), false)
    assert.equal(shouldFlash(0, 340), false)
    assert.equal(shouldFlash(0, 341), true)
  })
  it('flashes on the very first switch', () => {
    assert.equal(shouldFlash(-Infinity, 10), true)
  })
})
