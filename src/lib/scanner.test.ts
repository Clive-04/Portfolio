/**
 * Personnel scanner entrance helpers (Cyberpunk spec 7.6). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { byTime, igniteDelay } from './scanner.ts'

describe('igniteDelay', () => {
  it('computes 120 + x * 6 across 0..100', () => {
    assert.equal(igniteDelay(0), 120)
    assert.equal(igniteDelay(50), 420)
    assert.equal(igniteDelay(100), 720)
    assert.ok(igniteDelay(100) <= 760)
  })

  it('caps the delay so delay + 220 <= 980 and clamps negative positions', () => {
    assert.equal(igniteDelay(-10), 120)
    assert.equal(igniteDelay(150), 760)
    assert.ok(igniteDelay(150) + 220 <= 980)
  })
})

describe('byTime', () => {
  it('sorts marks by x ascending without mutating the input and keeps equal x stable', () => {
    const input = [
      { id: 'c', x: 50 },
      { id: 'a', x: 10 },
      { id: 'd', x: 50 },
      { id: 'b', x: 30 },
    ]
    const sorted = byTime(input)
    assert.deepEqual(
      sorted.map((m) => m.id),
      ['a', 'b', 'c', 'd'],
    )
    assert.deepEqual(
      input.map((m) => m.id),
      ['c', 'a', 'd', 'b'],
    )
  })
})
