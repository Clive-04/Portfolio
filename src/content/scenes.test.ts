/**
 * Section photo backdrops (shard reader v2 spec 5.2). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { describe, it } from 'node:test'
import { scenes } from './scenes.ts'
import { sections } from './sections.ts'

describe('Section scenes', () => {
  it('has one scene for every section id', () => {
    assert.deepEqual(Object.keys(scenes).sort(), sections.map((s) => s.id).sort())
  })

  it('points every scene at a file under public/, with a decorative alt and a credit', () => {
    for (const [id, scene] of Object.entries(scenes)) {
      assert.ok(existsSync(new URL(`../../public${scene.src}`, import.meta.url)), `${id}: ${scene.src} is missing`)
      assert.equal(scene.alt, '')
      assert.ok(scene.credit.photographer && scene.credit.url.startsWith('https://unsplash.com/'), `${id}: credit`)
      assert.ok(scene.scrim > 0 && scene.scrim < 1, `${id}: scrim`)
      assert.ok(scene.light > 0 && scene.light < scene.scrim && scene.scrim < 1, `${id}: the scrim is strongest where the text sits and lighter elsewhere`)
      assert.ok(scene.side === 'top' || scene.side === 'left', `${id}: side`)
    }
  })
})
