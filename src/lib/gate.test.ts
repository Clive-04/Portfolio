/**
 * Cyberpunk entry gate rules (docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md, 5.1).
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { GATE_KEY, markGateSeen, readGateSeen, shouldDock, shouldShowGate } from './gate.ts'
import type { StorageLike } from './preferences.ts'

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}
const throwing: StorageLike = {
  getItem: () => {
    throw new Error('SecurityError')
  },
  setItem: () => {
    throw new Error('SecurityError')
  },
}

describe('shouldShowGate', () => {
  it('shows for Cyberpunk on a fresh session with no section link', () => {
    for (const hash of ['', '#', '#top', '#main']) {
      assert.equal(shouldShowGate({ design: 'classic', seen: false, hash }), true, hash)
    }
  })
  it('never shows for direct section links, once seen, or in Pixel', () => {
    assert.equal(shouldShowGate({ design: 'classic', seen: false, hash: '#projects' }), false)
    assert.equal(shouldShowGate({ design: 'classic', seen: true, hash: '' }), false)
    assert.equal(shouldShowGate({ design: 'pixel', seen: false, hash: '' }), false)
  })
})

describe('shouldDock', () => {
  it('docks only when at least half the hero card is on screen', () => {
    assert.equal(shouldDock({ top: 0, height: 400 }, 800), true)
    assert.equal(shouldDock({ top: -250, height: 400 }, 800), false) // 37.5 % visible
    assert.equal(shouldDock({ top: 700, height: 400 }, 800), false) // 25 % visible
    assert.equal(shouldDock({ top: 600, height: 400 }, 800), true) // exactly 50 %
  })
})

describe('gate session flag', () => {
  it('round-trips in session storage', () => {
    const s = memoryStorage()
    assert.equal(readGateSeen(s), false)
    markGateSeen(s)
    assert.equal(s.data.get(GATE_KEY), '1')
    assert.equal(readGateSeen(s), true)
    assert.equal(GATE_KEY, 'portfolio:gate-seen')
  })
  it('treats missing or blocked storage as "not seen" without throwing', () => {
    assert.equal(readGateSeen(null), false)
    assert.doesNotThrow(() => markGateSeen(null))
    assert.equal(readGateSeen(throwing), false)
    assert.doesNotThrow(() => markGateSeen(throwing))
  })
})
