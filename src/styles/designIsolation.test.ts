/**
 * Guards the design-mode ownership model (docs/design/design-mode-ownership.md):
 *
 * - tokens.css `:root` holds only values both designs share (spacing, type
 *   scale, weights, motion timing, layout), never a design's look;
 * - cyberpunk-tokens.css only ever targets the Cyberpunk design, whose stored
 *   value is still `classic`;
 * - Pixel never reads a Cyberpunk token;
 * - the Cyberpunk semantic text pairs meet WCAG AA.
 *
 * Run with `npm test`. The CSS is read as text, so no browser is needed.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')

interface Rule {
  /** Enclosing at-rules, outermost first (e.g. ["@media (forced-colors: active)"]). */
  at: string[]
  selector: string
  body: string
}

/** A small CSS reader: comments stripped, nested at-rules followed, enough for token files. */
function rules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: Rule[] = []
  const walk = (src: string, at: string[]) => {
    let i = 0
    while (i < src.length) {
      const open = src.indexOf('{', i)
      if (open === -1) return
      const prelude = src.slice(i, open).trim()
      let depth = 1
      let j = open + 1
      while (j < src.length && depth) {
        if (src[j] === '{') depth++
        else if (src[j] === '}') depth--
        j++
      }
      const body = src.slice(open + 1, j - 1)
      if (prelude.startsWith('@')) walk(body, [...at, prelude])
      else out.push({ at, selector: prelude, body })
      i = j
    }
  }
  walk(text, [])
  return out
}

/** Custom properties a rule declares, as { name: value }. */
function declarations(body: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) found[m[1]] = m[2].trim()
  return found
}

