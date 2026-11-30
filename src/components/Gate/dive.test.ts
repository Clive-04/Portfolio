/** Tests for the dive's sequencing (pure parts only; the canvas runs in the browser QA). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { planDive } from './dive.ts'

describe('planDive', () => {
  it('runs the full insertion and handoff onto the rail card where it can dock (from 64rem)', () => {
    assert.deepEqual(planDive(false, true, true), ['eject', 'align', 'insert', 'pulse', 'dissolve', 'handoff', 'landing'])
  })

  it('releases in place where it cannot dock (below 64rem, SR9)', () => {
    assert.deepEqual(planDive(false, false, true), ['eject', 'align', 'insert', 'pulse', 'dissolve', 'release'])
  })

  it('falls back to a fade without a canvas', () => {
    assert.deepEqual(planDive(false, true, false), ['fade'])
  })

  it('uses only a fade under reduced motion', () => {
    assert.deepEqual(planDive(true, true, true), ['fade'])
    assert.deepEqual(planDive(true, false, false), ['fade'])
  })
})
