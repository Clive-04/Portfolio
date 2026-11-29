/**
 * Magnetic pull math for the Cyberpunk buttons (spec I4). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { magnetOffset } from './magnet.ts'

const rect = { left: 100, top: 100, width: 200, height: 48 }

describe('magnetOffset', () => {
  it('is still at the center', () => {
    assert.deepEqual(magnetOffset({ x: 200, y: 124 }, rect, 3), { x: 0, y: 0 })
  })
  it('reaches exactly ±max at the corners', () => {
    assert.deepEqual(magnetOffset({ x: 300, y: 148 }, rect, 3), { x: 3, y: 3 })
    assert.deepEqual(magnetOffset({ x: 100, y: 100 }, rect, 3), { x: -3, y: -3 })
  })
  it('clamps a pointer past the edge to max', () => {
    assert.deepEqual(magnetOffset({ x: 5000, y: -5000 }, rect, 3), { x: 3, y: -3 })
  })
  it('is proportional to the distance from the center', () => {
    assert.deepEqual(magnetOffset({ x: 250, y: 124 }, rect, 3), { x: 1.5, y: 0 })
  })
  it('gives no pull when max is 0 (reduced motion)', () => {
    assert.deepEqual(magnetOffset({ x: 300, y: 148 }, rect, 0), { x: 0, y: 0 })
  })
  it('gives no pull for an empty box', () => {
    assert.deepEqual(magnetOffset({ x: 300, y: 148 }, { left: 0, top: 0, width: 0, height: 0 }, 3), { x: 0, y: 0 })
  })
})
