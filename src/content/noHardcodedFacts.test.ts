/**
 * Profile facts live in src/content/profile.ts: no component source repeats them. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { profile } from './profile.ts'

const root = new URL('../components', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
  .map((f) => ({ f, text: readFileSync(join(root, f), 'utf8') }))

/** Code lines only: comments and the Manila time helper names are not displayed facts. */
const code = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n')
    .replace(/(?:use|is)Manila\w*/g, '')

describe('profile facts', () => {
  it('has the location, status and short school name', () => {
    assert.equal(profile.location, 'Manila')
    assert.equal(profile.status, 'Open to internships')
    assert.equal(profile.education.short, 'FEU Tech')
  })
  it('no component source contains the literal Manila', () => {
    const bad = sources.filter((s) => /Manila/.test(code(s.text))).map((s) => s.f)
    assert.deepEqual(bad, [])
  })
  it('no Cyberpunk component repeats the status text', () => {
    const bad = sources.filter((s) => /Open to internships/.test(code(s.text)) && /IdentityCard|IdentitySection/.test(s.f)).map((s) => s.f)
    assert.deepEqual(bad, [])
  })
})