/** Splits a selector list on its top-level commas (not the ones inside :is(…) or :not(…)). */
function selectors(list: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++
    else if (list[i] === ')') depth--
    else if (list[i] === ',' && depth === 0) {
      parts.push(list.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(list.slice(start).trim())
  return parts
}

const CYBERPUNK_SCOPE = /^html\[data-design="classic"\]|^html:not\(\[data-design\]\)/

describe('tokens.css (shared)', () => {
  const shared = rules(read('tokens.css'))

  it('declares no design presentation on the unqualified root', () => {
    const presentation = /^--(color|gradient|shadow|texture|glow|spotlight|radius|tracking)-?/
    for (const rule of shared) {
      for (const name of Object.keys(declarations(rule.body))) {
        assert.doesNotMatch(name, presentation, `${name} belongs in a design token file, not tokens.css`)
      }
      assert.doesNotMatch(rule.body, /color-scheme\s*:/, 'color-scheme is set per design')
    }
  })

  it('still provides the shared scale every design reads', () => {
    const names = Object.keys(declarations(shared[0].body))
    for (const name of ['--space-4', '--text-base', '--weight-bold', '--motion-duration-fast', '--content-max', '--font-sans']) {
      assert.ok(names.includes(name), name)
    }
  })
})

describe('cyberpunk-tokens.css', () => {
  const css = read('cyberpunk-tokens.css')
  const cp = rules(css)

  it('only targets the Cyberpunk design (stored value "classic") or the no-script fallback', () => {
    assert.ok(cp.length > 0)
    for (const rule of cp) {
      for (const part of selectors(rule.selector)) {
        assert.match(part, CYBERPUNK_SCOPE, `unscoped selector: ${part}`)
      }
    }
  })

  it('never mentions the pixel design', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /pixel/i)
  })

  it('no longer carries the original Classic teal palette', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /#2ec4b0|#5fd3c3|#0b1615|46 196 176/i)
  })

  it('uses Chakra Petch UI for display text', () => {
    const base = Object.assign({}, ...cp.filter((r) => r.at.length === 0).map((r) => declarations(r.body)))
    assert.match(base['--cp-font-display'] ?? '', /^"Chakra Petch UI"/)
  })

  it('defines the semantic foundation tokens', () => {
    const names = new Set(cp.flatMap((rule) => Object.keys(declarations(rule.body))))
    const required = [
      // surfaces
      '--cp-surface-page', '--cp-surface-panel', '--cp-surface-raised',
      // text
      '--cp-text-primary', '--cp-text-muted', '--cp-text-inverse',
      // primary action
      '--cp-action', '--cp-action-hover', '--cp-action-active', '--cp-on-action',
      // holographic data, warning, error
      '--cp-data', '--cp-warning', '--cp-error',
      // borders and keylines
      '--cp-border-subtle', '--cp-border-control', '--cp-keyline',
      // focus
      '--cp-focus-color', '--cp-focus-width', '--cp-focus-offset',
      // shadows
      '--cp-shadow-hard', '--cp-glow-action', '--cp-glow-data',
      // scanlines and grid
      '--cp-scanlines', '--cp-grid',
      // depth
      '--cp-perspective', '--cp-depth-1', '--cp-depth-2', '--cp-depth-3',
      // motion
      '--cp-duration-fast', '--cp-duration-base', '--cp-ease-snap',
      // interaction (acquire, press, magnet, pulse, decode)
      '--cp-bracket-size', '--cp-bracket-size-sm', '--cp-bracket-width',
      '--cp-acquire-offset', '--cp-acquire-lock', '--cp-press-depth', '--cp-magnet-max',
      '--cp-base-edge', '--cp-pulse-duration', '--cp-decode-duration',
      // typography roles
      '--cp-font-display', '--cp-font-body', '--cp-font-data',
      // red structure roles (D5)
      '--cp-structure', '--cp-structure-dim', '--cp-hazard',
    ]
    for (const name of required) assert.ok(names.has(name), `missing ${name}`)
  })

  it('switches effects off under reduced motion, more contrast, and forced colors', () => {
    const inside = (query: RegExp) =>
      Object.assign({}, ...cp.filter((r) => r.at.some((a) => query.test(a))).map((r) => declarations(r.body)))
    const reduced = inside(/prefers-reduced-motion:\s*reduce/)
    assert.equal(reduced['--cp-depth-3'], '0px')
    assert.equal(reduced['--cp-press-depth'], '0px')
    assert.equal(reduced['--cp-magnet-max'], '0px')
    assert.match(reduced['--cp-duration-base'] ?? '', /^0\.01ms$/)
    for (const query of [/prefers-contrast:\s*more/, /forced-colors:\s*active/]) {
      const tokens = inside(query)
      assert.equal(tokens['--cp-scanlines'], 'none', String(query))
      assert.equal(tokens['--cp-grid'], 'none', String(query))
    }
  })

  it('keeps the Cyberpunk text pairs at WCAG AA (4.5:1) and controls at 3:1', () => {
    const base = Object.assign({}, ...cp.filter((r) => r.at.length === 0).map((r) => declarations(r.body)))
    const hex = (name: string): string => {
      const value = base[name]
      const ref = value?.match(/^var\((--[\w-]+)\)$/)
      if (ref) return hex(ref[1])
      assert.match(value ?? '', /^#[0-9a-fA-F]{6}$/, `${name} must resolve to a hex color`)
      return value
    }
    const luminance = (h: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [luminance(hex(a)), luminance(hex(b))].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const surfaces = ['--cp-surface-page', '--cp-surface-panel', '--cp-surface-raised']
    for (const surface of surfaces) {
      for (const text of ['--cp-text-primary', '--cp-text-muted', '--cp-action', '--cp-data', '--cp-error', '--cp-structure']) {
        assert.ok(ratio(text, surface) >= 4.5, `${text} on ${surface}: ${ratio(text, surface).toFixed(2)}`)
      }
      assert.ok(ratio('--cp-border-control', surface) >= 3, `--cp-border-control on ${surface}`)
      assert.ok(ratio('--cp-focus-color', surface) >= 3, `--cp-focus-color on ${surface}`)
    }
    for (const fill of ['--cp-action', '--cp-action-hover', '--cp-action-active', '--cp-data']) {
      assert.ok(ratio('--cp-on-action', fill) >= 4.5, `--cp-on-action on ${fill}`)
    }
  })
})

describe('pixel-tokens.css', () => {
  it('never reads a Cyberpunk token', () => {
    assert.doesNotMatch(read('pixel-tokens.css'), /--cp-/)
  })

  it('only targets the pixel design', () => {
    for (const rule of rules(read('pixel-tokens.css'))) {
      for (const part of selectors(rule.selector)) assert.match(part, /\[data-design="pixel"\]/, part)
    }
  })
})

describe('cyberpunk-font.css', () => {
  it('declares only Chakra Petch UI at weights 500 and 700, self-hosted', () => {
    const css = read('cyberpunk-font.css')
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1])
    assert.ok(faces.length >= 4, `expected at least 4 @font-face blocks, found ${faces.length}`)
    for (const face of faces) {
      assert.match(face, /font-family:\s*"Chakra Petch UI"/)
      assert.match(face, /font-weight:\s*(500|700);/)
      assert.match(face, /font-display:\s*swap/)
      assert.doesNotMatch(face, /https?:/)
    }
  })

  it('is never used by the pixel design', () => {
    assert.doesNotMatch(read('pixel-tokens.css'), /Chakra/)
  })
})

