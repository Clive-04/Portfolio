/**
 * Point sampling for the gate's dissolve. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { particleBudget, samplePoints } from './particles.ts'

describe('particleBudget', () => {
  it('scales with the viewport, capped at 1500, halved on low-core devices', () => {
    assert.equal(particleBudget(1280 * 800, 8), 1500)
    assert.equal(particleBudget(390 * 844, 8), 823)
    assert.equal(particleBudget(1280 * 800, 4), 750)
    assert.equal(particleBudget(1280 * 800, undefined), 1500)
  })
})

describe('samplePoints', () => {
  // 4×4 alpha map with four opaque pixels on the diagonal.
  const alpha = [255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255]

  it('only returns points on opaque pixels', () => {
    const points = samplePoints(alpha, 4, 4, 100, 1)
    assert.ok(points.length > 0 && points.length <= 4)
    for (const p of points) assert.ok(alpha[p.y * 4 + p.x] >= 128, JSON.stringify(p))
  })
  it('respects the budget', () => {
    assert.equal(samplePoints(alpha, 4, 4, 2, 1).length, 2)
  })
  it('is deterministic for a seed', () => {
    assert.deepEqual(samplePoints(alpha, 4, 4, 3, 42), samplePoints(alpha, 4, 4, 3, 42))
  })
  it('returns nothing for a fully transparent image', () => {
    assert.deepEqual(samplePoints(new Array(16).fill(0), 4, 4, 10, 1), [])
  })
})
