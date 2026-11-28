/** Tests for the gate's insertion and handoff math (spec §8). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { apertureRadius, cameraFor, handoffDelta, portInsertPath, scrambleText, textScale } from './choreography.ts'

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })

describe('portInsertPath', () => {
  // Centers, in stage coordinates. The shard lies level, contacts pointing right, into the card's side port.
  const start = { x: 300, y: 600 }
  const port = rect(100, 200, 10, 40)
  const shard = { length: 82, width: 32 }
  const path = portInsertPath(start, port, shard)

  it('ejects straight up out of the Dive button', () => {
    assert.deepEqual(path.eject, { x: 300, y: 576 })
  })

  it('aligns level with the port, contacts 10 px short of the rim', () => {
    assert.deepEqual(path.align, { x: 49, y: 220 })
    assert.equal(path.align.x + shard.length / 2, port.left - 10)
  })

  it('goes 65% of its length into the port, with a detent at 40% of that', () => {
    assert.equal(path.depth, 53)
    assert.deepEqual(path.seated, { x: 112, y: 220 })
    assert.deepEqual(path.detent, { x: 80, y: 220 })
  })
})

describe('cameraFor', () => {
  const need = { left: 100, right: 100 }

  it('pushes in no closer than maxZoom on a wide screen', () => {
    assert.equal(cameraFor({ x: 400, y: 300 }, { width: 1280, height: 800 }, need, 2.2).zoom, 2.2)
  })

  it('zooms only as close as keeps the span on a narrow screen', () => {
    assert.equal(cameraFor({ x: 60, y: 300 }, { width: 390, height: 844 }, need, 2.2).zoom, (390 - 24) / 200)
  })

  it('never zooms out below 1', () => {
    assert.equal(cameraFor({ x: 60, y: 300 }, { width: 150, height: 844 }, need, 2.2).zoom, 1)
  })

  it('pans the span to the middle and the port to mid-height', () => {
    const cam = cameraFor({ x: 400, y: 300 }, { width: 1280, height: 800 }, { left: 120, right: 60 }, 2)
    // Span is 360 px wide on screen: 12 + 240 + (1256 - 360) / 2 = 700 is where the port lands.
    assert.deepEqual(cam, { zoom: 2, tx: 300, ty: 100 })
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
