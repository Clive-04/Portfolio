import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { cpHooks } from '../../lib/cpHooks'
import { decodeFrame } from '../../lib/decode'
import { jumpTo, markJumping, stackTop } from '../../lib/sectionStack'
import { GLITCH_CUT_EVENT } from '../../lib/useGlitchDeck'
import { usePreferences } from '../../lib/usePreferences'
import { cameraFor, portInsertPath } from '../Gate/choreography'
import { Shard } from '../Gate/Shard'
import { HERO_DIVE_MS, heroDivePlan, type HeroDiveStage } from './heroDive'
import { NetspaceCanvas } from './NetspaceCanvas'
import styles from './HeroIntro.module.css'

interface HeroIntroProps {
  name: string
  /** Set by SectionStack from its position in the page (1 = Window 0 hero). */
  order?: number
}

const STILL = '(prefers-reduced-motion: reduce), (forced-colors: active)'
const FINE_POINTER = '(hover: hover) and (pointer: fine)'
const SOCKET_OPEN_TEXT = 'SOCKET // OPEN'
const SOCKET_LOCKED_TEXT = 'SHARD LINKED // NODE 01'
const DIVED_STORAGE_KEY = 'cp:hero-dived'
/** Shard slab dimensions in px (matching Shard.module.css --shard-w / --shard-l). */
const SHARD_W = 24
const SHARD_L = 60
const SLIT_H = SHARD_W + 2
/** Camera push-in factor during 3D socket approach & insertion. */
const CAMERA_ZOOM = 1.8

function detectReturningVisit(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.sessionStorage.getItem(DIVED_STORAGE_KEY) === '1') return true
  } catch {
    // Ignore restricted storage environments.
  }
  const navEntry = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined
  return navEntry?.type === 'reload'
}

/**
 * Cyberpunk Hero Intro (`#top`, Window 0 before Node 01 Identity):
 * Dead-centered (50vw) photo-free bay with an interactive Netspace backdrop,
 * volumetric holographic display name with pointer-reactive parallax, a
 * chamfered "Dive into the net" button that itself condenses into a real 6-faced
 * 3D Neural Shard and slides into the 3D machined socket that the name unfolded
 * into, a smooth dive-through neural aperture into Node 01 (`#about`), and a
 * persistent bottom scroll-down skip cue for visitors returning on refresh.
 */
