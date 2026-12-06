/**
 * Secure Comms CLI parser and typing cadence helpers (Cyberpunk spec 7.7). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { runCommand, typeDelays } from './cli.ts'

const IDS = ['email', 'github', 'linkedin', 'resume']

describe('runCommand', () => {
  it('resolves a known channel id', () => {
    const res = runCommand('email', IDS)
    assert.equal(res.kind, 'ok')
    assert.deepEqual(res.channels, ['email'])
    assert.ok(res.lines.length > 0)
  })

  it('trims and lowercases input', () => {
    const res = runCommand('  EMAIL ', IDS)
    assert.equal(res.kind, 'ok')
    assert.deepEqual(res.channels, ['email'])
  })

  it('returns every channel for all', () => {
    const res = runCommand('all', IDS)
    assert.equal(res.kind, 'ok')
    assert.deepEqual(res.channels, IDS)
  })

  it('returns clear kind for clear', () => {
    const res = runCommand('clear', IDS)
    assert.equal(res.kind, 'clear')
    assert.deepEqual(res.lines, [])
  })

  it('returns info listing commands for help and empty input', () => {
    for (const cmd of ['help', '', '   ']) {
      const res = runCommand(cmd, IDS)
      assert.equal(res.kind, 'info')
      const joined = res.lines.join(' ')
      assert.match(joined, /email/i)
      assert.match(joined, /all/i)
      assert.match(joined, /clear/i)
    }
  })

  it('returns err with a help hint for unknown commands', () => {
    const res = runCommand('rm -rf /', IDS)
    assert.equal(res.kind, 'err')
    assert.match(res.lines.join(' '), /help/i)
  })

  it('handles 500-character garbage input without throwing', () => {
    const big = 'x'.repeat(500)
    const res = runCommand(big, IDS)
    assert.equal(res.kind, 'err')
    assert.match(res.lines.join(' '), /help/i)
  })
})

describe('typeDelays', () => {
  it('returns deterministic delays in 22..48 ms per character', () => {
    const a = typeDelays('abc', 1)
    const b = typeDelays('abc', 1)
    assert.equal(a.length, 3)
    assert.deepEqual(a, b)
    for (const ms of a) {
      assert.ok(ms >= 22 && ms <= 48, `expected 22..48, got ${ms}`)
    }
  })
})
