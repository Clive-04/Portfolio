/**
 * Stepped pixel scenery bands drawn as SVG markup (ported from the approved
 * mockup, docs/mockups/field-guide-fx.js). Seeded, so a band looks the same on
 * every visit. Animation delays are written as `data-d` (seconds), never as a
 * `style` attribute: the production CSP is `style-src 'self'`, so Scenery.tsx
 * applies them through the CSSOM after mount.
 */
export type BandName = 'pines' | 'grass' | 'skyline' | 'mountains' | 'crystals' | 'camp' | 'forest'
export interface Band { viewBox: string; body: string }

export function rand(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

const W60 = '0 0 320 60'
const W90 = '0 0 320 90'

function pineRow(r: () => number, color: string, base: number, minH: number, varH: number, step: number, skip = (_x: number) => false) {
  let p = ''
  for (let x = -4; x < 324; x += step + Math.floor(r() * step)) {
    if (skip(x)) continue
    const h = minH + Math.floor(r() * varH), top = base - h
    for (let i = 0; i < h - 3; i += 3) { const w = Math.max(1, Math.round((i / h) * 6)); p += `M${x - w} ${top + i}h${w * 2 + 1}v3h-${w * 2 + 1}z` }
    p += `M${x} ${base - 3}h1v3h-1z`
  }
  return `<path d="${p}" fill="${color}"/>`
}

function ridge90(base: number, amp: number, step: number, color: string, s: number) {
  let d = `M0 90 V${base}`
  for (let x = 0; x <= 320; x += step) { const y = Math.round((base - Math.abs(Math.sin(x / 37 + s) * Math.sin(x / 13 + s * 2)) * amp) / 2) * 2; d += ` H${x} V${y}` }
  return `<path d="${d} H320 V90 Z" fill="${color}"/>`
}

export const bands: Record<BandName, (seed: number) => Band> = {
  pines(seed) {
    const r = rand(seed), color = '#060f1b'; let d = ''
    for (let x = -4; x < 324; x += 5 + Math.floor(r() * 9)) {
      const h = 14 + Math.floor(r() * 30), top = 60 - h
      for (let i = 0; i < h - 4; i += 3) { const w = Math.max(1, Math.round((i / h) * 6)); d += `M${x - w} ${top + i}h${w * 2 + 1}v3h-${w * 2 + 1}z` }
    }
    return { viewBox: W60, body: `<path d="${d}" fill="${color}"/><rect y="54" width="320" height="6" fill="${color}"/>` }
  },
  grass(seed) {
    const r = rand(seed); let d = '', t = ''
    for (let x = 0; x < 320; x += 2) { const h = 6 + Math.floor(r() * 14); d += `M${x} ${60 - h}h2v${h}h-2z`; if (r() < .25) t += `M${x} ${60 - h}h2v2h-2z` }
    return { viewBox: W60, body: `<path d="${d}" fill="#0a2a22"/><path d="${t}" fill="#1d4a33"/>` }
  },
  skyline(seed) {
    const r = rand(seed); let d = '', w = ''
    for (let x = 0; x < 320;) {
      const bw = 10 + Math.floor(r() * 18), bh = 14 + Math.floor(r() * 36)
      d += `M${x} ${60 - bh}h${bw}v${bh}h-${bw}z`
      if (r() < .5) d += `M${x + 3} ${60 - bh - 4}h3v4h-3z`
      for (let wy = 60 - bh + 4; wy < 56; wy += 6) for (let wx = x + 2; wx < x + bw - 2; wx += 5) if (r() < .28) w += `<rect class="win" x="${wx}" y="${wy}" width="2" height="2" data-d="${(-r() * 6).toFixed(1)}"/>`
      x += bw + 1 + Math.floor(r() * 3)
    }
    return { viewBox: W60, body: `<path d="${d}" fill="#061020"/><g fill="#ffd28a">${w}</g>` }
  },
  mountains(seed) {
    const r = rand(seed)
    const ridge = (base: number, amp: number, step: number, color: string, s: number) => {
      let d = `M0 60 V${base}`
      for (let x = 0; x <= 320; x += step) { const y = Math.round((base - Math.abs(Math.sin(x / 41 + s) * Math.sin(x / 17 + s * 2)) * amp + (r() - .5) * 3) / 2) * 2; d += ` H${x} V${y}` }
      return `<path d="${d} H320 V60 Z" fill="${color}"/>`
    }
    return { viewBox: W60, body: ridge(30, 26, 4, '#132f4d', 1) + ridge(42, 18, 3, '#0b2036', 4) }
  },
  crystals(seed) {
    const r = rand(seed); let d = '', g = ''
    for (let x = 2; x < 320; x += 8 + Math.floor(r() * 16)) {
      const h = 8 + Math.floor(r() * 26)
      for (let i = 0; i < h; i += 2) { const w = Math.max(1, Math.round(((h - i) / h) * 3)); d += `M${x - w} ${60 - h + i}h${w * 2}v2h-${w * 2}z` }
      if (r() < .5) g += `<rect class="glint" x="${x - 1}" y="${60 - h + 2}" width="1" height="2" data-d="${(-r() * 4).toFixed(1)}"/>`
    }
    return { viewBox: W60, body: `<path d="${d}" fill="#2a1f55"/><g fill="#d9ccff">${g}</g>` }
  },
  /** Trainer camp at midnight: hills, pines, tent, lantern, string lights. */
  camp(seed) {
    const r = rand(seed)
    let s = ridge90(46, 24, 4, '#2a2258', 1) + ridge90(60, 12, 3, '#1d1a45', 3)
    s += pineRow(r, '#130f30', 82, 16, 22, 7, (x) => x > 150 && x < 250)
    s += '<rect y="80" width="320" height="10" fill="#120e2c"/><rect y="79" width="320" height="1" fill="#2a2258"/>'
    let t = ''
    for (let i = 0; i < 20; i += 2) { const w = Math.round(i * .9) + 1; t += `M${220 - w} ${60 + i}h${w * 2}v2h-${w * 2}z` }
    s += `<path d="${t}" fill="#3a2d6e"/><path d="M216 70h8v10h-8z" fill="#ff8a3d" class="flick"/><path d="M219 64h2v6h-2z" fill="#ffb36b" class="flick"/>`
    s += '<rect x="176" y="62" width="1" height="18" fill="#3b2a1e"/><rect x="174" y="59" width="5" height="4" fill="#ffe2a8" class="flick"/>'
    s += '<path d="M176 62 Q198 74 220 60" fill="none" stroke="#2a2258" stroke-width=".5"/>'
    for (let k = 0; k <= 12; k++) { const x = 176 + k * (44 / 12), y = 62 + Math.sin(Math.PI * k / 12) * 6; s += `<rect class="win" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="1.6" height="1.6" fill="${['#ffe2a8', '#73e6e8', '#b7f36b'][k % 3]}" data-d="${-k * .4}"/>` }
    s += '<rect x="186" y="77" width="14" height="3" fill="#4a3324"/><rect x="236" y="74" width="5" height="6" fill="#2c5d80"/>'
    return { viewBox: W90, body: s }
  },
  /** Forest training ground: two pine rows, posts, rock, grass. */
  forest(seed) {
    const r = rand(seed)
    let s = pineRow(r, '#123b33', 70, 26, 26, 6) + pineRow(r, '#0c2c26', 80, 18, 22, 7)
    for (const x of [58, 70, 252]) s += `<rect x="${x}" y="66" width="3" height="16" fill="#5b3b2a"/><rect x="${x - 1}" y="68" width="5" height="2" fill="#7a5238"/><rect x="${x - 1}" y="74" width="5" height="2" fill="#7a5238"/>`
    s += '<path d="M110 82h14v-3h-2v-2h-8v2h-4z" fill="#2b3d3a"/><path d="M112 77h6v1h-6z" fill="#3d6b2e"/><path d="M196 82h9v-2h-2v-2h-5v2h-2z" fill="#2b3d3a"/>'
    let g = ''
    for (let x = 0; x < 320; x += 2) { const h = 3 + Math.floor(r() * 7); g += `M${x} ${90 - h}h2v${h}h-2z` }
    s += `<rect y="82" width="320" height="8" fill="#0a221d"/><path d="${g}" fill="#0f3326"/>`
    return { viewBox: W90, body: s }
  },
}
