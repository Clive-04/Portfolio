import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatManila, isManilaDaytime, manilaHour, msToNextSecond } from './useManilaTime.ts'

// 2026-12-05 07:07:09 UTC is 15:07:09 in Manila (UTC+8).
const at = new Date(Date.UTC(2026, 11, 5, 7, 7, 9, 250))

test('default format is minutes only, as Pixel shows it', () => {
  assert.equal(formatManila(at, false), '3:07 PM')
})

test('seconds format is hh:mm:ss with a fixed-width hour', () => {
  assert.equal(formatManila(at, true), '03:07:09 PM')
  assert.equal(formatManila(new Date(Date.UTC(2026, 11, 5, 0, 0, 0)), true), '08:00:00 AM')
})

test('the next tick lands on the next whole second', () => {
  assert.equal(msToNextSecond(1_000_250), 750)
  assert.equal(msToNextSecond(1_000_000), 1000)
  assert.equal(msToNextSecond(1_000_999), 1)
})

test('manilaHour converts UTC to Manila (UTC+8)', () => {
  assert.equal(manilaHour(new Date('2026-12-10T00:30:00Z')), 8)
  assert.equal(manilaHour(new Date('2026-12-10T16:00:00Z')), 0)
})

test('isManilaDaytime boundaries', () => {
  assert.equal(isManilaDaytime(5), false)
  assert.equal(isManilaDaytime(6), true)
  assert.equal(isManilaDaytime(17), true)
  assert.equal(isManilaDaytime(18), false)
  assert.equal(isManilaDaytime(0), false)
})
