/**
 * The gate's dive: neural insertion and handoff (spec §8.2).
 *
 *   eject → align → insert → locked → pulse → dissolve → handoff → landing
 *
 * The shard lifts out of the Dive button, lines up over the socket, and locks
 * in; the power pulse runs up the card and triggers the dissolve; the page is
 * revealed through an opening around the card while the frame and identity
 * lines travel to Identity's portrait and name lines and the points stream into the portrait; Identity's
 * lines then reconstruct where the gate lines landed (shard reader
 * spec 5.2). Below 64rem the gate releases in place instead (SR9). React-free: Gate.tsx passes
 * the elements and gets the outcome back.
 *
 * Every temporary change (inline styles, attributes, added elements) is
 * recorded in one undo list, which runs on every exit, so nothing is left
 * behind after completion or a stop at any beat.
 */
import { particleBudget, samplePoints } from '../../lib/particles.ts'
import { reconstruct } from '../IdentityCard/reconstruct.ts'
import { apertureRadius, cameraFor, handoffDelta, portInsertPath, scrambleText, textScale, type Rect } from './choreography.ts'

export type DiveStep = 'eject' | 'align' | 'insert' | 'pulse' | 'dissolve' | 'handoff' | 'landing' | 'release' | 'fade'
export type DiveResult = 'reformed' | 'dissolved' | 'faded' | 'aborted'

/**
 * Which beats to run (spec §8.2). Where the gate can dock (Identity's portrait, from
 * 64rem) it hands off onto it; otherwise it releases in place (SR9). Reduced
 * motion or no canvas: a fade.
 */
export function planDive(reducedMotion: boolean, canDock: boolean, hasCanvas: boolean): DiveStep[] {
  if (reducedMotion || !hasCanvas) return ['fade']
  const insertion: DiveStep[] = ['eject', 'align', 'insert', 'pulse', 'dissolve']
  return canDock ? [...insertion, 'handoff', 'landing'] : [...insertion, 'release']
}

export interface DiveOptions {
  /** The gate's photo. */
  portrait: HTMLImageElement
  /** Identity's portrait box (`[data-dock-target] [data-identity-portrait]`), or null if there is none. */
  dockPortrait: HTMLElement | null
  /** The gate's name block (`[data-identity-name]`), and the dock target holding Identity's name, role and status (`data-identity-part`). */
  nameFrom: HTMLElement
  nameTo: HTMLElement | null
  /** True where Identity is the dock target (wide screen, page at the top); false releases in place. */
  canDock: boolean
  /** The 3D shard in the Dive button's port, and the side port on the card it goes into. Null skips the insertion. */
  shard: { el: Element; socket: HTMLElement } | null
  reducedMotion: boolean
  signal: AbortSignal
  /** Removes the gate right now (synchronously). */
  close: () => void
}

// Beat lengths (ms), spec §8.2.
const EJECT_MS = 180
const APPROACH_MS = 700
const ALIGN_HOLD_MS = 180
const DETENT_MS = 220
const DETENT_HOLD_MS = 90
const SEAT_MS = 160
const LOCK_MS = 40
const LOCKED_MS = 160
const READ_MS = 520
const PULSE_MS = 480
/** How close the camera may push in on the side port while the shard goes in (spec §9.5 P3, §9.6 Q1). */
const ZOOM = 1.8
/** The shard's size in px (Shard.module.css --shard-w / --shard-l), spec §9.6 Q1. */
const SHARD_W = 24
const SHARD_L = 60
/** The slit in the housing's end plate: the shard's width + 2 px, and its thickness + 2 px (IdentityCard.module.css). */
const SLIT_H = SHARD_W + 2
const READOUT = 'SHARD ACCEPTED // IDENTITY'
const DISSOLVE_LEAD_MS = 200
const HANDOFF_MS = 1100
const POINTS_OUT_MS = 260
const SCAN_IN_MS = 240
const RELEASE_MS = 320
const FADE_MS = 200
/** Seeded, so the same points appear on every dive (and in tests). */
const SEED = 0x0c11e04
/** Extra time every wait allows before its timer backup takes over. */
const BACKUP_MS = 250

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const HANDOFF_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

