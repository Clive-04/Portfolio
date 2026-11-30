/**
 * Deep links: a first load at /#projects scrolls to that section once the page has rendered.
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applyDeepLink } from './deepLink.ts'

function fakeDocument(ids: string[]) {
  const calls: { id: string; options: unknown }[] = []
  const find = (id: string) => (ids.includes(id) ? { scrollIntoView: (options: unknown) => void calls.push({ id, options }) } : null)
  return { calls, find }
}

describe('applyDeepLink', () => {
  it('scrolls the named element into view at once, to its top', () => {
    const doc = fakeDocument(['projects'])
    assert.equal(applyDeepLink('#projects', doc.find), true)
    assert.deepEqual(doc.calls, [{ id: 'projects', options: { behavior: 'instant', block: 'start' } }])
  })

  it('ignores an empty hash, a bare #, and an unknown id', () => {
    const doc = fakeDocument(['projects'])
    for (const hash of ['', '#', '#nowhere']) assert.equal(applyDeepLink(hash, doc.find), false)
    assert.deepEqual(doc.calls, [])
  })

  it('decodes an encoded id and survives a malformed one', () => {
    const doc = fakeDocument(['a b'])
    assert.equal(applyDeepLink('#a%20b', doc.find), true)
    assert.equal(applyDeepLink('#%E0%A4%A', doc.find), false)
  })
})
