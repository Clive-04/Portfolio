/**
 * Glitch arrival decision (FUI v6 spec 7.2). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { COOLDOWN_MS, SETTLE_MS, decideGlitch, initialGlitchState, type GlitchState } from './glitch.ts'

const at = (committed: string, over: Partial<GlitchState> = {}): GlitchState => ({ ...initialGlitchState(), committed, ...over })

describe('decideGlitch', () => {
  it('does not fire before the section has held 90 ms', () => {
    assert.equal(decideGlitch(at('a'), 'b', SETTLE_MS - 1, 1000, false).fire, false)
  })

  it('fires on a new section held 90 ms, and commits it', () => {
    const r = decideGlitch(at('a'), 'b', SETTLE_MS, 1000, false)
    assert.equal(r.fire, true)
    assert.equal(r.state.committed, 'b')
    assert.equal(r.state.previous, 'a')
    assert.equal(r.state.lastAt, 1000)
  })

  it('does not fire within 600 ms of the last glitch, and stays pending', () => {
    const s = at('b', { lastAt: 1000 })
    const r = decideGlitch(s, 'c', 200, 1000 + COOLDOWN_MS - 1, false)
    assert.equal(r.fire, false)
    assert.equal(r.state.committed, 'b')
    assert.equal(decideGlitch(s, 'c', 200, 1000 + COOLDOWN_MS, false).fire, true)
  })

  it('does not fire on a return to the previous section within 600 ms, but commits it', () => {
    const r = decideGlitch(at('b', { previous: 'a', lastAt: 1000 }), 'a', 200, 1300, false)
    assert.equal(r.fire, false)
    assert.equal(r.state.committed, 'a')
  })

  it('does not fire while jumping, then fires the destination once', () => {
    const jumping = at('a', { jumping: true })
    const held = decideGlitch(jumping, 'd', 500, 2000, false)
    assert.equal(held.fire, false)
    assert.equal(held.state.committed, 'a')
    const first = decideGlitch({ ...held.state, jumping: false }, 'd', 500, 2100, false)
    assert.equal(first.fire, true)
    assert.equal(decideGlitch(first.state, 'd', 600, 2200, false).fire, false)
  })

  it('never fires at the top, but follows the section silently', () => {
    const r = decideGlitch(at('b'), 'a', 500, 5000, true)
    assert.equal(r.fire, false)
    assert.equal(r.state.committed, 'a')
  })

  it('treats the first section seen as the starting point (a first-load deep link)', () => {
    const r = decideGlitch(initialGlitchState(), 'e', 500, 100, false)
    assert.equal(r.fire, false)
    assert.equal(r.state.committed, 'e')
  })

  it('fires once for the wobble a, b, a, b at 100 ms steps', () => {
    let state = at('a')
    let fires = 0
    ;['b', 'a', 'b', 'a', 'b'].forEach((id, i) => {
      const r = decideGlitch(state, id, 100, (i + 1) * 100, false)
      if (r.fire) fires++
      state = r.state
    })
    assert.equal(fires, 1)
  })
})
