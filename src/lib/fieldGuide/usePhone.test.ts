import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { PHONE, rowEnd } from './usePhone.ts'

describe('rowEnd', () => {
  it('is the last card of the picked card’s row of two', () => {
    assert.deepEqual([0, 1, 2, 3].map((i) => rowEnd(i, 4)), [1, 1, 3, 3])
  })
  it('is the picked card itself when it sits alone in the last row', () => {
    assert.equal(rowEnd(6, 7), 6)
    assert.equal(rowEnd(0, 1), 0)
  })
})

describe('the phone breakpoint', () => {
  it('is the one phone.css uses, and the styles stay inside the Pixel design', () => {
    const css = readFileSync(new URL('../../styles/field-guide/phone.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim()
    assert.ok(css.startsWith(`@media ${PHONE} {\n  html[data-design="pixel"] {`))
  })
})
