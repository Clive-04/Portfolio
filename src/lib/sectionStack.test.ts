/**
 * Stacked sections (shard reader v2 spec V13, V14): the sticky top and hold per window, and
 * when the one-window layout applies. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fits, HOLD, holdFor, timelineNames } from './sectionStack.ts'

describe('holdFor', () => {
  it('pins a window that fits at the top and holds it for the given distance', () => {
    assert.deepEqual(holdFor(800, 800, 224), { top: 0, extra: 224 })
    assert.deepEqual(holdFor(900, 900, 252), { top: 0, extra: 252 })
  })

  it('gives a tall window a negative top, so it scrolls to its end before it pins', () => {
    assert.deepEqual(holdFor(1145, 812, 227), { top: -333, extra: 227 })
    assert.deepEqual(holdFor(955, 600, 168), { top: -355, extra: 168 })
  })

  it('treats a sub-pixel overshoot as a fit', () => {
    assert.deepEqual(holdFor(800.6, 800, 224), { top: 0, extra: 224 })
  })
})

describe('fits', () => {
  it('applies the one-window layout on desktop and laptop screens from about 600 px tall', () => {
    assert.equal(fits({ w: 1280, h: 800 }), true)
    assert.equal(fits({ w: 1440, h: 900 }), true)
    assert.equal(fits({ w: 1280, h: 600 }), true)
  })

  it('not on short screens or phones, where text and targets would shrink below readable sizes', () => {
    assert.equal(fits({ w: 1280, h: 560 }), false)
    assert.equal(fits({ w: 375, h: 812 }), false)
    assert.equal(fits({ w: 320, h: 700 }), false)
  })
})

describe('timelineNames', () => {
  it('names a window by its place: window 1 has no own timeline, the last has no next', () => {
    assert.deepEqual(timelineNames(0, 7), { own: null, next: '--cp-w2' })
    assert.deepEqual(timelineNames(3, 7), { own: '--cp-w4', next: '--cp-w5' })
    assert.deepEqual(timelineNames(6, 7), { own: '--cp-w7', next: null })
  })

  it('works for any number of windows (an eighth needs no new CSS)', () => {
    assert.deepEqual(timelineNames(6, 8), { own: '--cp-w7', next: '--cp-w8' })
    assert.deepEqual(timelineNames(7, 8), { own: '--cp-w8', next: null })
    assert.deepEqual(timelineNames(11, 12), { own: '--cp-w12', next: null })
  })
})

describe('HOLD', () => {
  it('is a light 0.14 of the viewport', () => {
    assert.equal(HOLD, 0.14)
  })
})
