import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { bands, type BandName } from './scenery.ts'

describe('scenery bands', () => {
  it('is deterministic per seed', () => {
    assert.deepEqual(bands.camp(11), bands.camp(11))
    assert.notDeepEqual(bands.camp(11), bands.camp(12))
  })
  it('draws every band without inline style attributes (CSP style-src self)', () => {
    for (const name of Object.keys(bands) as BandName[]) {
      const { viewBox, body } = bands[name](7)
      assert.match(viewBox, /^0 0 320 (60|90)$/)
      assert.ok(body.length > 0, name)
      assert.doesNotMatch(body, /style=/, name)
    }
  })
})
