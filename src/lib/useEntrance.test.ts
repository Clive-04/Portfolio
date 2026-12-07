/**
 * The entrance hook's pure rules: how much of a section must show, and when it plays at all. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DONE_MS, entranceRatio, skipsEntrance } from './useEntrance.ts'

describe('entranceRatio', () => {
  it('asks for the threshold when the section is shorter than the screen', () => {
    assert.equal(entranceRatio(0.3, 500, 800), 0.3)
  })

  it('asks for less on a section too tall to ever show 30% (90% of the screen at most)', () => {
    assert.ok(Math.abs(entranceRatio(0.3, 4000, 800) - 0.18) < 1e-9)
  })

  it('survives a zero height', () => {
    assert.equal(entranceRatio(0.3, 0, 800), 0.3)
  })
})

describe('skipsEntrance', () => {
  const win = (reduced: boolean, observer = true) =>
    ({ matchMedia: () => ({ matches: reduced }), ...(observer ? { IntersectionObserver: class {} } : {}) }) as unknown as Window

  it('skips under reduced motion', () => assert.equal(skipsEntrance(win(true)), true))
  it('skips without IntersectionObserver', () => assert.equal(skipsEntrance(win(false, false)), true))
  it('plays otherwise', () => assert.equal(skipsEntrance(win(false)), false))
})

describe('DONE_MS', () => {
  it('stays inside the 1.2 s entrance budget', () => assert.ok(DONE_MS <= 1200))
})
