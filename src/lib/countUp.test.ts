/**
 * The identity readouts' count-up easing. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countUp } from './countUp.ts'

describe('countUp', () => {
  it('starts at 0 and ends on the target', () => {
    for (const to of [0, 3, 4, 9, 120]) {
      assert.equal(countUp(to, 0), 0)
      assert.equal(countUp(to, 1), to)
    }
  })
  it('clamps t outside 0..1', () => {
    assert.equal(countUp(9, -0.5), 0)
    assert.equal(countUp(9, 2), 9)
  })
  it('always returns an integer that never decreases', () => {
    let last = 0
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const v = countUp(9, t)
      assert.ok(Number.isInteger(v))
      assert.ok(v >= last, `t=${t}`)
      last = v
    }
  })
  it('eases out: past halfway by t = 0.3', () => {
    assert.ok(countUp(100, 0.3) > 50)
  })
})
