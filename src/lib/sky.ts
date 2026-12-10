/**
 * Scene model for the Pixel design's sky canvas: clouds, birds, stars, fireflies,
 * a horizon silhouette and click effects. Pure (no DOM), so it can be tested;
 * the canvas component draws it. All positions are in backing-pixel units.
 */
import type { ColorTheme } from './preferences.ts'

/** Integer pixel scale: the backing canvas is the viewport divided by this. */
export function skyScale(width: number, height: number): number {
  return Math.min(6, Math.max(2, Math.floor(Math.min(width / 320, height / 180))))
}

export function backingSize(width: number, height: number, scale: number): { w: number; h: number } {
  return { w: Math.ceil(width / scale), h: Math.ceil(height / scale) }
}

export interface SkyPalette {
  bands: readonly string[]
  far: string
  ridge: string
  /** Theme-specific colors: cloud, cloudShade, birds (Day); moon, starBright, starDim, glow (Night). */
  accents: Record<string, string>
}

export const SKY_PALETTES: Record<ColorTheme, SkyPalette> = {
  day: {
    bands: ['#2f7fd6', '#4e9be6', '#74b6ef', '#a6d6f6'],
    far: '#7fb0c8',
    ridge: '#3f8a5e',
    accents: { cloud: '#fffdf3', cloudShade: '#cfe3f4', birds: '#17324d' },
  },
  night: {
    bands: ['#0b1430', '#16224a', '#2a2f63', '#4a3a6e'],
    far: '#1c2a4a',
    ridge: '#0f1a2c',
    accents: { moon: '#fff6d8', starBright: '#fff6d8', starDim: '#9fb4e0', glow: '#ffd45a' },
  },
}

/** How far each layer shifts with the cursor and scroll. */
export const LAYER_FACTORS = { sky: 0, orb: 0.02, far: 0.06, hills: 0.12, near: 0.2, ridge: 0.3, fireflies: 0.45 } as const

/** Offset in logical px for a layer: cursor shifts both axes, scroll shifts y. */
export function parallaxOffset(
  factor: number,
  cursor: { x: number; y: number } | null,
  view: { w: number; h: number },
  scrollY: number,
): { x: number; y: number } {
  const k = 8 * (factor / 0.45)
  const x = cursor ? ((cursor.x - view.w / 2) / (view.w / 2)) * k : 0
  const y = cursor ? ((cursor.y - view.h / 2) / (view.h / 2)) * k : 0
  return { x, y: y - (Math.min(scrollY, 2000) / 2000) * 24 * factor }
}

export interface Cloud { x: number; y: number; w: number; h: number; speed: number; nx: number; ny: number }
export interface Bird { x: number; y: number }
/** `twinkle` stars swap between two frames every `period / 2` ms (offset by `phase`). */
export interface Star { x: number; y: number; bright: boolean; twinkle: boolean; period: number; phase: number }
export interface Firefly { x: number; y: number; vx: number; vy: number; period: number; phase: number; fleeMs: number; fx: number; fy: number }
export interface Effect { x: number; y: number; age: number; kind: 'sparkle' | 'star' }

export interface Scene {
  theme: ColorTheme
  w: number
  h: number
  clouds: Cloud[]
  birds: Bird[]
  stars: Star[]
  fireflies: Firefly[]
  effects: Effect[]
  /** Far-hills height (up to 40px) above the canvas bottom, one entry per column. */
  hills: number[]
  /** Near-ridge height (treeline and village roofs, up to 28px), same units; hills + ridge stay within 22% of the height. */
  ridge: number[]
  /** Lit windows (Night), in canvas coordinates. */
  windows: Array<{ x: number; y: number }>
  time: number
  nextFlock: number
  /** mulberry32 state, kept on the scene so same seed gives the same scene. */
  rng: number
}

/** Effect length in ms, per theme. */
export const EFFECT_MS: Record<ColorTheme, number> = { day: 320, night: 700 }