export function HeroIntro({ name, order = 1 }: HeroIntroProps) {
  const { design } = usePreferences()
  const [stage, setStage] = useState<HeroDiveStage>('idle')
  const [readout, setReadout] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [reducedDive, setReducedDive] = useState(false)
  const [returning, setReturning] = useState<boolean>(detectReturningVisit)

  const sectionRef = useRef<HTMLElement>(null)
  const cameraRef = useRef<HTMLDivElement>(null)
  const holoStageRef = useRef<HTMLDivElement>(null)
  const diveBtnRef = useRef<HTMLButtonElement>(null)
  const divePlateRef = useRef<HTMLSpanElement>(null)
  const diveLabelRef = useRef<HTMLSpanElement>(null)
  const diveChevronRef = useRef<SVGSVGElement>(null)
  const socketRef = useRef<HTMLSpanElement>(null)
  const worldRef = useRef<HTMLSpanElement>(null)
  const flightShardRef = useRef<HTMLSpanElement>(null)
  const readoutRef = useRef<HTMLSpanElement>(null)

  const pointerRef = useRef({ x: 0, y: 0, active: false })
  const stageRef = useRef<HeroDiveStage>(stage)
  useEffect(() => {
    stageRef.current = stage
  }, [stage])

  const timersRef = useRef<number[]>([])
  const rafRef = useRef(0)
  const undoRef = useRef<Array<() => void>>([])
  const activeRunRef = useRef(false)
  const ownCutRef = useRef(false)

  const clearRun = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    while (undoRef.current.length) undoRef.current.pop()!()
    activeRunRef.current = false
    ownCutRef.current = false
  }, [])

  const resetHero = useCallback((clearStatus = false) => {
    clearRun()
    setStage('idle')
    setReadout('')
    setReducedDive(false)
    if (clearStatus) setStatusNote('')
  }, [clearRun])

  const schedule = (ms: number, fn: () => void) => {
    timersRef.current.push(window.setTimeout(fn, ms))
  }

  const trackAnim = (el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    if (!el || typeof el.animate !== 'function') return null
    const anim = el.animate(keyframes, options)
    undoRef.current.push(() => anim.cancel())
    return anim
  }

  const decodeReadout = (targetText: string, ms: number) => {
    cancelAnimationFrame(rafRef.current)
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setReadout(decodeFrame(targetText, t))
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
      else setReadout(targetText)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => clearRun(), [clearRun])

  // Subtle pointer-reactive 3D parallax tilt for the holographic name (idle fine pointers only).
  useEffect(() => {
    const host = sectionRef.current
    const holo = holoStageRef.current
    if (!host || !holo) return

    const stillMql = window.matchMedia(STILL)
    const fineMql = window.matchMedia(FINE_POINTER)
    let curRx = 0
    let curRy = 0
    let rafId = 0
    let visible = true

    const clearTilt = () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
      curRx = 0
      curRy = 0
      holo.style.removeProperty('--holo-rx')
      holo.style.removeProperty('--holo-ry')
    }

    const step = () => {
      if (!visible || document.hidden || stillMql.matches || !fineMql.matches) {
        clearTilt()
        return
      }
      const idle = stageRef.current === 'idle' && pointerRef.current.active
      const targetRy = idle ? pointerRef.current.x * 5.2 : 0
      const targetRx = idle ? -pointerRef.current.y * 3.4 : 0
      curRx += (targetRx - curRx) * 0.08
      curRy += (targetRy - curRy) * 0.08
      if (Math.abs(curRx) < 0.01 && Math.abs(curRy) < 0.01 && !idle) {
        clearTilt()
        return
      }
      holo.style.setProperty('--holo-rx', `${curRx.toFixed(2)}deg`)
      holo.style.setProperty('--holo-ry', `${curRy.toFixed(2)}deg`)
      rafId = requestAnimationFrame(step)
    }

    const wake = () => {
      if (stillMql.matches || !fineMql.matches) {
        clearTilt()
        return
      }
      if (!rafId && visible && !document.hidden) rafId = requestAnimationFrame(step)
    }

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            visible = entries[0]?.isIntersecting ?? true
            if (visible) wake()
            else clearTilt()
          },
          { threshold: 0.02 },
        )
      : null
    io?.observe(host)

    host.addEventListener('pointermove', wake, { passive: true })
    host.addEventListener('pointerleave', wake, { passive: true })
    stillMql.addEventListener('change', wake)
    fineMql.addEventListener('change', wake)

    return () => {
      clearTilt()
      io?.disconnect()
      host.removeEventListener('pointermove', wake)
      host.removeEventListener('pointerleave', wake)
      stillMql.removeEventListener('change', wake)
      fineMql.removeEventListener('change', wake)
    }
  }, [])

  // Cancel any in-progress dive immediately if the visitor scrolls, swipes, resizes, presses a nav key, or jumps away.
  useEffect(() => {
    function abortIfRunning() {
      if (!activeRunRef.current || ownCutRef.current) return
      resetHero(true)
    }
    function onScroll() {
      if (!activeRunRef.current || ownCutRef.current) return
      if (window.scrollY > window.innerHeight * 0.25) resetHero(true)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (!activeRunRef.current || ownCutRef.current) return
      if (event.key === ' ' && (event.target as Element | null)?.closest?.('button')) return
      if (
        event.key === 'Escape' ||
        event.key === 'PageDown' ||
        event.key === 'PageUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === ' '
      ) {
        resetHero(true)
      }
    }
    function onAnchorClick(event: MouseEvent) {
      if (!activeRunRef.current || ownCutRef.current) return
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
      if (link) resetHero(true)
    }
    window.addEventListener('hashchange', abortIfRunning)
    window.addEventListener('popstate', abortIfRunning)
    window.addEventListener(GLITCH_CUT_EVENT, abortIfRunning)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', abortIfRunning, { passive: true })
    window.addEventListener('touchmove', abortIfRunning, { passive: true })
    window.addEventListener('resize', abortIfRunning)
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('click', onAnchorClick, true)
    return () => {
      window.removeEventListener('hashchange', abortIfRunning)
      window.removeEventListener('popstate', abortIfRunning)
      window.removeEventListener(GLITCH_CUT_EVENT, abortIfRunning)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', abortIfRunning)
      window.removeEventListener('touchmove', abortIfRunning)
      window.removeEventListener('resize', abortIfRunning)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('click', onAnchorClick, true)
    }
  }, [resetHero])

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
    pointerRef.current.x = Math.max(-1, Math.min(1, nx))
    pointerRef.current.y = Math.max(-1, Math.min(1, ny))
    pointerRef.current.active = true
  }

  function handlePointerLeave() {
    pointerRef.current.x = 0
    pointerRef.current.y = 0
    pointerRef.current.active = false
  }

  function jumpDirectToNode01() {
    if (!jumpTo('about', { focus: true, instant: true })) {
      const target = document.getElementById('about')
      if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      }
    }
  }

  /**
   * Executes the smooth Hero -> Node 01 dive-through neural aperture handoff:
   * radial veil peaks at `warpSwap` (200ms) -> instant scroll to `#about` ->
   * veil opens cleanly as Node 01 decelerates into place -> resets Hero.
   */
  function runWarpHandoff(reduced: boolean) {
    if (window.scrollY > window.innerHeight * 0.35) {
      resetHero(true)
      return
    }
    setStatusNote('Connected to Node 01: Identity.')
    if (reduced) {
      jumpDirectToNode01()
      resetHero(false)
      return
    }

    const root = document.documentElement
    const aboutScene = document.querySelector<HTMLElement>('[data-scene="about"]')
    const cleanupNeural = () => {
      delete root.dataset.neuralDive
      aboutScene?.removeAttribute('data-neural-arrive')
      markJumping(false)
      ownCutRef.current = false
    }
    undoRef.current.push(cleanupNeural)

    // Keep `ownCutRef` asserted through the async post-scroll frame so `onScroll`
    // does not abort the exit veil or wipe the `aria-live` completion announcement.
    ownCutRef.current = true
    root.dataset.neuralDive = 'in'
    markJumping(true)

    schedule(HERO_DIVE_MS.warpSwap, () => {
      const top = stackTop('about')
      const target = document.getElementById('about')
      if (top !== null) {
        window.scrollTo({ top, behavior: 'instant' })
      } else if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
      }
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      }
      if (aboutScene) aboutScene.dataset.neuralArrive = 'dive'
      root.dataset.neuralDive = 'out'
    })

    schedule(HERO_DIVE_MS.warp, () => {
      resetHero(false)
    })
  }

  /**
   * Runs the full 3D Button -> Shard Forge -> Socket Unfold -> 3D Arc -> Detent -> Lock -> Warp
   * WAAPI choreography inside `.portWorld`'s shared `preserve-3d` depth buffer.
   * Returns `false` if 3D/WAAPI APIs are unavailable so the caller can jump immediately.
   */
  function run3DForgeAndInsert(): boolean {
    const heroEl = sectionRef.current
    const cam = cameraRef.current
    const btn = diveBtnRef.current
    const plate = divePlateRef.current
    const label = diveLabelRef.current
    const chevron = diveChevronRef.current
    const port = socketRef.current
    const world = worldRef.current
    const flight = flightShardRef.current
    if (!heroEl || !cam || !btn || !plate || !port || !world || !flight) return false
    if (typeof DOMMatrix === 'undefined' || typeof world.animate !== 'function') return false

    const heroRect = heroEl.getBoundingClientRect()
    const camRect = cam.getBoundingClientRect()
    const btnRect = btn.getBoundingClientRect()
    if (btnRect.width <= 0 || btnRect.height <= 0) return false

    const anchor = port.getBoundingClientRect()
    const portAt = { x: anchor.left - camRect.left, y: anchor.top - camRect.top }

    // Map the Dive button's screen center into `.portWorld`'s tilted & scaled 3D coordinate space.
    const identity3D = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const worldTransform = getComputedStyle(world).transform
    const worldMatrix = worldTransform === 'none' ? new DOMMatrix(identity3D) : new DOMMatrix(worldTransform)
    const unturn = worldMatrix.inverse()
    if (!Number.isFinite(unturn.m11) || !Number.isFinite(unturn.m44)) return false

    const btnCenter = { x: btnRect.left + btnRect.width / 2, y: btnRect.top + btnRect.height / 2 }
    const q0 = unturn.transformPoint(new DOMPoint(btnCenter.x - anchor.left, btnCenter.y - anchor.top, 0))
    const startAt = { x: q0.x, y: q0.y, z: q0.z }
    const slit = { left: 0, top: -SLIT_H / 2, width: 0, height: SLIT_H }

    // Identity 3D matrix ensures clean per-axis 3D interpolation from `flat` -> `square`.
    const flat = unturn.toString()
    const square = new DOMMatrix(identity3D).toString()
    const pose = (p: { x: number; y: number; z?: number }, frame: string, ry = 0, rx = 0, scale = 1) =>
      `translate3d(${(p.x - SHARD_W / 2).toFixed(2)}px, ${(p.y - SHARD_L / 2).toFixed(2)}px, ${(p.z ?? 0).toFixed(2)}px) ${frame} rotateZ(-90deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${scale})`

    // Sub-pixel calibration in `.portWorld` coordinates so the forged shard materializes dead-on over the button.
    for (let i = 0; i < 2; i++) {
      flight.style.transform = pose(startAt, flat)
      const landed = flight.getBoundingClientRect()
      const errX = btnCenter.x - (landed.left + landed.width / 2)
      const errY = btnCenter.y - (landed.top + landed.height / 2)
      const corr = unturn.transformPoint(new DOMPoint(errX, errY, 0))
      startAt.x += corr.x
      startAt.y += corr.y
      startAt.z += corr.z
    }
    flight.style.removeProperty('transform')

    const path = portInsertPath(startAt, slit, { length: SHARD_L, width: SHARD_W })
    const hoverAt = { x: startAt.x, y: startAt.y - 34, z: startAt.z + 20 }
    const mid = {
      x: (hoverAt.x + path.align.x) / 2,
      y: Math.min(hoverAt.y, path.align.y) - 30,
      z: startAt.z / 2 + 24,
    }
    const overshoot = { x: path.seated.x + 2, y: path.seated.y }

    // True 50vw camera zoom framing centered across the full viewport (clearing readout & 3D dock span).
    const usableWidth = Math.max(240, window.innerWidth)
    const usableHeight = heroRect.height || window.innerHeight
    const readoutHalf = Math.ceil(Math.max(readoutRef.current?.scrollWidth ?? 0, 190) / 2)
    const camera = cameraFor(
      { x: anchor.left, y: anchor.top - heroRect.top },
      { width: usableWidth, height: usableHeight },
      { left: Math.max(SHARD_L + 42, readoutHalf - 24), right: Math.max(146, readoutHalf + 44) },
      CAMERA_ZOOM,
    )
    const closeUp = `translate(${camera.tx.toFixed(1)}px, ${camera.ty.toFixed(1)}px) scale(${camera.zoom.toFixed(3)})`
    const recoilUp = `translate(${(camera.tx + 2.5).toFixed(1)}px, ${camera.ty.toFixed(1)}px) scale(${camera.zoom.toFixed(3)})`
    const lungeIn = `translate(${camera.tx.toFixed(1)}px, ${camera.ty.toFixed(1)}px) scale(${(camera.zoom * 1.48).toFixed(3)})`

    const prevOrigin = cam.style.transformOrigin
    cam.style.transformOrigin = `${portAt.x.toFixed(1)}px ${portAt.y.toFixed(1)}px`
    undoRef.current.push(() => {
      if (prevOrigin) cam.style.transformOrigin = prevOrigin
      else cam.style.removeProperty('transform-origin')
    })

    // Exact scale ratios to condense the chamfered yellow Dive button down to the horizontal 60x24 shard footprint.
    const sx = Math.min(1, SHARD_L / btnRect.width)
    const sy = Math.min(1, SHARD_W / btnRect.height)

    // --- BEAT 1: FORGE (0 .. 560ms) — Button itself condenses into the 3D Neural Shard ---
    trackAnim(
      btn,
      [
        { transform: 'scale(1) translateY(0)' },
        { transform: 'scale(0.965) translateY(2px)', offset: 0.5 },
        { transform: 'scale(1) translateY(0)' },
      ],
      { duration: 90, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
    )
    trackAnim(
      label,
      [
        { opacity: 1, transform: 'scaleX(1)', letterSpacing: '0.08em' },
        { opacity: 0, transform: 'scaleX(0.55)', letterSpacing: '-0.02em' },
      ],
      { duration: 160, easing: 'cubic-bezier(0.4, 0, 0.85, 0.2)', fill: 'forwards' },
    )
    trackAnim(
      chevron,
      [
        { opacity: 1, transform: 'translateX(0) scale(1)' },
        { opacity: 0, transform: 'translateX(-10px) scale(0.4)' },
      ],
      { duration: 140, easing: 'ease-in', fill: 'forwards' },
    )
    trackAnim(
      plate,
      [
        {
          transform: 'scale(1, 1)',
          opacity: 1,
          filter: 'none',
        },
        {
          transform: `scale(${((1 + sx) / 2).toFixed(3)}, ${((1 + sy) / 2).toFixed(3)})`,
          opacity: 1,
          filter: 'drop-shadow(0 0 18px rgb(0 240 255 / 0.85)) brightness(1.18)',
          offset: 0.45,
        },
        {
          transform: `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
          opacity: 0.92,
          filter: 'drop-shadow(0 0 22px rgb(0 240 255 / 0.95)) hue-rotate(110deg)',
          offset: 0.78,
        },
        {
          transform: `scale(${(sx * 0.92).toFixed(3)}, ${(sy * 0.92).toFixed(3)})`,
          opacity: 0,
          filter: 'drop-shadow(0 0 24px rgb(0 240 255))',
        },
      ],
      { duration: 380, delay: 70, easing: 'cubic-bezier(0.55, 0.05, 0.25, 1)', fill: 'forwards' },
    )
    // Real 6-faced 3D Shard materializes right at the condensed button center with solidifying rebound.
    trackAnim(
      flight,
      [
        {
          transform: pose(startAt, flat, 0, 0, 1.52),
          opacity: 0,
          filter: 'brightness(1.9) drop-shadow(0 0 14px rgb(0 240 255))',
        },
        {
          transform: pose(startAt, flat, -6, 8, 0.88),
          opacity: 1,
          filter: 'brightness(1.35) drop-shadow(0 0 10px rgb(0 240 255))',
          offset: 0.55,
        },
        {
          transform: pose({ ...startAt, z: startAt.z + 8 }, flat, -10, 12, 1.1),
          opacity: 1,
          filter: 'brightness(1.1)',
          offset: 0.82,
        },
        {
          transform: pose(startAt, flat, -8, 10, 1),
          opacity: 1,
          filter: 'none',
        },
      ],
      { duration: 320, delay: 240, easing: 'cubic-bezier(0.22, 1.24, 0.36, 1)', fill: 'forwards' },
    )

    // --- BEAT 2: UNFOLD (560 .. 1040ms) — Name -> 3D Socket unfolds while forged shard mag-lifts ---
    const tUnfold = HERO_DIVE_MS.forge
    trackAnim(
      flight,
      [
        { transform: pose(startAt, flat, -8, 10, 1), opacity: 1 },
        { transform: pose(hoverAt, flat, -22, 24, 1.06), opacity: 1 },
      ],
      { duration: HERO_DIVE_MS.unfold - 40, delay: tUnfold + 40, easing: 'cubic-bezier(0.22, 0.9, 0.32, 1)', fill: 'forwards' },
    )

    // --- BEAT 3: ALIGN (1040 .. 1820ms) — Camera push-in + 3D edge-on arc to socket slit ---
    const tAlign = tUnfold + HERO_DIVE_MS.unfold
    trackAnim(
      cam,
      [{ transform: 'translate(0px, 0px) scale(1)' }, { transform: closeUp }],
      { duration: HERO_DIVE_MS.align, delay: tAlign, easing: 'cubic-bezier(0.42, 0, 0.18, 1)', fill: 'forwards' },
    )
    trackAnim(
      flight,
      [
        { transform: pose(hoverAt, flat, -22, 24, 1.06), opacity: 1 },
        { transform: pose(mid, flat, -82, 14, 1.08), opacity: 1, offset: 0.52 },
        { transform: pose(path.align, square, 0, 0, 1), opacity: 1 },
      ],
      { duration: HERO_DIVE_MS.align, delay: tAlign, easing: 'cubic-bezier(0.32, 0.02, 0.18, 1)', fill: 'forwards' },
    )
    const sheen = flight.querySelector<HTMLElement>('[data-shard-sheen]')
    trackAnim(
      sheen,
      [{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }],
      { duration: HERO_DIVE_MS.align, delay: tAlign, easing: 'ease-in-out' },
    )

    // --- BEAT 4: SEAT (1820 .. 2360ms) — Two-stage mechanical insertion + latch snap recoil ---
    const tDetent = tAlign + HERO_DIVE_MS.align
    trackAnim(
      flight,
      [{ transform: pose(path.align, square), opacity: 1 }, { transform: pose(path.detent, square), opacity: 1 }],
      { duration: HERO_DIVE_MS.detent, delay: tDetent, easing: 'cubic-bezier(0.12, 0.78, 0.22, 1)', fill: 'forwards' },
    )
    const tSeat = tDetent + HERO_DIVE_MS.detent + HERO_DIVE_MS.detentHold
    trackAnim(
      flight,
      [{ transform: pose(path.detent, square), opacity: 1 }, { transform: pose(overshoot, square), opacity: 1 }],
      { duration: HERO_DIVE_MS.seatPush, delay: tSeat, easing: 'cubic-bezier(0.06, 0.85, 0.14, 1)', fill: 'forwards' },
    )
    const tSnap = tSeat + HERO_DIVE_MS.seatPush
    trackAnim(
      flight,
      [{ transform: pose(overshoot, square), opacity: 1 }, { transform: pose(path.seated, square), opacity: 1 }],
      { duration: HERO_DIVE_MS.seatSnap, delay: tSnap, easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)', fill: 'forwards' },
    )
    trackAnim(
      cam,
      [{ transform: closeUp }, { transform: recoilUp, offset: 0.35 }, { transform: closeUp }],
      { duration: 130, delay: tSnap, easing: 'ease-out', fill: 'forwards' },
    )

    // --- BEAT 5: LOCKED (2360 .. 2840ms) — Core illuminates, sparks & dual shockwaves fire ---
    const tLock = tSnap + HERO_DIVE_MS.seatSnap
    const core = flight.querySelector<SVGElement>('[data-shard-core]')
    trackAnim(
      core,
      [
        { opacity: 0.45, filter: 'none' },
        { opacity: 1, filter: 'drop-shadow(0 0 4px rgb(0 240 255))' },
      ],
      { duration: 260, delay: tLock, easing: 'ease-out', fill: 'forwards' },
    )

    // --- BEAT 6: WARP (2840 .. 3340ms) — Camera lunges into glowing socket throat into Node 01 ---
    const tWarp = tLock + HERO_DIVE_MS.locked
    trackAnim(
      cam,
      [
        { transform: closeUp, opacity: 1 },
        { transform: lungeIn, opacity: 0 },
      ],
      { duration: HERO_DIVE_MS.warpSwap + 20, delay: tWarp, easing: 'cubic-bezier(0.55, 0.04, 0.85, 0.12)', fill: 'forwards' },
    )
    return true
  }

  function handleDive() {
    if (activeRunRef.current) return
    if (document.documentElement.dataset.linkCut || document.documentElement.dataset.glitchCut) return
    clearRun()
    activeRunRef.current = true
    const reduced = window.matchMedia(STILL).matches
    const plan = heroDivePlan(reduced)
    setReducedDive(reduced)

    try {
      window.sessionStorage.setItem(DIVED_STORAGE_KEY, '1')
    } catch {
      // Ignore restricted storage environments.
    }
    setReturning(true)

    setStatusNote(
      reduced
        ? 'Linking Node 01: Identity.'
        : 'Forging Dive button into 3D neural shard and connecting to socket.',
    )

    if (reduced) {
      for (const beat of plan) {
        schedule(beat.at, () => {
          setStage(beat.stage)
          if (beat.stage === 'warp') runWarpHandoff(true)
        })
      }
      return
    }

    setStage('forge')
    const startId = requestAnimationFrame(() => {
      if (!activeRunRef.current) return
      if (!run3DForgeAndInsert()) {
        runWarpHandoff(true)
        return
      }
      // Schedule every subsequent beat relative to the WAAPI start frame so CSS & WAAPI stay locked in sync.
      for (const beat of plan.slice(1)) {
        schedule(beat.at, () => {
          setStage(beat.stage)
          if (beat.stage === 'unfold') {
            decodeReadout(SOCKET_OPEN_TEXT, 280)
          } else if (beat.stage === 'locked') {
            decodeReadout(SOCKET_LOCKED_TEXT, 260)
          } else if (beat.stage === 'warp') {
            runWarpHandoff(false)
          }
        })
      }
    })
    undoRef.current.push(() => cancelAnimationFrame(startId))
  }

  const diving = stage !== 'idle'
  const showWorld = !reducedDive && diving
  const showSocket = !reducedDive && stage !== 'idle' && stage !== 'forge'
  const buttonForged = !reducedDive && stage !== 'idle' && stage !== 'forge'
  const showGuides = stage === 'seat'
  const portState =
    stage === 'seat' ? 'seating'
    : stage === 'locked' || stage === 'warp' ? 'locked'
    : showSocket ? 'open'
    : 'idle'

  return (
    <section
      ref={sectionRef}
      id="top"
      className={styles.hero}
      data-scene="top"
      data-window={order}
      data-hero-stage={stage}
      aria-label="Intro"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Interactive moving Netspace canvas + atmospheric vignette & corner reticles */}
      <NetspaceCanvas hostRef={sectionRef} stage={stage} pointerRef={pointerRef} className={styles.netCanvas} />
      <div className={styles.gridBackdrop} aria-hidden="true">
        <span className={`${styles.reticle} ${styles.tl}`} />
        <span className={`${styles.reticle} ${styles.tr}`} />
        <span className={`${styles.reticle} ${styles.bl}`} />
        <span className={`${styles.reticle} ${styles.br}`} />
      </div>

      <div className={styles.viewport}>
        <div ref={cameraRef} className={styles.camera}>
          <p className={styles.tag} aria-hidden="true">
            {CYBER_PROFILE_TAG}
          </p>

          {/* Focal Morph Bay: Holographic Name transforms in place into a true 3D machined Neural Socket */}
          <div className={styles.morphBay} data-morph-bay>
            <div className={styles.nameWrap} data-hidden={showSocket ? '' : undefined}>
              <div ref={holoStageRef} className={styles.holoStage}>
                <span className={styles.holoCone} aria-hidden="true" />
                <div className={styles.nameRow}>
                  <span className={styles.busTrace} aria-hidden="true" />
                  <div className={styles.nameBox}>
                    <h1 className={styles.name}>
                      <span className={styles.nameMain}>{name}</span>
                    </h1>
                    <span className={styles.nameTop} aria-hidden="true">{name}</span>
                    <span className={styles.nameBot} aria-hidden="true">{name}</span>
                    <span className={styles.holoScan} aria-hidden="true" />
                  </div>
                  <span className={styles.busTrace} aria-hidden="true" />
                </div>
                <div className={styles.emitterBase} aria-hidden="true">
                  <span className={styles.emitterTick} />
                  <span className={styles.emitterCore} />
                  <span className={styles.emitterTick} />
                </div>
              </div>
            </div>

            {/* True 3D Neural Socket & Dock Manifold + Forged 3D Shard (`preserve-3d` shared world) */}
            <div
              className={styles.socketWrap}
              data-visible={showWorld ? '' : undefined}
              data-socket-open={showSocket ? '' : undefined}
              data-port-state={portState}
              aria-hidden="true"
            >
              <span
                ref={socketRef}
                className={styles.socketAnchor}
                data-hero-socket
                data-state={portState}
                data-guides={showGuides ? '' : undefined}
              >
                {/* Shared 3D world: guides, machined housing, AND the forged 3D Shard live here */}
                <span ref={worldRef} className={styles.portWorld} data-hero-world>
                  <span className={styles.portGuides} />
                  {showWorld ? (
                    <Shard ref={flightShardRef} className={styles.flightShard} />
                  ) : null}
                  <span className={styles.portHousing} data-open={showSocket ? '' : undefined}>
                    {/* Gunmetal top & bottom walls */}
                    <span className={`${styles.hFace} ${styles.hTop}`} />
                    <span className={`${styles.hFace} ${styles.hBottom}`} />
                    {/* Recessed dark throat with glowing cyan core */}
                    <span className={styles.throat} />
                    <span className={styles.throatRoof} />
                    <span className={styles.throatFloor} />
                    {/* Machined outer end plate built around the open 26x7 slit */}
                    <span className={styles.portEnd}>
                      <span className={`${styles.endPiece} ${styles.endTop}`} />
                      <span className={`${styles.endPiece} ${styles.endBottom}`} />
                      <span className={`${styles.endPiece} ${styles.endLeft}`} />
                      <span className={`${styles.endPiece} ${styles.endRight}`} />
                      <span className={styles.portSlot} />
                      <span className={styles.portKey} />
                    </span>
                    {/* Brushed gunmetal front bezel (translateZ(+7px)): naturally occludes seated contacts */}
                    <span className={`${styles.hFace} ${styles.hFront}`}>
                      <span className={styles.portLight} />
                    </span>
                    {/* Solid 6-faced rear chassis manifold attached to the machined port */}
                    <span className={styles.dockBody}>
                      <span className={styles.dockFront}>
                        <span className={styles.dockTag}>CLV-04 // LINK</span>
                        <span className={styles.dockBars}>
                          <i />
                          <i />
                          <i />
                        </span>
                      </span>
                      <span className={styles.dockTop} />
                      <span className={styles.dockBottom} />
                      <span className={styles.dockLeft} />
                      <span className={styles.dockRight} />
                    </span>
                  </span>
                </span>

                {/* Unclipped lock sparks & dual concentric shockwaves lifted forward in 3D space */}
                {showSocket && (stage === 'locked' || stage === 'warp') ? (
                  <>
                    <span className={styles.sparks}>
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className={styles.shockwave} />
                    <span className={`${styles.shockwave} ${styles.shockwaveSecondary}`} />
                  </>
                ) : null}

                <span ref={readoutRef} className={styles.socketReadout} data-open={showSocket ? '' : undefined}>
                  {readout || '\u00a0'}
                </span>
              </span>
            </div>
          </div>

          {/* Dive Action Bay: Button itself condenses into the 3D Neural Shard */}
          <div
            className={styles.actions}
            data-dimmed={!reducedDive && (stage === 'align' || stage === 'seat' || stage === 'locked' || stage === 'warp') ? '' : undefined}
          >
            <button
              ref={diveBtnRef}
              type="button"
              className={styles.diveBtn}
              aria-disabled={diving || undefined}
              data-forged={buttonForged ? '' : undefined}
              onClick={handleDive}
              {...cpHooks(design, 'dive')}
            >
              <span ref={divePlateRef} className={styles.divePlate} aria-hidden="true" />
              {stage === 'forge' && !reducedDive ? <span className={styles.forgeRing} aria-hidden="true" /> : null}
              <span ref={diveLabelRef} className={styles.diveLabel}>
                {reducedDive && diving ? 'Linking node 01…' : 'Dive into the net'}
              </span>
              <svg
                ref={diveChevronRef}
                className={styles.diveChevron}
                width="10"
                height="12"
                viewBox="0 0 10 12"
                fill="none"
                aria-hidden="true"
              >
                <path d="M1.5 1.5L8 6L1.5 10.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
              </svg>
            </button>

            <p className={styles.whisper} aria-hidden="true">
              {buttonForged ? 'SHARD DEPLOYED // LINKING' : diving ? 'FORGING SHARD // STANDBY' : 'PORT_00 // READY'}
            </p>
          </div>
        </div>

        <p className="visually-hidden" aria-live="polite">
          {statusNote}
        </p>
      </div>

      {/* Persistent bottom Scroll-Down Hint Note (especially clear on refresh) */}
      <a
        href="#about"
        className={styles.scrollCue}
        data-hidden={diving ? '' : undefined}
        data-returning={returning ? '' : undefined}
        tabIndex={diving ? -1 : undefined}
        aria-hidden={diving || undefined}
      >
        <span className={styles.scrollRail} aria-hidden="true">
          <i className={styles.scrollBead} />
        </span>
        <span className={styles.scrollText}>
          {returning ? 'Skip dive · Scroll down to enter Node 01' : 'Or scroll down to skip to Node 01'}
        </span>
        <svg className={styles.scrollArrow} width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden="true">
          <path d="M1.5 2L6 7.5L10.5 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
        </svg>
      </a>

      {/* SectionStack recede veil */}
      <span data-stack-veil aria-hidden="true" />
    </section>
  )
}
