/** Tests for settleWithin: the gate's "wait for the photo and font, but never forever" (spec §9, A1). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { settleWithin } from './settle.ts'

const after = (ms: number, value?: unknown) => new Promise((r) => setTimeout(() => r(value), ms))
const never = new Promise(() => {})

describe('settleWithin', () => {
  it('is ready when everything settles in time', async () => {
    assert.equal(await settleWithin([after(5), after(10)], 200), 'ready')
  })

  it('times out when something never settles', async () => {
    assert.equal(await settleWithin([after(5), never], 30), 'timeout')
  })

  it('counts a rejection as settled (a broken image never blocks the gate)', async () => {
    assert.equal(await settleWithin([Promise.reject(new Error('decode failed')), after(5)], 200), 'ready')
  })

  it('is ready at once with nothing to wait for', async () => {
    assert.equal(await settleWithin([], 50), 'ready')
  })
})