describe('cyberpunk-base.css', () => {
  const css = read('cyberpunk-base.css')

  it('only targets the Cyberpunk design (stored value "classic") or the no-script fallback', () => {
    const all = rules(css)
    assert.ok(all.length > 0)
    for (const rule of all) {
      // Keyframe steps ("from", "to", "50%") are not element selectors, so they cannot reach Pixel.
      if (rule.at.some((at) => at.startsWith('@keyframes'))) continue
      for (const part of selectors(rule.selector)) assert.match(part, CYBERPUNK_SCOPE, `unscoped selector: ${part}`)
    }
  })

  it('never mentions the pixel design', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /pixel/i)
  })
})

describe('cyberpunk-stack.css', () => {
  const css = read('cyberpunk-stack.css')

  it('only targets the Cyberpunk design (stored value "classic")', () => {
    const all = rules(css)
    assert.ok(all.length > 0)
    for (const rule of all) {
      if (rule.at.some((at) => at.startsWith('@keyframes'))) continue
      for (const part of selectors(rule.selector)) assert.match(part, CYBERPUNK_SCOPE, `unscoped selector: ${part}`)
    }
  })

  it('never mentions the pixel design', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /pixel/i)
  })
})

describe('cyberpunk-glitch.css', () => {
  const css = read('cyberpunk-glitch.css')

  it('only targets the Cyberpunk design (stored value "classic")', () => {
    const all = rules(css)
    assert.ok(all.length > 0)
    for (const rule of all) {
      if (rule.at.some((at) => at.startsWith('@keyframes'))) continue
      for (const part of selectors(rule.selector)) assert.match(part, CYBERPUNK_SCOPE, `unscoped selector: ${part}`)
    }
  })

  it('never mentions the pixel design', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /pixel/i)
  })
})

