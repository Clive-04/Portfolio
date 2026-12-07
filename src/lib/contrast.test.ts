/**
 * Worst-case text contrast: the dark scrim over a white photo pixel. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { composite, contrastRatio, type RGB } from './contrast.ts'
import { scenes } from '../content/scenes.ts'

const SCRIM: RGB = [4, 7, 9]
const WHITE: RGB = [255, 255, 255]
const TEXT_SECONDARY: RGB = [0xa9, 0xb5, 0xbd] // --cp-muted-steel

describe('contrast', () => {
  it('composites a translucent color over a backdrop', () => {
    const out = composite(SCRIM, 0.88, WHITE)
    const want = [34, 37, 38]
    out.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= 1, `channel ${i}: ${v}`))
  })

  it('holds 4.5:1 for secondary text on every text surface over white', () => {
    const alphas: Array<[string, number]> = [
      ['shard', 0.88],
      ['hologram text', 0.92],
      ...Object.entries(scenes).map(([id, s]): [string, number] => [`scene ${id}`, s.scrim]),
    ]
    for (const [name, alpha] of alphas) {
      const ratio = contrastRatio(TEXT_SECONDARY, composite(SCRIM, alpha, WHITE))
      assert.ok(ratio >= 4.5, `${name} (${alpha}): ${ratio.toFixed(2)}`)
    }
  })
})
