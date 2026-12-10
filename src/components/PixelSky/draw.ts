import { EFFECT_MS, LAYER_FACTORS, SKY_PALETTES, type Scene } from '../../lib/sky.ts'

type Offsets = Record<keyof typeof LAYER_FACTORS, { x: number; y: number }>

/** Paints one frame, back to front. Every coordinate is rounded so edges stay crisp. */
export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, offsets: Offsets, nowMs: number): void {
  const { w, h } = scene
  const palette = SKY_PALETTES[scene.theme]
  const a = palette.accents
  const rect = (color: string, x: number, y: number, rw: number, rh: number) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), rw, rh)
  }

  const bandH = Math.ceil(h / palette.bands.length)
  palette.bands.forEach((color, i) => rect(color, 0, i * bandH, w, bandH))

  if (scene.theme === 'night') {
    const o = offsets.orb
    const mx = w * 0.82 + o.x
    const my = h * 0.16 + o.y
    // Crescent = pixel disc minus an offset disc, so the sky shows through the bite (no painted hole).
    for (let dy = -10; dy <= 10; dy++) {
      for (let dx = -10; dx <= 10; dx++) {
        const d = dx * dx + dy * dy
        const lit = d <= 49 && (dx - 4) ** 2 + (dy + 3) ** 2 > 36
        if (lit) rect(a.moon, mx + dx, my + dy, 1, 1)
        else if (d <= 100) {
          ctx.globalAlpha = 0.12
          rect(a.glow, mx + dx, my + dy, 1, 1)
          ctx.globalAlpha = 1
        }
      }
    }
    for (const s of scene.stars) {
      // Twinkling stars swap between two frames every half period.
      const dim = s.twinkle && Math.floor((nowMs + s.phase) / (s.period / 2)) % 2 === 1
      rect(s.bright && !dim ? a.starBright : a.starDim, s.x + offsets.far.x, s.y + offsets.far.y, dim ? 1 : s.bright ? 2 : 1, dim ? 1 : s.bright ? 2 : 1)
    }
  }

  scene.clouds.forEach((c, i) => {
    const o = i >= 3 ? offsets.near : offsets.far
    const x = c.x + c.nx + o.x
    const y = c.y + c.ny + o.y
    rect(a.cloud, x, y + 2, c.w, c.h - 4)
    rect(a.cloud, x + 3, y, c.w - 8, 2)
    rect(a.cloud, x + 6, y - 2, Math.round(c.w / 3), 2)
    rect(a.cloudShade, x + 1, y + c.h - 2, c.w - 2, 2)
  })

  const flap = Math.floor(nowMs / 220) % 2
  for (const b of scene.birds) {
    const x = b.x + offsets.near.x
    const y = b.y + offsets.near.y
    rect(a.birds, x, y + (flap ? 0 : 1), 1, 1)
    rect(a.birds, x + 1, y + 1, 1, 1)
    rect(a.birds, x + 2, y + (flap ? 0 : 1), 1, 1)
  }

  const column = (heights: number[], color: string, o: { x: number; y: number }) => {
    ctx.fillStyle = color
    for (let x = 0; x < w; x++) {
      const hh = heights[Math.min(w - 1, Math.max(0, x - Math.round(o.x)))]
      // Extend below the canvas so vertical parallax never exposes a gap.
      ctx.fillRect(x, Math.round(h - hh + o.y), 1, hh + 32)
    }
  }
  column(scene.hills, palette.far, offsets.hills)
  column(scene.ridge, palette.ridge, offsets.ridge)
  for (const win of scene.windows) rect(a.glow, win.x + offsets.ridge.x, win.y + offsets.ridge.y, 1, 1)

  if (scene.theme === 'night') {
    scene.fireflies.forEach((f) => {
      if (Math.floor((nowMs + f.phase) / (f.period / 2)) % 2 === 0) {
        rect(a.glow, f.x + offsets.fireflies.x, f.y + offsets.fireflies.y, 1, 1)
      }
    })
  }

  for (const e of scene.effects) {
    const p = e.age / EFFECT_MS[scene.theme]
    if (e.kind === 'sparkle') {
      const r = 1 + Math.round(p * 4)
      rect(a.cloud, e.x - r, e.y, r * 2 + 1, 1)
      rect(a.cloud, e.x, e.y - r, 1, r * 2 + 1)
    } else {
      // Shooting star: a head moving down-left with a fading diagonal tail.
      const hx = e.x - p * 40
      const hy = e.y + p * 20
      for (let i = 0; i < 8; i++) {
        ctx.globalAlpha = 1 - i / 8
        rect(i === 0 ? a.starBright : a.glow, hx + i * 2, hy - i, 1, 1)
      }
      ctx.globalAlpha = 1
    }
  }
}
