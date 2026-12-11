import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HOLD, tileOrder } from './transitions.ts'

describe('wipe transitions', () => {
  it('holds each kind as long as the mockup', () => {
    assert.deepEqual(HOLD, { blinds: 560, sweep: 480, tiles: 800 })
  })
  it('fills tiles in a snake, column by column', () => {
    // 2 columns x 3 rows, row-major: col 0 goes down, col 1 comes back up
    assert.deepEqual(tileOrder(2, 3), [0, 5 / 6, 1 / 6, 4 / 6, 2 / 6, 3 / 6])
    for (const d of tileOrder(5, 4)) assert.ok(d >= 0 && d < 1)
  })
})
