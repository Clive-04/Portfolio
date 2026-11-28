/**
 * The gate's dive (spec 5.3): the shard docks into the socket, the hologram
 * breaks into points sampled from the photo's real pixels, and the points
 * either stream into the hero portrait (reform) or fade where they are.
 * React-free: Gate.tsx passes the elements in and gets the outcome back.
 */
import { shouldDock } from '../../lib/gate.ts'
import { particleBudget, samplePoints } from '../../lib/particles.ts'

export type DiveStep = 'shard' | 'dissolve' | 'reform' | 'fade'
export type DiveResult = 'reformed' | 'dissolved' | 'faded' | 'aborted'

/** Which steps to run. Reduced motion or no canvas: a plain fade. */
export function planDive(reducedMotion: boolean, canDock: boolean, hasCanvas: boolean): DiveStep[] {
  if (reducedMotion || !hasCanvas) return ['fade']
  return canDock ? ['shard', 'dissolve', 'reform'] : ['shard', 'dissolve']
}

/** The name block glides into the hero with a View Transition when the browser has one, else it just swaps. */
export function nameSwapMode(supportsViewTransition: boolean): 'morph' | 'swap' {
  return supportsViewTransition ? 'morph' : 'swap'
}

export interface DiveOptions {
  /** The gate's photo. */
  portrait: HTMLImageElement
  /** The hero's portrait box (`[data-identity-portrait]` in <main>), or null if the hero has none. */
  heroPortrait: HTMLElement | null
  /** The gate's name block and the hero's (both `[data-identity-name]`). */
  nameFrom: HTMLElement
  nameTo: HTMLElement | null
  /** The shard, the button it leaves from, and the socket it docks into. Null skips the shard. */
  shard: { el: Element; from: HTMLElement; to: HTMLElement } | null
  reducedMotion: boolean
  supportsViewTransition: boolean
  signal: AbortSignal
  /** Removes the gate right now (synchronously, so a View Transition can snapshot the result). */
  close: () => void
}

const SHARD_MS = 450
const DISSOLVE_MS = 1000
const REFORM_MS = 600
const FADE_POINTS_MS = 300
const FADE_MS = 200
/** Seeded, so the same points appear on every dive (and in tests). */
const SEED = 0x0c11e04

/** The pieces of the name block that glide into the hero one by one, so each keeps its own size. */
const NAME_PARTS = ['name', 'role', 'status'] as const

/** The name line (the block's first child), then the role and status lines. */
function namePart(block: HTMLElement, part: (typeof NAME_PARTS)[number]): HTMLElement | null {
  return part === 'name' ? (block.firstElementChild as HTMLElement | null) : block.querySelector<HTMLElement>(`[data-identity-part="${part}"]`)
}

function setPartNames(block: HTMLElement | null, on: boolean) {
  if (!block) return
  for (const part of NAME_PARTS) {
    const el = namePart(block, part)
    if (on) el?.style.setProperty('view-transition-name', `identity-${part}`)
    else el?.style.removeProperty('view-transition-name')
  }
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Waits `ms`, or less if the dive is aborted. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (window.clearTimeout(timer), resolve()), { once: true })
  })
}

/**
 * Calls `frame(t)` with t from 0 to 1 over `ms`, once per animation frame.
 * A timer backs it up, so a tab that stops painting (hidden) still finishes.
 */
function tween(ms: number, signal: AbortSignal, frame: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now()
    let raf = 0
    const end = () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(backup)
      resolve()
    }
    const backup = window.setTimeout(() => (frame(1), end()), ms + 250)
    signal.addEventListener('abort', end, { once: true })
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      frame(t)
      if (t < 1 && !signal.aborted) raf = requestAnimationFrame(step)
      else end()
    }
    raf = requestAnimationFrame(step)
  })
}

/** A Web Animation that also settles if the tab stops painting or the dive is aborted. */
function play(el: Element, keyframes: Keyframe[], ms: number, signal: AbortSignal, easing = 'ease-out'): Promise<void> {
  const animation = el.animate(keyframes, { duration: ms, easing, fill: 'forwards' })
  return Promise.race([animation.finished.then(() => undefined, () => undefined), wait(ms + 250, signal)])
}

