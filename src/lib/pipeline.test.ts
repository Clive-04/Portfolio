/**
 * The "How it works" pipeline timing (Cyberpunk FUI v6 spec 7.4). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { GAP_MS, LIT_MS, pipelineSchedule, pipelineTransition, SEGMENT_MS } from './pipeline.ts'

describe('pipelineSchedule', () => {
  it('lights four nodes one after another', () => {
    const s = pipelineSchedule(4)
    assert.equal(s.length, 4)
    assert.deepEqual(s.map((x) => x.node), [0, 1, 2, 3])
    s.forEach((x, i) => i && assert.ok(x.at > s[i - 1].at))
  })

  it('finishes within 2.2 s and gives each node 120 ms', () => {
    const s = pipelineSchedule(4)
    const last = s[s.length - 1]
    assert.ok(last.at + last.litMs <= 2200)
    assert.ok(s.every((x) => x.litMs === LIT_MS))
  })

  it('leaves room for the packet to cross each segment before the next node', () => {
    const [a, b] = pipelineSchedule(2)
    assert.equal(b.at - (a.at + LIT_MS + GAP_MS), SEGMENT_MS)
  })

  it('is empty for no steps', () => {
    assert.deepEqual(pipelineSchedule(0), [])
  })
})

describe('pipelineTransition', () => {
  it('plans origin -> cable -> next card for a single forward step', () => {
    const plan = pipelineTransition(0, 1)
    assert.equal(plan.direction, 'forward')
    assert.equal(plan.hops.length, 1)
    assert.equal(plan.hops[0].cable, 0)
    assert.equal(plan.hops[0].stage, 1)
    assert.ok(plan.hops[0].startAt === plan.originMs && plan.originMs > 0)
    assert.ok(plan.arriveAt > plan.hops[0].startAt)
  })

  it('relays sequentially across intermediate cables on a multi-step forward jump', () => {
    const plan = pipelineTransition(0, 3)
    assert.equal(plan.direction, 'forward')
    assert.deepEqual(plan.hops.map((h) => h.cable), [0, 1, 2])
    assert.deepEqual(plan.hops.map((h) => h.stage), [1, 2, 3])
    assert.ok(plan.hops[1].startAt > plan.hops[0].startAt)
    assert.ok(plan.hops[2].startAt > plan.hops[1].startAt)
    assert.ok(plan.arriveAt <= 700)
  })

  it('retracts cables right-to-left on backward jumps and keeps a 260 ms ignite buffer', () => {
    const multi = pipelineTransition(3, 1)
    assert.equal(multi.direction, 'backward')
    assert.deepEqual(multi.hops.map((h) => h.cable), [2, 1])
    assert.ok(multi.hops[1].startAt > multi.hops[0].startAt)
    assert.equal(multi.arriveAt, multi.hops[1].arriveAt)
    assert.ok(multi.finishAt - multi.arriveAt >= 240)

    const single = pipelineTransition(2, 1)
    assert.equal(single.direction, 'backward')
    assert.deepEqual(single.hops.map((h) => h.cable), [1])
    assert.equal(single.hops[0].startAt, 0)
    assert.ok(single.finishAt - single.arriveAt >= 240)
  })

  it('returns an immediate same-stage pulse when clicking the active stage', () => {
    const plan = pipelineTransition(2, 2)
    assert.equal(plan.direction, 'same')
    assert.deepEqual(plan.hops, [])
    assert.equal(plan.arriveAt, 0)
    assert.ok(plan.finishAt >= 240)
  })
})
