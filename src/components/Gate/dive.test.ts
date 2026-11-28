/** Tests for the dive's sequencing (pure parts only; the canvas runs in the browser QA). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { nameSwapMode, planDive } from './dive.ts'

describe('planDive', () => {
  it('runs shard, dissolve, then reform when the hero card is on screen', () => {
    assert.deepEqual(planDive(false, true, true), ['shard', 'dissolve', 'reform'])
  })

  it('skips the reform when the visitor is mid-page (no dock)', () => {
    assert.deepEqual(planDive(false, false, true), ['shard', 'dissolve'])
  })

  it('falls back to a fade without a canvas', () => {
    assert.deepEqual(planDive(false, true, false), ['fade'])
  })

  it('uses only a fade under reduced motion', () => {
    assert.deepEqual(planDive(true, true, true), ['fade'])
    assert.deepEqual(planDive(true, false, false), ['fade'])
  })
})

describe('nameSwapMode', () => {
  it('reform falls back without View Transitions', () => {
    assert.equal(nameSwapMode(true), 'morph')
    assert.equal(nameSwapMode(false), 'swap')
  })
})
