/** Tests for the gate's insertion and handoff math (spec §8). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { apertureRadius, handoffDelta, scrambleText, shardPath, textScale } from './choreography.ts'

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })

describe('shardPath', () => {
  const port = rect(100, 500, 40, 16)
  const socket = rect(170, 400, 60, 20)
  const shard = { width: 40, height: 16 }
  const path = shardPath(port, socket, shard)

  it('ejects straight up out of the port', () => {
    assert.deepEqual(path.eject, { x: 100, y: 482 })
  })

  it('aligns centered over the socket, 8 px above it', () => {
    assert.deepEqual(path.align, { x: 180, y: 376 })
    assert.equal(path.align.x + shard.width / 2, socket.left + socket.width / 2)
    assert.equal(path.align.y + shard.height, socket.top - 8)
  })

  it('seats with its contact edge 6 px inside the socket', () => {
    assert.deepEqual(path.seated, { x: 180, y: 390 })
    assert.equal(path.seated.y + shard.height, socket.top + 6)
  })
})

describe('handoffDelta', () => {
  it('moves center to center with the given scale', () => {
    assert.deepEqual(handoffDelta(rect(0, 0, 100, 50), rect(200, 100, 200, 100), 2), { dx: 250, dy: 125, scale: 2 })
  })

  it('is zero when the rects match', () => {
    assert.deepEqual(handoffDelta(rect(10, 20, 30, 40), rect(10, 20, 30, 40), 1), { dx: 0, dy: 0, scale: 1 })
  })
})

describe('textScale', () => {
  it('is the ratio of the font sizes', () => {
    assert.equal(textScale(32, 64), 2)
    assert.equal(textScale(40, 40), 1)
  })

  it('falls back to 1 for a missing size', () => {
    assert.equal(textScale(0, 64), 1)
    assert.equal(textScale(Number.NaN, 64), 1)
  })
})

describe('apertureRadius', () => {
  it('reaches the farthest corner', () => {
    assert.equal(apertureRadius(0, 0, 300, 400), 500)
    assert.equal(apertureRadius(150, 200, 300, 400), 250)
    assert.equal(apertureRadius(300, 0, 300, 400), 500)
  })
})

describe('scrambleText', () => {
  const text = 'Clive Owen'

  it('keeps the length and the spaces', () => {
    for (const p of [0, 0.3, 0.7]) {
      const out = scrambleText(text, 7, p)
      assert.equal(out.length, text.length)
      assert.equal(out[5], ' ')
    }
  })

  it('returns the real text once settled', () => {
    assert.equal(scrambleText(text, 7, 1), text)
    assert.equal(scrambleText(text, 7, 1.5), text)
  })

  it('locks characters from the left as progress grows', () => {
    const half = scrambleText(text, 7, 0.5)
    assert.equal(half.slice(0, 5), 'Clive')
  })

  it('is deterministic for a seed', () => {
    assert.equal(scrambleText(text, 3, 0.2), scrambleText(text, 3, 0.2))
  })

  it('actually scrambles at the start', () => {
    assert.notEqual(scrambleText(text, 7, 0), text)
  })
})
