/**
 * Profile content checks. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { profile } from './profile.ts'

describe('profile', () => {
  it('has a Cyberpunk-only hologram photo, separate from the Pixel photo', () => {
    // Pixel keeps its formal portrait (Phase 3 must not change Pixel).
    assert.equal(profile.photo?.src, '/profile.jpg')
    const hologram = profile.hologram
    assert.ok(hologram, 'profile.hologram is missing')
    assert.ok(hologram.src.length > 0)
    // Shown at most about 320 CSS px tall, so the source is never upscaled past that.
    assert.ok(hologram.height <= 360 && hologram.width < hologram.height, `${hologram.width}×${hologram.height}`)
    assert.match(hologram.alt, /turtleneck|sweater/i)
  })
})
