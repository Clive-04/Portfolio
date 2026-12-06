/**
 * Unit tests for the Cyberpunk Hero Intro Button -> 3D Shard -> Socket dive schedule.
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HERO_DIVE_MS, HERO_SEAT_MS, heroDivePlan, heroDiveTotalMs } from './heroDive.ts'

describe('heroDivePlan', () => {
  it('runs forge -> unfold -> align -> seat -> locked -> warp in order within 3.0..3.6s', () => {
    const plan = heroDivePlan(false)
    assert.deepEqual(
      plan.map((b) => b.stage),
      ['forge', 'unfold', 'align', 'seat', 'locked', 'warp'],
    )
    for (let i = 1; i < plan.length; i++) {
      assert.equal(plan[i].at, plan[i - 1].at + plan[i - 1].durationMs)
    }
    const seat = plan.find((b) => b.stage === 'seat')!
    assert.equal(seat.durationMs, HERO_SEAT_MS)
    assert.ok(
      HERO_DIVE_MS.warpSwap > 0 && HERO_DIVE_MS.warpSwap < HERO_DIVE_MS.warp,
      'warpSwap midpoint must occur strictly inside the warp handoff window',
    )
    const total = heroDiveTotalMs(false)
    assert.ok(total >= 3000 && total <= 3600, `expected 3000..3600ms, got ${total}`)
  })

  it('collapses to a brief hold and direct jump under reduced motion', () => {
    const plan = heroDivePlan(true)
    assert.deepEqual(
      plan.map((b) => b.stage),
      ['locked', 'warp'],
    )
    assert.equal(plan[0].at, 0)
    assert.equal(plan[1].at, 120)
    assert.equal(heroDiveTotalMs(true), 120)
  })
})