function random(scene: Scene): number {
  scene.rng = (scene.rng + 0x6d2b79f5) >>> 0
  let t = scene.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function makeHorizon(scene: Scene): void {
  const { w, h } = scene
  const cap = Math.floor(h * 0.22)
  const scale = Math.min(1, cap / 68) // far hills 40px + ridge 28px, squeezed on short canvases
  const ridgeMax = Math.floor(28 * scale)
  const p1 = random(scene) * 6.28
  const p2 = random(scene) * 6.28
  for (let x = 0; x < w; x++) {
    scene.hills.push(Math.floor(40 * scale * (0.55 + 0.45 * Math.sin(x / 41 + p1))))
    // Treeline stays under ridgeMax so village roofs have room on top.
    scene.ridge.push(Math.floor(22 * scale * (0.55 + 0.45 * Math.sin(x / 6 + p2) * Math.sin(x / 23))))
  }
  // Village: small roofs sitting on the ridge; Night lights 6-8 of the 8 houses.
  const houses: Array<{ x: number; base: number }> = []
  for (let i = 0; i < 8; i++) {
    const x = Math.max(0, Math.min(w - 9, Math.floor(w * 0.1 + random(scene) * w * 0.8 - 4)))
    houses.push({ x, base: scene.ridge[x + 4] })
  }
  for (const { x, base } of houses) {
    for (let i = 0; i < 9; i++) scene.ridge[x + i] = Math.min(ridgeMax, base + 6 - Math.abs(i - 4))
  }
  if (scene.theme === 'night') {
    const lit = 6 + Math.floor(random(scene) * 3)
    for (const { x, base } of houses.slice(0, lit)) scene.windows.push({ x: x + 4, y: h - Math.min(ridgeMax, base + 3) })
  }
}

export function createScene(theme: ColorTheme, w: number, h: number, seed: number): Scene {
  const scene: Scene = {
    theme, w, h, clouds: [], birds: [], stars: [], fireflies: [], effects: [],
    hills: [], ridge: [], windows: [], time: 0, nextFlock: 0, rng: seed >>> 0,
  }
  makeHorizon(scene)
  if (theme === 'day') {
    for (let i = 0; i < 6; i++) {
      const near = i >= 3
      const cw = Math.round((near ? 40 : 24) + random(scene) * 16)
      scene.clouds.push({
        x: random(scene) * w, y: Math.round(h * (near ? 0.2 : 0.08) + random(scene) * h * 0.15),
        w: cw, h: near ? 12 : 8, speed: near ? 6 : 3, nx: 0, ny: 0,
      })
    }
    scene.nextFlock = 12000 + random(scene) * 8000
  } else {
    const count = Math.round((w * h) / 900)
    for (let i = 0; i < count; i++) {
      const twinkle = random(scene) < 0.15
      scene.stars.push({
        x: Math.floor(random(scene) * w), y: Math.floor(random(scene) * h * 0.7), bright: random(scene) < 0.25,
        twinkle, period: 1600 + random(scene) * 2400, phase: random(scene) * 4000,
      })
    }
    for (let i = 0; i < 14; i++) {
      const angle = random(scene) * Math.PI * 2
      scene.fireflies.push({
        x: random(scene) * w, y: h * 0.6 + random(scene) * h * 0.4,
        vx: Math.cos(angle) * 4, vy: Math.sin(angle) * 4,
        period: 1200 + random(scene) * 1200, phase: random(scene) * 2400, fleeMs: 0, fx: 0, fy: 0,
      })
    }
  }
  return scene
}

/** Advances the scene by `dtMs` and mutates it. `pointer` is in scene coordinates, or null. */
export function stepScene(scene: Scene, dtMs: number, pointer: { x: number; y: number } | null): void {
  const dt = dtMs / 1000
  scene.time += dtMs

  for (const c of scene.clouds) {
    c.x -= c.speed * dt
    if (c.x + c.w < 0) c.x = scene.w
    let tx = 0
    let ty = 0
    if (pointer) {
      const dx = c.x + c.w / 2 - pointer.x
      const dy = c.y + c.h / 2 - pointer.y
      const d = Math.hypot(dx, dy)
      if (d < 32) { tx = d ? (dx / d) * 4 : 4; ty = d ? (dy / d) * 4 : 0 }
    }
    const ease = Math.min(1, dtMs / 200)
    c.nx += (tx - c.nx) * ease
    c.ny += (ty - c.ny) * ease
  }

  if (scene.theme === 'day') {
    scene.nextFlock -= dtMs
    if (scene.nextFlock <= 0) {
      const y = scene.h * (0.1 + random(scene) * 0.2)
      for (let i = 0; i < 3; i++) scene.birds.push({ x: -6 - i * 9, y: Math.round(y + (i % 2) * 5) })
      scene.nextFlock = 12000 + random(scene) * 8000
    }
    for (const b of scene.birds) b.x += 18 * dt
    scene.birds = scene.birds.filter((b) => b.x <= scene.w)
  }

  const top = scene.h * 0.6
  for (const f of scene.fireflies) {
    if (pointer) {
      const dx = f.x - pointer.x
      const dy = f.y - pointer.y
      const d = Math.hypot(dx, dy)
      if (d < 40) {
        f.fleeMs = 600
        f.fx = d ? dx / d : 1
        f.fy = d ? dy / d : 0
      }
    }
    if (f.fleeMs > 0) {
      f.x += f.fx * 30 * dt
      f.y += f.fy * 30 * dt
      f.fleeMs -= dtMs
    } else {
      f.x += f.vx * dt
      f.y += f.vy * dt
    }
    if (f.x < 0) f.x += scene.w
    else if (f.x > scene.w) f.x -= scene.w
    if (f.y < top) f.y += scene.h - top
    else if (f.y > scene.h) f.y -= scene.h - top
  }

  for (const e of scene.effects) e.age += dtMs
  scene.effects = scene.effects.filter((e) => e.age < EFFECT_MS[scene.theme])
}

/** Starts a click effect (Day sparkle, Night shooting star); ignored while 3 are live. */
export function addEffect(scene: Scene, x: number, y: number): void {
  if (scene.effects.length >= 3) return
  scene.effects.push({ x, y, age: 0, kind: scene.theme === 'day' ? 'sparkle' : 'star' })
}

/** True for clicks on the page background (the canvas itself ignores pointer events). */
export function isSkyClick(target: Pick<Element, 'tagName'> | null): boolean {
  return target !== null && ['HTML', 'BODY', 'MAIN', 'SECTION', 'FOOTER'].includes(target.tagName.toUpperCase())
}
