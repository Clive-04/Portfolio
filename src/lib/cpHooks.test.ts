/**
 * The acquire-hook helper: Cyberpunk gets the data attribute, Pixel gets nothing,
 * so Pixel's DOM never changes. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cpHooks } from './cpHooks.ts'

describe('cpHooks', () => {
  it('adds nothing in pixel', () => {
    assert.deepEqual(cpHooks('pixel', 'button'), {})
  })
  it('marks the target in classic (Cyberpunk)', () => {
    assert.deepEqual(cpHooks('classic', 'link'), { 'data-cp-acquire': 'link' })
  })
})
