/**
 * Whether an element is on screen (case-study morph sources). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isOnScreen } from './onScreen.ts'

/** A plain object with only a rect: no checkVisibility, like Safari before 17.4. */
const box = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ top, bottom }) })

describe('isOnScreen', () => {
  it('works without Element.checkVisibility', () => {
    assert.equal('checkVisibility' in box(0, 10), false)
    assert.equal(isOnScreen(box(100, 200), 800), true)
  })

  it('is true when any part is inside the viewport', () => {
    assert.equal(isOnScreen(box(-50, 10), 800), true)
    assert.equal(isOnScreen(box(790, 900), 800), true)
  })

  it('is false above, below, or not rendered (a zero rect)', () => {
    assert.equal(isOnScreen(box(-200, 0), 800), false)
    assert.equal(isOnScreen(box(800, 900), 800), false)
    assert.equal(isOnScreen(box(0, 0), 800), false)
    assert.equal(isOnScreen(null, 800), false)
  })
})
