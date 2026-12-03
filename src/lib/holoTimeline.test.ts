/** Tests for the hologram viewer's open and close timeline (shard reader spec V6g). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { closeTimeline, openTimeline, timelineEnd, type TimelineStep } from './holoTimeline.ts'

const ORDER: TimelineStep[] = ['packet', 'flare', 'glide', 'veil', 'cone', 'panels', 'bars']

describe('openTimeline', () => {
  it('runs every step, in order, within 1500 ms', () => {
    const spans = openTimeline(false)
    assert.deepEqual(spans.map((s) => s.step), ORDER)
    assert.ok(spans.every((s) => s.start >= 0 && s.end > s.start), JSON.stringify(spans))
    assert.ok(timelineEnd(spans) <= 1500, `total ${timelineEnd(spans)}`)
  })

  it('overlaps each step with the next, so the motion never stops between them', () => {
    const spans = openTimeline(false)
    for (let i = 0; i + 1 < spans.length; i++) {
      assert.ok(spans[i + 1].start < spans[i].end, `${spans[i].step} -> ${spans[i + 1].step}`)
    }
  })

  it('is instant under reduced motion', () => {
    const spans = openTimeline(true)
    assert.deepEqual(spans.map((s) => s.step), ORDER)
    assert.ok(spans.every((s) => s.start === 0 && s.end === 0))
    assert.equal(timelineEnd(spans), 0)
  })
})

describe('closeTimeline', () => {
  it('is the exact reverse of the open', () => {
    const open = openTimeline(false)
    const close = closeTimeline(false)
    const total = timelineEnd(open)
    assert.deepEqual(close.map((s) => s.step), [...ORDER].reverse())
    assert.equal(timelineEnd(close), total)
    for (const s of close) {
      const o = open.find((x) => x.step === s.step)!
      assert.deepEqual([s.start, s.end], [total - o.end, total - o.start], s.step)
    }
  })

  it('is instant under reduced motion', () => {
    assert.ok(closeTimeline(true).every((s) => s.start === 0 && s.end === 0))
  })
})