/** Waits `ms`, or less if the dive is aborted. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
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
    let done = false
    const end = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      window.clearTimeout(backup)
      resolve()
    }
    const backup = window.setTimeout(() => (frame(1), end()), ms + BACKUP_MS)
    signal.addEventListener('abort', end, { once: true })
    const step = (now: number) => {
      if (done) return
      const t = Math.min(1, (now - start) / ms)
      frame(t)
      if (t < 1 && !signal.aborted) raf = requestAnimationFrame(step)
      else end()
    }
    raf = requestAnimationFrame(step)
  })
}

/** A Web Animation that also settles if the tab stops painting or the dive is aborted. */
function play(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions & { duration: number }, signal: AbortSignal): Promise<void> {
  const animation = el.animate(keyframes, { fill: 'forwards', ...options })
  const total = options.duration + Number(options.delay ?? 0)
  return Promise.race([animation.finished.then(() => undefined, () => undefined), wait(total + BACKUP_MS, signal)])
}

const rectOf = (r: DOMRect): Rect => ({ left: r.left, top: r.top, width: r.width, height: r.height })

/** The box of an element's visible text (an h1's letters, not its full-width block; screen-reader-only text skipped). */
function textRect(el: HTMLElement): Rect {
  const target = el.querySelector<HTMLElement>(':scope > [aria-hidden="true"]') ?? el
  const range = document.createRange()
  range.selectNodeContents(target)
  const r = range.getBoundingClientRect()
  return r.width > 0 ? rectOf(r) : rectOf(el.getBoundingClientRect())
}

/** The photo's opaque pixels as viewport points, or null if the canvas can't read it. */
function samplePortrait(img: HTMLImageElement): { xs: Float32Array; ys: Float32Array; rect: Rect } | null {
  const rect = rectOf(img.getBoundingClientRect())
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

/** A fixed, full-viewport particle canvas inside the gate (above its veil, below its card). */
function createLayer(host: HTMLElement): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(window.innerWidth * dpr)
  canvas.height = Math.round(window.innerHeight * dpr)
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.diveLayer = ''
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '1', pointerEvents: 'none' })
  ctx.scale(dpr, dpr)
  host.append(canvas)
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

/**
 * Runs the dive and resolves with how it ended; it never rejects. The gate is
 * always closed (or about to be) afterward. If anything throws mid-dive, every
 * temporary change is undone and the gate closes, so the page is never left
 * hidden or stuck behind the gate.
 */
export async function runDive(opts: DiveOptions): Promise<DiveResult> {
  const exit = { cleanup: () => {} }
  try {
    return await dive(opts, exit)
  } catch {
    exit.cleanup()
    opts.close()
    return 'aborted'
  }
}