/** The photo's opaque pixels as viewport points, or null if the canvas can't read it. */
function samplePortrait(img: HTMLImageElement): { xs: Float32Array; ys: Float32Array; rect: DOMRect } | null {
  const rect = img.getBoundingClientRect()
  const w = Math.round(rect.width)
  const h = Math.round(rect.height)
  if (!img.complete || img.naturalWidth === 0 || w === 0 || h === 0) return null
  try {
    const off = document.createElement('canvas')
    off.width = w
    off.height = h
    const ctx = off.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, w, h)
    const rgba = ctx.getImageData(0, 0, w, h).data
    const alpha = new Uint8ClampedArray(w * h)
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]
    const budget = particleBudget(window.innerWidth * window.innerHeight, navigator.hardwareConcurrency)
    const points = samplePoints(alpha, w, h, budget, SEED)
    if (points.length === 0) return null
    const xs = new Float32Array(points.length)
    const ys = new Float32Array(points.length)
    points.forEach((p, i) => ((xs[i] = rect.left + p.x), (ys[i] = rect.top + p.y)))
    return { xs, ys, rect }
  } catch {
    return null
  }
}

/** A fixed, full-viewport canvas outside the dialog, so it keeps drawing while the gate closes. */
function createLayer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(window.innerWidth * dpr)
  canvas.height = Math.round(window.innerHeight * dpr)
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.diveLayer = ''
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '2147483646', pointerEvents: 'none' })
  ctx.scale(dpr, dpr)
  document.body.append(canvas)
  return { canvas, ctx }
}

/** Draws every point; about one in eight is cold white, the rest cyan. */
function draw(ctx: CanvasRenderingContext2D, xs: Float32Array, ys: Float32Array, alpha: number) {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  ctx.globalAlpha = Math.max(0, alpha)
  ctx.fillStyle = 'rgb(0 240 255)'
  for (let i = 0; i < xs.length; i++) if (i % 8) ctx.fillRect(xs[i], ys[i], 1.6, 1.6)
  ctx.fillStyle = 'rgb(232 241 242)'
  for (let i = 0; i < xs.length; i += 8) ctx.fillRect(xs[i], ys[i], 1.6, 1.6)
}

