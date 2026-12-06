/**
 * The "How it works" pipeline timing (Cyberpunk FUI v6 spec 7.4). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { GAP_MS, LIT_MS, pipelineSchedule, SEGMENT_MS } from './pipeline.ts'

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