async function dive(opts: DiveOptions, exit: { cleanup: () => void }): Promise<DiveResult> {
  const { portrait, dockPortrait, nameFrom, nameTo, canDock, shard, reducedMotion, signal, close } = opts
  const dialog = portrait.closest('dialog')
  const gatePortrait = portrait.closest<HTMLElement>('[data-identity-portrait]')
  if (!dialog || !gatePortrait) {
    close()
    return 'faded'
  }

  // Every temporary change registers how to undo itself here.
  const undo: Array<() => void> = []
  const cleanup = () => {
    while (undo.length) undo.pop()!()
  }
  exit.cleanup = cleanup
  const setStyle = (el: HTMLElement | SVGElement, prop: string, value: string) => {
    const before = el.style.getPropertyValue(prop)
    el.style.setProperty(prop, value)
    undo.push(() => (before ? el.style.setProperty(prop, before) : el.style.removeProperty(prop)))
  }
  const stage = (name: string) => {
    dialog.dataset.stage = name
  }
  undo.push(() => delete dialog.dataset.stage)
  const aborted = (): DiveResult => {
    cleanup()
    return 'aborted'
  }

  // Diving mid-arrival: settle it first, so the points come from the upright photo and no line is half-built.
  gatePortrait.getAnimations({ subtree: true }).forEach((a) => a.finish())
  nameFrom.parentElement?.dispatchEvent(new Event('identity:settle'))
  const sample = reducedMotion ? null : samplePortrait(portrait)
  const layer = sample ? createLayer(dialog) : null
  if (layer) undo.push(() => layer.canvas.remove())
  const steps = planDive(reducedMotion, canDock, !!layer)

  if (steps[0] === 'fade') {
    await play(dialog, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS }, signal)
    if (signal.aborted) return aborted()
    cleanup()
    close()
    return 'faded'
  }
  const { xs, ys, rect: photoRect } = sample!
  const { ctx } = layer!

  // ---------- 1–5. Eject, approach and align, insert and lock, read (spec §9.4) ----------
  const frameRect = rectOf(gatePortrait.getBoundingClientRect())
  const stageEl = gatePortrait.closest<HTMLElement>('[data-gate-stage]')
  const swing = portrait.parentElement
  if (shard && stageEl) {
    const source = shard.el as HTMLElement
    const port = shard.socket
    const sr = stageEl.getBoundingClientRect()
    const src = source.getBoundingClientRect()
    // The port element is a point at the slit's center. Its 3D "world" (the housing, turned toward the viewer)
    // has its origin there, so the turn never moves that point (spec §9.6).
    const anchor = port.getBoundingClientRect()
    const portAt = { x: anchor.left - sr.left, y: anchor.top - sr.top }
    const world = port.querySelector<HTMLElement>('[data-gate-world]') ?? port
    const turn = new DOMMatrix(getComputedStyle(world).transform === 'none' ? undefined : getComputedStyle(world).transform)
    const unturn = turn.inverse()
    // A point on screen (on the card's plane) in the world's own coordinates.
    const toWorld = (x: number, y: number) => {
      const q = unturn.transformPoint(new DOMPoint(x - anchor.left, y - anchor.top, 0))
      return { x: q.x, y: q.y, z: q.z }
    }
    const startAt = toWorld(src.left + src.width / 2, src.top + src.height / 2)
    // In world coordinates the slit's mouth is at x = 0, centered on y = 0.
    const slit = { left: 0, top: -SLIT_H / 2, width: 0, height: SLIT_H }
    // The camera: as close as ZOOM while the lined-up shard (it reaches SHARD_L + 15 px left of the port), the
    // housing, and the readout (centered above the port) fit on screen, panned so that span is centered.
    const readout = port.querySelector<HTMLElement>('[data-gate-readout]')
    let readoutWidth = 0
    if (readout) {
      readout.textContent = READOUT
      readoutWidth = readout.getBoundingClientRect().width
      readout.textContent = ''
    }
    const camera = cameraFor(
      { x: anchor.left, y: anchor.top },
      { width: window.innerWidth, height: window.innerHeight },
      { left: Math.max(SHARD_L + 21, readoutWidth / 2), right: Math.max(44, readoutWidth / 2) },
      ZOOM,
    )
    const zoom = camera.zoom
    const closeUp = `translate(${camera.tx}px, ${camera.ty}px) scale(${zoom})`

    // The camera zooms the stage around the port. The shard flies inside the port's world, in the same 3D
    // space as the housing, so the housing's front plate hides the part that goes in (no clipping).
    setStyle(stageEl, 'position', 'relative')
    setStyle(stageEl, 'transform-origin', `${portAt.x}px ${portAt.y}px`)
    const flight = source.cloneNode(true) as HTMLElement
    flight.className = source.classList[0] ?? ''
    flight.removeAttribute('data-gate-shard')
    flight.dataset.gateShardFlight = ''
    flight.dataset.gateTrace = ''
    Object.assign(flight.style, { position: 'absolute', left: '0', top: '0', margin: '0', pointerEvents: 'none' })
    world.append(flight)
    undo.push(() => flight.remove())
    setStyle(source, 'visibility', 'hidden')
    // Off the port, the shard is drawn screen-flat (undoing the world's turn); lined up, it takes the world's angle.
    const flat = unturn.toString()
    // The identity as a 3D matrix, so every keyframe's frame is a matrix3d and the browser interpolates the
    // rotations that follow it one by one (a 2D `matrix()` here would make it blend the whole transform at once).
    const square = new DOMMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).toString()
    // Centers in world coordinates; the shard keeps rotateZ(-90deg): lying level, contacts pointing into the slit.
    const pose = (p: { x: number; y: number; z?: number }, frame: string, ry = 0, rx = 0, scale = 1) =>
      `translate3d(${p.x - SHARD_W / 2}px, ${p.y - SHARD_L / 2}px, ${p.z ?? 0}px) ${frame} rotateZ(-90deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${scale})`
    // The conversion above assumes the card faces the viewer, but it tilts toward the pointer (up to 6°), which
    // moves the start by up to about 15 px. So place the shard, measure where it really lands, and correct
    // (twice, as each step is close to 1:1).
    const target = { x: src.left + src.width / 2, y: src.top + src.height / 2 }
    for (let i = 0; i < 2; i++) {
      flight.style.transform = pose(startAt, flat)
      const at = flight.getBoundingClientRect()
      startAt.x += target.x - (at.left + at.width / 2)
      startAt.y += target.y - (at.top + at.height / 2)
    }
    flight.style.removeProperty('transform')
    const path = portInsertPath(startAt, slit, { length: SHARD_L, width: SHARD_W })
    const sheen = flight.querySelector<HTMLElement>('[data-shard-sheen]')
    const setPort = (state: string) => {
      port.dataset.state = state
    }
    undo.push(() => {
      port.dataset.state = 'idle'
      delete port.dataset.guides
    })

    stage('eject')
    setPort('open')
    const ejectAt = { ...path.eject, z: startAt.z }
    await play(flight, [{ transform: pose(startAt, flat) }, { transform: pose(ejectAt, flat, -20, 25, 1.05) }], { duration: EJECT_MS, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }, signal)
    if (signal.aborted) return aborted()

    stage('align')
    // The camera pushes in and pans to the port while the shard flies up, spinning edge-on so its thickness shows.
    void play(stageEl, [{ transform: 'translate(0px, 0px) scale(1)' }, { transform: closeUp }], { duration: APPROACH_MS, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' }, signal)
    undo.push(() => stageEl.getAnimations().forEach((a) => a.cancel()))
    // The name block steps back while the camera is close (it would fill the screen), and returns as it pulls out.
    void play(nameFrom, [{ opacity: 1 }, { opacity: 0.06 }], { duration: 380, easing: 'ease-out' }, signal)
    undo.push(() => nameFrom.getAnimations().forEach((a) => a.cancel()))
    if (sheen) void play(sheen, [{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: APPROACH_MS, easing: 'ease-in-out' }, signal)
    const mid = { x: (path.eject.x + path.align.x) / 2, y: Math.min(path.eject.y, path.align.y) - 30, z: startAt.z / 2 }
    await play(
      flight,
      [
        { transform: pose(ejectAt, flat, -20, 25, 1.05) },
        { transform: pose(mid, flat, -75, 15, 1.08), offset: 0.55 },
        { transform: pose(path.align, square, 0, 0, 1) },
      ],
      { duration: APPROACH_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
      signal,
    )
    port.dataset.guides = ''
    await wait(ALIGN_HOLD_MS, signal)
    if (signal.aborted) return aborted()

    stage('insert')
    setPort('seating')
    const overshoot = { x: path.seated.x + 1, y: path.seated.y }
    await play(flight, [{ transform: pose(path.align, square) }, { transform: pose(path.detent, square) }], { duration: DETENT_MS, easing: 'cubic-bezier(0.1, 0.7, 0.2, 1)' }, signal)
    await wait(DETENT_HOLD_MS, signal)
    await play(flight, [{ transform: pose(path.detent, square) }, { transform: pose(overshoot, square) }], { duration: SEAT_MS, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' }, signal)
    await play(flight, [{ transform: pose(overshoot, square) }, { transform: pose(path.seated, square) }], { duration: LOCK_MS, easing: 'steps(1, end)' }, signal)
    if (signal.aborted) return aborted()

    stage('locked')
    setPort('locked')
    delete port.dataset.guides
    for (const dir of [-1, 1]) {
      const spark = document.createElement('span')
      spark.dataset.gateTrace = ''
      spark.setAttribute('aria-hidden', 'true')
      Object.assign(spark.style, {
        position: 'absolute', left: `${portAt.x - 1}px`, top: `${portAt.y + dir * 12}px`, width: '10px', height: '1.5px',
        background: '#e8f1f2', boxShadow: '0 0 6px rgb(0 240 255 / 0.9)', transformOrigin: '0 50%', zIndex: '4', pointerEvents: 'none',
      })
      stageEl.append(spark)
      undo.push(() => spark.remove())
      void play(spark, [{ transform: `rotate(${dir * -35}deg) scaleX(0.2)`, opacity: 1 }, { transform: `rotate(${dir * -35}deg) scaleX(1.4) translateX(-6px)`, opacity: 0 }], { duration: LOCKED_MS, easing: 'ease-out' }, signal)
    }
    await wait(LOCKED_MS, signal)
    if (signal.aborted) return aborted()

    stage('read')
    setPort('reading')
    const core = flight.querySelector('[data-shard-core]')
    if (core) void play(core, [{ opacity: 0.45, filter: 'none' }, { opacity: 1, filter: 'drop-shadow(0 0 2px rgb(0 240 255))' }], { duration: 260, easing: 'ease-out' }, signal)
    // Vision flickers as the shard loads: the hologram jumps sideways in two hard steps and snaps back.
    if (swing) {
      void play(swing, [{ translate: '0 0' }, { translate: '-7px 0', offset: 0.2 }, { translate: '5px 0', offset: 0.45 }, { translate: '0 0', offset: 0.7 }, { translate: '0 0' }], { duration: 260, easing: 'steps(1, end)' }, signal)
      undo.push(() => swing.getAnimations().forEach((a) => a.cancel()))
    }
    if (readout) {
      undo.push(() => {
        readout.textContent = ''
        readout.style.removeProperty('translate')
      })
      // Keep the whole line on screen: measure it once at full length and nudge it inward if it would overflow.
      readout.textContent = READOUT
      const box = readout.getBoundingClientRect()
      const overflow = Math.max(0, 8 - box.left) + Math.min(0, window.innerWidth - 8 - box.right)
      if (overflow) readout.style.translate = `${overflow / zoom}px 0`
      readout.textContent = ''
      await tween(READ_MS - 100, signal, (t) => {
        readout.textContent = scrambleText(READOUT, 5, t * 1.4).slice(0, Math.ceil(READOUT.length * Math.min(1, t * 1.6)))
      })
      readout.textContent = READOUT
    }
    await wait(100, signal)
    if (signal.aborted) return aborted()

    // ---------- 6. Power pulse: a ripple runs out from the port, the frame lights, and the camera pulls back ----------
    stage('pulse')
    const ring = document.createElement('span')
    ring.dataset.gateTrace = ''
    ring.setAttribute('aria-hidden', 'true')
    Object.assign(ring.style, {
      position: 'absolute', left: '-10px', top: '-10px', width: '20px', height: '20px', borderRadius: '50%',
      border: '2px solid rgb(0 240 255)', boxShadow: '0 0 12px rgb(0 240 255 / 0.8)', pointerEvents: 'none',
    })
    port.append(ring)
    undo.push(() => ring.remove())
    void play(ring, [{ transform: 'scale(0.3)', opacity: 1 }, { transform: 'scale(9)', opacity: 0 }], { duration: PULSE_MS, easing: 'ease-out' }, signal)
    const lit = gatePortrait.querySelector<HTMLElement>('[data-holo="frame-lit"]')
    if (lit) {
      void play(lit, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 220, delay: 120, easing: 'ease-out' }, signal)
      undo.push(() => lit.getAnimations().forEach((a) => a.cancel()))
    }
    void play(nameFrom, [{ opacity: 0.06 }, { opacity: 1 }], { duration: PULSE_MS, easing: 'ease-in' }, signal)
    await play(stageEl, [{ transform: closeUp }, { transform: 'translate(0px, 0px) scale(1)' }], { duration: PULSE_MS, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' }, signal)
    if (signal.aborted) return aborted()
  } else {
    stage('pulse')
  }

  // ---------- 7. Dissolve: the photo breaks into points; the page appears through an opening around the card ----------
  stage('dissolve')
  if (shard) setStyle(shard.socket, 'visibility', 'hidden')
  for (const holo of gatePortrait.querySelectorAll<HTMLElement>('[data-holo="photo"], [data-holo="glow"], [data-holo="scan"], [data-holo="floor"]')) setStyle(holo, 'visibility', 'hidden')
  const cx = frameRect.left + frameRect.width / 2
  const cy = frameRect.top + frameRect.height / 2
  setStyle(dialog, '--gate-ax', `${cx}px`)
  setStyle(dialog, '--gate-ay', `${cy}px`)
  dialog.dataset.aperture = ''
  undo.push(() => delete dialog.dataset.aperture)
  const veil = dialog.querySelector<HTMLElement>('[data-gate-veil]')
  if (veil) {
    void play(veil, [{ '--gate-aperture': '0px' }, { '--gate-aperture': `${apertureRadius(cx, cy, window.innerWidth, window.innerHeight)}px` }], { duration: 760, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }, signal)
    undo.push(() => veil.getAnimations().forEach((a) => a.cancel()))
  }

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
  const scatter = (u: number, i: number): [number, number] => {
    const e = easeOut(Math.min(1, u))
    return [sx[i] + vx[i] * e + drift * u * u, sy[i] + vy[i] * e]
  }

  // ---------- 5b. Below 64rem: release in place; the scroll position never changes ----------
  if (!steps.includes('handoff') || !dockPortrait || !nameTo) {
    stage('release')
    void play(nameFrom, [{ opacity: 1 }, { opacity: 0 }], { duration: RELEASE_MS, delay: 300, easing: 'ease-in' }, signal)
    void play(gatePortrait, [{ opacity: 1 }, { opacity: 0 }], { duration: RELEASE_MS, delay: 300, easing: 'ease-in' }, signal)
    const total = 700 + RELEASE_MS
    await tween(total, signal, (t) => {
      const u = (t * total) / 1000
      for (let i = 0; i < n; i++) [xs[i], ys[i]] = scatter(u, i)
      draw(ctx, xs, ys, t < 0.6 ? 0.95 : 0.95 * (1 - (t - 0.6) / 0.4))
    })
    if (signal.aborted) return aborted()
    cleanup()
    close()
    return 'dissolved'
  }

  // Handing off: the rail card's portrait and lines wait hidden until the landing, so the gate's copies never sit on
  // top of them. (Mid-page, above, the page is revealed as it is.) Once the landing starts, the reconstruction
  // owns the lines' visibility, and the undo below must not fight it.
  // The gate's name, role and status lines and the matching lines on the dock target (found by `data-identity-part`).
  const pairs: Array<{ from: HTMLElement; to: HTMLElement; text: boolean }> = []
  const gateName = nameFrom.firstElementChild as HTMLElement | null
  const dockName = nameTo.querySelector<HTMLElement>('[data-identity-part="name"]')
  if (gateName && dockName) pairs.push({ from: gateName, to: dockName, text: true })
  for (const part of ['role', 'status']) {
    const from = nameFrom.querySelector<HTMLElement>(`[data-identity-part="${part}"]`)
    const to = nameTo.querySelector<HTMLElement>(`[data-identity-part="${part}"]`)
    if (from && to) pairs.push({ from, to, text: part === 'role' })
  }
  const dockLines = pairs.map(({ to }) => to)
  let landed = false
  setStyle(dockPortrait, 'opacity', '0')
  for (const line of dockLines) {
    // A finished entrance animation (fill: both) would keep the line shown over this inline opacity.
    line.getAnimations().forEach((a) => a.cancel())
    line.style.opacity = '0'
    undo.push(() => !landed && line.style.removeProperty('opacity'))
  }

  // The scatter starts at once; the handoff joins it shortly after.
  let scatterT = 0
  const scatterFor = tween(DISSOLVE_LEAD_MS, signal, (t) => {
    scatterT = (t * DISSOLVE_LEAD_MS) / 1000
    for (let i = 0; i < n; i++) [xs[i], ys[i]] = scatter(scatterT, i)
    draw(ctx, xs, ys, 0.95)
  })
  await scatterFor
  if (signal.aborted) return aborted()

  // ---------- 6. Handoff: frame and identity lines travel to their rail card positions; the points stream into the card's portrait ----------
  stage('handoff')
  // Fonts settle before measuring, so the lines aim at their real landing spots (bounded: never hold the dive up).
  if (document.fonts?.ready) await Promise.race([document.fonts.ready, wait(300, signal)])
  if (signal.aborted) return aborted()
  // Identity's entrance may still be playing behind the gate: jump it to its end so nothing is measured mid-move.
  for (const a of nameTo.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish()

  const dockFrame = rectOf(dockPortrait.getBoundingClientRect())
  const dockPhoto = rectOf((dockPortrait.querySelector('img') ?? dockPortrait).getBoundingClientRect())
  const moves = [
    { el: gatePortrait, delta: handoffDelta(frameRect, dockFrame, dockFrame.height / frameRect.height) },
    ...pairs.map(({ from, to, text }) => {
      const a = text ? textRect(from) : rectOf(from.getBoundingClientRect())
      const b = text ? textRect(to) : rectOf(to.getBoundingClientRect())
      const fontScale = textScale(parseFloat(getComputedStyle(from).fontSize), parseFloat(getComputedStyle(to).fontSize))
      // A line that wraps on the rail card is never scaled wider than the card's text box.
      const scale = text ? Math.min(fontScale, b.width / a.width) : b.height / a.height
      return { el: from, delta: handoffDelta(a, b, Number.isFinite(scale) && scale > 0 ? scale : 1) }
    }),
  ]
  const travel = moves.map(({ el, delta }) =>
    play(el, [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${delta.dx}px, ${delta.dy}px) scale(${delta.scale})` }], { duration: HANDOFF_MS, easing: HANDOFF_EASE }, signal),
  )
  for (const { el } of moves) undo.push(() => el.getAnimations().forEach((a) => a.cancel()))

  // The points keep scattering a little longer, then stream into the rail card's photo, mapped pixel for pixel.
  const tx = new Float32Array(n)
  const ty = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    tx[i] = dockPhoto.left + ((sx[i] - photoRect.left) / photoRect.width) * dockPhoto.width
    ty[i] = dockPhoto.top + ((sy[i] - photoRect.top) / photoRect.height) * dockPhoto.height
  }
  await tween(HANDOFF_MS, signal, (t) => {
    const u = scatterT + (t * HANDOFF_MS) / 1000
    const w = easeInOut(Math.min(1, t / 0.85))
    for (let i = 0; i < n; i++) {
      const [px, py] = scatter(u, i)
      xs[i] = px + (tx[i] - px) * w
      ys[i] = py + (ty[i] - py) * w
    }
    draw(ctx, xs, ys, 0.95)
  })
  await Promise.all(travel)
  if (signal.aborted) return aborted()

  // ---------- 7. Landing: the rail card's portrait scans in under the arriving points; its lines reconstruct ----------
  stage('landing')
  dockPortrait.style.removeProperty('opacity')
  void play(dockPortrait, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: SCAN_IN_MS, easing: 'ease-out' }, signal)
  undo.push(() => dockPortrait.getAnimations().forEach((a) => a.cancel()))
  // The copies take over exactly where the gate lines landed; from here the reconstruction owns the rail card's lines.
  landed = true
  for (const line of dockLines) line.style.removeProperty('opacity')
  // Each gate line steps aside the moment its rail card line's copies appear; the gate frame gives way to the card's portrait now.
  const gateFor = new Map(pairs.map(({ from, to }) => [to, from]))
  setStyle(gatePortrait, 'visibility', 'hidden')
  const rebuilt = reconstruct(dockLines, {
    signal,
    stagger: 60,
    scramble: (el) => el.tagName !== 'DIV',
    onStart: (el) => {
      const from = gateFor.get(el)
      if (from) setStyle(from, 'visibility', 'hidden')
    },
  })
  await tween(POINTS_OUT_MS, signal, (t) => draw(ctx, xs, ys, 0.95 * (1 - t)))
  if (signal.aborted) return aborted()
  // The gate is see-through by now and its copies are hidden: removing it changes nothing on screen.
  cleanup()
  close()
  await rebuilt
  return 'reformed'
}