/** Runs the dive and resolves with how it ended. The gate is always closed (or about to be) afterward. */
export async function runDive(opts: DiveOptions): Promise<DiveResult> {
  const { portrait, heroPortrait, nameFrom, nameTo, shard, reducedMotion, supportsViewTransition, signal, close } = opts
  const dialog = portrait.closest('dialog')
  const gatePortrait = portrait.closest<HTMLElement>('[data-identity-portrait]')
  const heroCard = heroPortrait?.parentElement ?? null
  const canDock = !!heroCard && shouldDock(heroCard.getBoundingClientRect(), window.innerHeight)
  // Diving mid swing-in: settle the arrival first, so the points come from the upright photo.
  gatePortrait?.getAnimations({ subtree: true }).forEach((a) => a.finish())
  const sample = reducedMotion ? null : samplePortrait(portrait)
  const layer = sample ? createLayer() : null
  const steps = planDive(reducedMotion, canDock, !!layer)

  const cleanup = () => {
    layer?.canvas.remove()
    heroPortrait?.getAnimations().forEach((a) => a.cancel())
    heroPortrait?.style.removeProperty('opacity')
    nameTo?.style.removeProperty('opacity')
    setPartNames(nameFrom, false)
    setPartNames(nameTo, false)
    delete document.documentElement.dataset.dive
  }
  const aborted = () => {
    cleanup()
    return 'aborted' as const
  }

  if (steps[0] === 'fade') {
    layer?.canvas.remove()
    if (dialog) await play(dialog, [{ opacity: 1 }, { opacity: 0 }], FADE_MS, signal)
    if (signal.aborted) return aborted()
    close()
    return 'faded'
  }

  // Both checked above: planDive returns 'fade' whenever there is no canvas.
  const { xs, ys, rect } = sample!
  const { ctx } = layer!

  // 1. Shard: slides from the Dive button into the socket, which lights up.
  if (shard) {
    const a = shard.from.getBoundingClientRect()
    const b = shard.to.getBoundingClientRect()
    const dx = b.left + b.width / 2 - (a.left + a.width / 2)
    const dy = b.top + b.height / 2 - (a.top + a.height / 2)
    const el = shard.el as HTMLElement
    Object.assign(el.style, { left: `${a.left + a.width / 2}px`, top: `${a.top + a.height / 2}px` })
    el.dataset.flying = ''
    await play(el, [{ transform: 'translate(-50%, -50%) scale(1.4)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(calc(${dx}px - 50%), calc(${dy}px - 50%)) scale(1)`, opacity: 1 }], SHARD_MS, signal, 'cubic-bezier(0.22, 1, 0.36, 1)')
    if (signal.aborted) return aborted()
    shard.to.dataset.lit = ''
  }

  // 2. Dissolve: the points replace the portrait, scatter with a sideways drift, and the gate turns see-through.
  // The hero's portrait and name block wait hidden, so the gate's copy never sits on top of them.
  heroPortrait?.style.setProperty('opacity', '0')
  nameTo?.style.setProperty('opacity', '0')
  // Drop the shard's held end frame, so the gate's own styles hide it with the rest of the controls.
  shard?.el.getAnimations().forEach((a) => a.cancel())
  if (gatePortrait) gatePortrait.style.visibility = 'hidden'
  if (dialog) dialog.dataset.stage = 'dissolve'
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const n = xs.length
  const sx = Float32Array.from(xs)
  const sy = Float32Array.from(ys)
  const vx = new Float32Array(n)
  const vy = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    // Outward from the center, each point a little different (deterministic, from its index).
    const jitter = 0.6 + ((i * 7919) % 1000) / 1000
    vx[i] = (sx[i] - cx) * 0.35 * jitter
    vy[i] = (sy[i] - cy) * 0.25 * jitter
  }
  const drift = Math.min(160, window.innerWidth * 0.12)
  await tween(DISSOLVE_MS, signal, (t) => {
    const e = easeOut(t)
    for (let i = 0; i < n; i++) {
      xs[i] = sx[i] + vx[i] * e + drift * t * t
      ys[i] = sy[i] + vy[i] * e
    }
    draw(ctx, xs, ys, 0.95)
  })
  if (signal.aborted) return aborted()

  // 3a. Mid-page: the points fade where they are and the gate closes; the scroll position never changes.
  if (!steps.includes('reform') || !heroPortrait) {
    const fading = dialog ? play(dialog, [{ opacity: 1 }, { opacity: 0 }], FADE_POINTS_MS, signal) : Promise.resolve()
    await tween(FADE_POINTS_MS, signal, (t) => draw(ctx, xs, ys, 0.95 * (1 - t)))
    await fading
    if (signal.aborted) return aborted()
    close()
    cleanup()
    return 'dissolved'
  }

  // 3b. Reform: the points stream into the hero portrait while it fades in, and the name block glides down.
  const target = heroPortrait.getBoundingClientRect()
  const fx = Float32Array.from(xs)
  const fy = Float32Array.from(ys)
  const tx = new Float32Array(n)
  const ty = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    tx[i] = target.left + ((sx[i] - rect.left) / rect.width) * target.width
    ty[i] = target.top + ((sy[i] - rect.top) / rect.height) * target.height
  }
  const portraitIn = play(heroPortrait, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], REFORM_MS, signal)

  // The name, role, and status glide into the hero's; its headline and buttons fade in after them.
  const revealHero = () => {
    if (!nameTo) return
    nameTo.style.removeProperty('opacity')
    for (const child of nameTo.children) {
      if (NAME_PARTS.some((part) => namePart(nameTo, part) === child)) continue
      child.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: REFORM_MS, easing: 'ease-out' })
    }
  }
  document.documentElement.dataset.dive = ''
  // The transition's own animations end a few frames after the points; its page-wide styles must outlast it.
  let transitionDone: Promise<void> = Promise.resolve()
  if (nameSwapMode(supportsViewTransition) === 'morph' && nameTo) {
    setPartNames(nameFrom, true)
    const transition = document.startViewTransition(() => {
      close()
      setPartNames(nameTo, true)
      revealHero()
    })
    transitionDone = Promise.race([transition.finished.then(() => undefined, () => undefined), wait(REFORM_MS + 600, signal)])
  } else {
    close()
    revealHero()
  }

  await tween(REFORM_MS, signal, (t) => {
    const e = easeInOut(t)
    for (let i = 0; i < n; i++) {
      xs[i] = fx[i] + (tx[i] - fx[i]) * e
      ys[i] = fy[i] + (ty[i] - fy[i]) * e
    }
    draw(ctx, xs, ys, t < 0.6 ? 0.95 : 0.95 * (1 - (t - 0.6) / 0.4))
  })
  await portraitIn
  await transitionDone
  if (signal.aborted) return aborted()
  cleanup()
  return 'reformed'
}
