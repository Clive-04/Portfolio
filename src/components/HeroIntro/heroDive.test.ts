/**
 * Unit tests for the Cyberpunk Hero Intro Name -> Socket -> Shard dive schedule.
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { heroDivePlan, heroDiveTotalMs } from './heroDive.ts'

describe('heroDivePlan', () => {
  it('runs shear -> socket -> open -> flight -> seat -> locked -> cut in order within 1.7s', () => {
    const plan = heroDivePlan(false)
    assert.deepEqual(
      plan.map((b) => b.stage),
      ['shear', 'socket', 'open', 'flight', 'seat', 'locked', 'cut'],
    )
    for (let i = 1; i < plan.length; i++) {
      assert.equal(plan[i].at, plan[i - 1].at + plan[i - 1].durationMs)
    }
    const total = heroDiveTotalMs(false)
    assert.ok(total >= 1200 && total <= 1700, `expected 1200..1700ms, got ${total}`)
  })

  it('collapses to a brief locked state and cut under reduced motion', () => {
    const plan = heroDivePlan(true)
    assert.deepEqual(
      plan.map((b) => b.stage),
      ['locked', 'cut'],
    )
    assert.equal(plan[0].at, 0)
    assert.equal(plan[1].at, 120)
    assert.equal(heroDiveTotalMs(true), 120)
  })
})