describe('cyberpunk-interactions.css', () => {
  const css = read('cyberpunk-interactions.css')

  it('only targets the Cyberpunk design (stored value "classic")', () => {
    const all = rules(css)
    assert.ok(all.length > 0)
    for (const rule of all) {
      if (rule.at.some((at) => at.startsWith('@keyframes'))) continue
      for (const part of selectors(rule.selector)) assert.match(part, CYBERPUNK_SCOPE, `unscoped selector: ${part}`)
    }
  })

  it('never mentions the pixel design', () => {
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /pixel/i)
  })

  it('shows the brackets on focus everywhere and on hover only for fine pointers', () => {
    const all = rules(css)
    const hover = all.filter((r) => /:hover/.test(r.selector))
    assert.ok(hover.length > 0)
    for (const rule of hover) {
      assert.ok(rule.at.some((a) => /hover:\s*hover/.test(a) && /pointer:\s*fine/.test(a)), `hover outside fine-pointer media: ${rule.selector}`)
    }
    assert.ok(all.some((r) => /:focus-visible/.test(r.selector) && r.at.length === 0))
    assert.ok(all.some((r) => /:has\(:focus-visible\)/.test(r.selector) && r.at.length === 0))
  })

  it('fully owns the bracket pseudo-element, resetting what a component ::before might set', () => {
    const rule = rules(css).find((r) => r.at.length === 0 && /\[data-cp-acquire\]::before$/.test(r.selector))
    assert.ok(rule, 'base bracket rule not found')
    for (const reset of [
      /content:\s*""/, /width:\s*auto/, /height:\s*auto/, /background:\s*none/, /border-radius:\s*0/,
      /transform:\s*none/, /box-shadow:\s*none/, /filter:\s*none/, /clip-path:\s*none/,
      /z-index:\s*auto/, /margin:\s*0/, /animation:\s*none/,
    ]) assert.match(rule.body, reset)
  })

  it('draws solid CanvasText borders in forced colors', () => {
    const forced = rules(css).filter((r) => r.at.some((a) => /forced-colors:\s*active/.test(a)))
    assert.ok(forced.some((r) => /mask:\s*none/.test(r.body) && /CanvasText/.test(r.body)))
  })
})

describe('component styles', () => {
  /** The original Classic (teal and pine) values that must no longer reach shared rules. */
  const CLASSIC_LITERALS =
    /46 196 176|#46d3c0|#1aa391|#7ae0d2|#c9efe8|rgb\(1 121 111|rgb\(11 46 44|rgb\(17 33 31|rgb\(11 22 21|rgb\(4 32 29|rgb\(2 8 8|#f87171|#fbbf24|#34d399|176 196 222|255 255 255 \/ 0\.(08|1|14|35|4|45)\b/
  const MODULE_FILES = [
    '../App.module.css',
    '../components/ButtonLink/ButtonLink.module.css',
    '../components/AdventurerSheet/AdventurerSheet.module.css',
    '../components/ProjectCard/ProjectCard.module.css',
    '../components/ProjectCard/CaseStudy.module.css',
    '../components/SkillsMatrix/SkillsMatrix.module.css',
    '../components/CertificationList/CertificationList.module.css',
    '../components/Section/Section.module.css',
    '../components/SiteFooter/SiteFooter.module.css',
    '../components/SiteHeader/SiteHeader.module.css',
    '../components/PixelSky/PixelSky.module.css',
    '../components/PixelHud/PixelHud.module.css',
    '../components/PixelHero/PixelHero.module.css',
  ]

  /*
   * Kept on purpose: the pine wash over project screenshots. Pixel forces it to
   * opacity 0, so it never shows there, but removing it would still change
   * Pixel's computed style. Cyberpunk overrides it in ProjectCard.module.css.
   */
  const ALLOWED = new Set(['../components/ProjectCard/ProjectCard.module.css: .cover::after'])

  it('no Classic literal remains in an unscoped component rule', () => {
    const offenders: string[] = []
    for (const file of MODULE_FILES) {
      for (const rule of rules(read(file))) {
        const scoped = selectors(rule.selector).every((s) => /data-design="(classic|pixel)"/.test(s))
        const where = `${file}: ${rule.selector.replace(/\s+/g, ' ')}`
        if (!scoped && !ALLOWED.has(where) && CLASSIC_LITERALS.test(rule.body)) offenders.push(where)
      }
    }
    assert.deepEqual(offenders, [], `unscoped Classic literals:\n${offenders.join('\n')}`)
  })
})
