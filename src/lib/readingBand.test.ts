/**
 * The gig archive's reading band (shard reader spec 5.4). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickReading } from './readingBand.ts'

// An 800px viewport: the band runs from 360px (45%) to 400px (50%).
const VH = 800

describe('pickReading', () => {
  it('picks the row crossing the band', () => {
    const rows = [
      { id: 'one', top: -200, bottom: 100 },
      { id: 'two', top: 120, bottom: 420 },
      { id: 'three', top: 440, bottom: 740 },
    ]
    assert.equal(pickReading(rows, VH), 'two')
  })

  it('picks a row that covers the whole band', () => {
    assert.equal(pickReading([{ id: 'tall', top: -500, bottom: 1200 }], VH), 'tall')
  })

  it('picks the row with more of the band when two straddle it', () => {
    const rows = [
      { id: 'upper', top: 0, bottom: 370 },
      { id: 'lower', top: 370, bottom: 700 },
    ]
    assert.equal(pickReading(rows, VH), 'lower')
  })

  it('returns null when no row crosses the band', () => {
    const rows = [
      { id: 'above', top: -300, bottom: 360 },
      { id: 'below', top: 400, bottom: 700 },
    ]
    assert.equal(pickReading(rows, VH), null)
    assert.equal(pickReading([], VH), null)
  })
})
