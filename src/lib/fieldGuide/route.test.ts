import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { reached } from './route.ts'

describe('evolution route', () => {
  it('reaches every stop at or behind the traveler', () => {
    assert.deepEqual(reached(0.141, [0, 0.1, 0.2]), [true, true, false])
  })
  it('handles a route with no stops', () => {
    assert.deepEqual(reached(1, []), [])
  })
})
