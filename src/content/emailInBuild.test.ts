/**
 * The full email address must never be one string in the built site (it is assembled at
 * render time). Needs a build first: `npm run build && npm test`. With no dist/ folder the
 * test fails rather than passing on nothing.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { profile } from './profile.ts'

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* files(path)
    else yield path
  }
}

describe('built site', () => {
  it('never contains the full email address as one string', () => {
    assert.ok(profile.email, 'profile has an email')
    const address = `${profile.email.user}@${profile.email.domain}`
    const found = [...files('dist')].filter((path) => /\.(html|js|css|json|txt|xml|svg|webmanifest)$/.test(path) && readFileSync(path, 'utf8').includes(address))
    assert.deepEqual(found, [])
  })
})
