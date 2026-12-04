/**
 * Stacked sections (shard reader v2 spec V13, V14): the sticky top and hold per window, and
 * when the one-window layout applies. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fits, holdFor } from './sectionStack.ts'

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
