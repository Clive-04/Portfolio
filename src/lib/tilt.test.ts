/**
 * Pointer tilt math for the identity card. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dampen, pointerTilt } from './tilt.ts'

const rect = { left: 100, top: 100, width: 200, height: 300 }

describe('pointerTilt', () => {
  it('is flat at the center', () => {
    const t = pointerTilt(200, 250, rect, 6)
    assert.equal(Math.abs(t.rx), 0)
    assert.equal(Math.abs(t.ry), 0)
  })
  it('reaches exactly ±max at the corners', () => {
    assert.deepEqual(pointerTilt(300, 400, rect, 6), { rx: -6, ry: 6 })
    assert.deepEqual(pointerTilt(100, 100, rect, 6), { rx: 6, ry: -6 })
  })
  it('clamps outside the card', () => {
    assert.deepEqual(pointerTilt(5000, -5000, rect, 6), { rx: 6, ry: 6 })
  })
})

describe('dampen', () => {
  it('moves a fraction of the way to the target', () => {
    assert.equal(dampen(0, 10, 0.2), 2)
    assert.equal(dampen(5, 5, 0.2), 5)
  })
})
