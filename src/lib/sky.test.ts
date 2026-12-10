/**
 * Sky scene model for the Pixel design's canvas. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { addEffect, backingSize, createScene, isSkyClick, parallaxOffset, skyScale, stepScene } from './sky.ts'

describe('skyScale and backingSize', () => {
  it('picks an integer scale clamped to 2..6', () => {
    assert.equal(skyScale(1440, 900), 4)
    assert.equal(skyScale(390, 844), 2)
    assert.equal(skyScale(3840, 2160), 6)
  })
  it('rounds the backing size up', () => {
    assert.deepEqual(backingSize(1440, 900, 4), { w: 360, h: 225 })
    assert.deepEqual(backingSize(1441, 901, 4), { w: 361, h: 226 })
  })
})

describe('parallaxOffset', () => {
  const view = { w: 1440, h: 900 }
  it('moves with the cursor, scaled by layer factor', () => {
    assert.equal(parallaxOffset(0.45, { x: 1440, y: 450 }, view, 0).x, 8)
    assert.deepEqual(parallaxOffset(0, { x: 1440, y: 900 }, view, 0), { x: 0, y: 0 })
  })
  it('shifts up with scroll, capped at 2000px', () => {
    assert.ok(Math.abs(parallaxOffset(0.3, null, view, 4000).y + 7.2) < 1e-9)
  })
})

describe('createScene', () => {
  it('fills Day and Night with their own things', () => {
    const day = createScene('day', 360, 225, 1)
    assert.equal(day.clouds.length, 6)
    assert.equal(day.stars.length, 0)
    assert.equal(day.fireflies.length, 0)
    const night = createScene('night', 360, 225, 1)
    assert.equal(night.stars.length, 90)
    assert.equal(night.fireflies.length, 14)
    assert.equal(night.clouds.length, 0)
    assert.ok(night.windows.length >= 6 && night.windows.length <= 8)
  })
  it('is deterministic for a seed', () => {
    assert.deepEqual(createScene('night', 360, 225, 7), createScene('night', 360, 225, 7))
  })
  it('keeps hills and ridge within their maximums and 22% of the height together', () => {
    const { hills, ridge } = createScene('day', 360, 225, 3)
    assert.equal(hills.length, 360)
    assert.equal(ridge.length, 360)
    assert.ok(Math.max(...hills) <= 40 && Math.max(...ridge) <= 28)
    for (let x = 0; x < 360; x++) assert.ok(hills[x] + ridge[x] <= Math.floor(225 * 0.22), `column ${x}`)
  })
})

describe('stepScene', () => {
  it('wraps clouds and fireflies so they stay on the canvas', () => {
    const day = createScene('day', 360, 225, 2)
    const night = createScene('night', 360, 225, 2)
    for (let i = 0; i < 100; i++) {
      stepScene(day, 100, null)
      stepScene(night, 100, null)
      for (const c of day.clouds) assert.ok(c.x >= -c.w && c.x <= 360, `cloud ${c.x}`)
      for (const f of night.fireflies) assert.ok(f.x >= 0 && f.x <= 360 && f.y >= 0 && f.y <= 225, `firefly ${f.x},${f.y}`)
    }
  })
  it('sends fireflies away from the pointer', () => {
    const scene = createScene('night', 360, 225, 4)
    const f = scene.fireflies[0]
    const pointer = { x: f.x + 5, y: f.y }
    const before = Math.hypot(f.x - pointer.x, f.y - pointer.y)
    stepScene(scene, 100, pointer)
    assert.ok(Math.hypot(f.x - pointer.x, f.y - pointer.y) > before)
  })
  it('keeps at most 3 effects and expires them', () => {
    const scene = createScene('night', 360, 225, 5)
    for (let i = 0; i < 4; i++) addEffect(scene, 10, 10)
    assert.equal(scene.effects.length, 3)
    stepScene(scene, 800, null)
    assert.equal(scene.effects.length, 0)
  })
})

describe('isSkyClick', () => {
  it('is true only for html, body and main', () => {
    assert.equal(isSkyClick({ tagName: 'MAIN' }), true)
    assert.equal(isSkyClick({ tagName: 'body' }), true)
    assert.equal(isSkyClick({ tagName: 'SECTION' }), true)
    assert.equal(isSkyClick({ tagName: 'FOOTER' }), true)
    assert.equal(isSkyClick({ tagName: 'A' }), false)
    assert.equal(isSkyClick(null), false)
  })
})
