import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { caseStudyPages, pageNumber, type PageId } from '../../content/caseStudy'
import { projects } from '../../content/projects'
import { decodeFrame } from '../../lib/decode'
import { closeTimeline, EASE, openTimeline, spanOf, type TimelineSpan } from '../../lib/holoTimeline'
import { panelPose, poseTransform } from '../../lib/panelLayout'
import { particleBudget } from '../../lib/particles'
import { fits } from '../../lib/sectionStack'
import { HoloPanel } from './HoloPanel'
import { playSound } from '../../lib/sound'
import styles from './HoloViewer.module.css'

/** Below this the panels become a shallow card stack. */
const PHONE = '(max-width: 760px)'
/** Reduced motion or forced colors: one flat panel, and every change is instant. */
const STILL = '(prefers-reduced-motion: reduce), (forced-colors: active)'
/** The pointer tilt (V6e) follows a fine pointer only. */
const FINE = '(hover: hover) and (pointer: fine)'
/** Tilt reach across the whole window: ±3.5° side to side, ±2.5° up and down. */
const TILT = { y: 7, x: 5 }
/** Panels lift out of the cone (and sink back) one after another, this far apart. */
const STAGGER = 40
/** The front panel's once-only effects after a move: the edge scan, then the arrival glitch. */
const SCAN_MS = 640
const ARRIVE_AT = 360
const LINK = 'Link stable'
/** The phone strip's visible labels; every tab's accessible name stays the full one. */
const SHORT: Record<PageId, string> = { img: 'PRV', what: 'WHAT', how: 'HOW', did: 'DID', proof: 'PROOF' }
/** Motes rise 12 at a time on a desktop, 6 when the one-window layout does not fit (V24). */
const MOTES = { desktop: 12, small: 6 }

/**
 * A running motion. A new open, switch, move or close snaps it to its end state first (Review
 * Focus 2): its animations finish, its timers are dropped, and `end` runs.
 */
interface Run {
  kind: 'open' | 'switch' | 'move' | 'close'
  anims: Animation[]
  timers: number[]
  end: (snapped: boolean) => void
}

interface HoloViewerProps {
  open: boolean
  slug: string
  /** The viewer has closed (Esc or a click outside). */
  onClose: () => void
  /** Show another project (Page Up or Page Down). */
  onSwitch: (slug: string) => void
}

const gig = (index: number) => `GIG ${String(index + 1).padStart(2, '0')}`

/**
 * The layered hologram viewer (shard reader spec V6c, V6e, V6h; V24): a native modal dialog whose
 * pages float as panels around the front one. It has no button bar: ← →, the panel tabs, a swipe or
 * a click on a side panel move the panels, Page Up and Page Down change project, and Esc or a click
 * outside closes. Only the front panel is reachable. Phones get a card stack; reduced motion and
 * forced colors get one flat panel (in CSS).
 */
export function HoloViewer({ open, slug, onClose, onSwitch }: HoloViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([])
  const motesRef = useRef<HTMLDivElement>(null)
  const swipeRef = useRef<{ x: number; y: number } | null>(null)
  const swipedRef = useRef(false)
  const veilRef = useRef<HTMLDivElement>(null)
  const coneRef = useRef<HTMLDivElement>(null)
  const emitRef = useRef<HTMLDivElement>(null)
  const setRef = useRef<HTMLDivElement>(null)
  const leavingRef = useRef<HTMLDivElement>(null)
  const hudTopRef = useRef<HTMLDivElement>(null)
  const hudBottomRef = useRef<HTMLDivElement>(null)
  const linkTextRef = useRef<HTMLSpanElement>(null)
  const scrambleRef = useRef<HTMLSpanElement>(null)
  const runRef = useRef<Run | null>(null)
  const motionRef = useRef<'open' | 'switch' | 'move' | null>(null)
  const shownRef = useRef(false)
  const decodeRef = useRef(false)

  const at = Math.max(0, projects.findIndex((p) => p.slug === slug))
  const project = projects[at]
  const pages = caseStudyPages(project)
  const panelLabel = (k: number) => `Panel ${k + 1} of ${pages.length}: ${pages[k].label}`

  // The front page belongs to one project: a switch starts again at page 1.
  const [view, setView] = useState({ slug, front: 0 })
  const front = view.slug === slug ? Math.min(view.front, pages.length - 1) : 0
  const [announce, setAnnounce] = useState('')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  // The set a switch leaves behind, sinking into the cone while the new one rises.
  const [leaving, setLeaving] = useState<{ slug: string; front: number } | null>(null)
  const [link, setLink] = useState(false)
  // The ambient light loops (cone drift, motes, emitter breathe): on from the first settled open until the
  // close has finished, so a switch or the close fade never stops them mid-cycle (that read as a flicker).
  const [ambient, setAmbient] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  // With no motion there is no assembly to wait for.
  const stable = link || (open && window.matchMedia(STILL).matches)
  // The motes belong to one open: counted when it starts, and gone when it ends or in the flat view.
  const motes = useMemo(
    () => (open && !window.matchMedia(STILL).matches ? Math.min(fits({ w: innerWidth, h: innerHeight }) ? MOTES.desktop : MOTES.small, particleBudget(innerWidth * innerHeight, navigator.hardwareConcurrency)) : 0),
    [open],
  )

  useEffect(() => {
    const query = window.matchMedia(PHONE)
    const change = () => setPhone(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])

  // Open before paint, then measure the stage straight away, so the first frame never uses a stale size.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const stage = stageRef.current
    if (!dialog || !stage) return
    if (!open) {
      if (dialog.open) dialog.close()
      return
    }
    if (!dialog.open) {
      dialog.showModal()
      shownRef.current = true
      motionRef.current = 'open'
      titleRef.current?.focus()
    }
    const measure = () => {
      const r = stage.getBoundingClientRect()
      setSize((old) => (old.width === r.width && old.height === r.height ? old : { width: r.width, height: r.height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [open])

  // ---------- Motion (V6g): one continuous open, switch and close ----------

  const still = () => window.matchMedia(STILL).matches

  function snap() {
    const run = runRef.current
    if (!run) return
    runRef.current = null
    run.timers.forEach((timer) => window.clearTimeout(timer))
    run.anims.forEach((anim) => {
      try {
        anim.finish()
      } catch {
        anim.cancel()
      }
    })
    run.end(true)
  }

  function begin(kind: Run['kind'], end: Run['end']): Run {
    snap()
    const run: Run = { kind, anims: [], timers: [], end }
    runRef.current = run
    return run
  }

  function done(run: Run) {
    if (runRef.current !== run) return
    runRef.current = null
    run.end(false)
  }

  const play = (run: Run, el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    if (el) run.anims.push(el.animate(keyframes, options))
  }
  const later = (run: Run, ms: number, fn: () => void) => run.timers.push(window.setTimeout(fn, ms))
  const length = (span: TimelineSpan) => span.end - span.start

  /** The viewer emitter's resting place: just above the stage floor. */
  const rest = () => `translate3d(0px, ${((stageRef.current?.clientHeight ?? 0) / 2 - (phone ? 14 : 30)).toFixed(1)}px, 0px)`
  /** Where panels project out from and retract into: a point of light at the bottom emitter lens. */
  const seed = () => `${rest()} scale3d(0.04, 0.01, 1)`
  /** A panel's resting pose, opacity and filter, as React set them inline. */
  const poseOf = (el: Element) => (el as HTMLElement).style.transform
  /** `scale3d` appended to a pose; an empty pose must not become the invalid `none scale3d(...)`. */
  const squash = (pose: string, x: number, y: number) => `${pose} scale3d(${x}, ${y}, 1)`.trim()
  const opacityOf = (el: Element) => (el as HTMLElement).style.opacity || '1'
  /** The panel's filter with its brightness swapped, keeping any depth blur so the lists interpolate. */
  const glow = (el: Element, b: number) => {
    const blur = /blur\([^)]*\)/.exec((el as HTMLElement).style.filter)?.[0]
    return blur ? `${blur} brightness(${b})` : `brightness(${b})`
  }
  const restFilter = (el: Element) => (el as HTMLElement).style.filter || 'brightness(1)'
  /** FLIP "first": the page emitter, in the viewer emitter's coordinates. Measured each time, so a resize is followed. */
  function fromPage() {
    const stage = stageRef.current?.getBoundingClientRect()
    // A phone has no page emitter, so the light leaves from the open project's shard.
    const from = document.querySelector('#projects [data-emitter-core]') ?? document.querySelector('#projects [data-shard][data-lit]')
    const page = from?.getBoundingClientRect()
    if (!stage || !page?.width) return rest()
    // After a project switch that shard can be off screen; the light then stays at the viewer's own emitter.
    if (phone && (page.bottom <= 0 || page.top >= window.innerHeight)) return rest()
    const dx = page.left + page.width / 2 - (stage.left + stage.width / 2)
    const dy = page.top + page.height / 2 - (stage.top + stage.height / 2)
    return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`
  }

  /** A set's panels, farthest first (the front panel last). */
  function byDepth(set: HTMLElement | null, at: number) {
    const els = set ? [...set.children] : []
    return els
      .map((el, k) => ({ el, z: panelPose(k, at, els.length, phone).z }))
      .sort((a, b) => a.z - b.z)
      .map((x) => x.el)
  }

  /** Flares the bottom projector emitter: core ignition, concentric ring surge, aperture aura, and shockwave pulse. */
  function flare(run: Run, span: TimelineSpan) {
    const host = emitRef.current
    if (!host) return
    const svg = host.querySelector('[data-emit-svg]')
    const core = host.querySelector('[data-viewer-core]')
    const aura = host.querySelector('[data-emit-aura]')
    const pulse = host.querySelector('[data-emit-pulse]')
    const options = { duration: length(span), delay: span.start, easing: EASE.out }
    // One peak keyframe: the start and end come from the light's current (breathing) state, so nothing snaps.
    play(run, core, [{ transform: 'scale(2.35, 1.9)', opacity: 1, offset: 0.32 }], options)
    play(
      run,
      svg,
      [
        { transform: 'scale(0.84)', opacity: 0.72 },
        { transform: 'scale(1.12)', opacity: 1, offset: 0.38 },
        { transform: 'scale(1)', opacity: 0.95 },
      ],
      options,
    )
    play(run, aura, [{ transform: 'scale(1.45)', opacity: 1, offset: 0.35 }], options)
    play(
      run,
      pulse,
      [
        { transform: 'scale(0.35)', opacity: 0 },
        { transform: 'scale(0.7)', opacity: 0.85, offset: 0.2 },
        { transform: 'scale(1.55)', opacity: 0 },
      ],
      { duration: Math.max(420, length(span)), delay: span.start, easing: EASE.out },
    )
  }

  /**
   * The emitter's dashed rings ripple out of the core on open (inner first) and collapse back into it on
   * close (outer first), instead of popping in and out. Scale and opacity only; the dash spin keeps running.
   */
  function rings(run: Run, at: number, out: boolean) {
    const all = [...(emitRef.current?.querySelectorAll('[data-emit-ring]') ?? [])]
    const order = out ? all : [...all].reverse()
    const hidden = { transform: 'scale(0.18)', opacity: 0 }
    order.forEach((ring, i) => {
      const frames = out
        ? [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.25 }, hidden]
        : [hidden, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }]
      play(run, ring, frames, { duration: out ? 380 : 560, delay: at + i * 110, easing: out ? EASE.in : EASE.out, fill: out ? 'forwards' : 'backwards' })
    })
  }

  /** Quick projector pulse from the bottom emitter when cycling between case-study panels. */
  function pulseEmitter(run: Run) {
    const host = emitRef.current
    const core = host?.querySelector('[data-viewer-core]')
    const pulse = host?.querySelector('[data-emit-pulse]')
    const aura = host?.querySelector('[data-emit-aura]')
    // A soft swell, not a blink: peak-only keyframes ease out of and back into the breathing loop, and the
    // ripple fades in before it spreads.
    const swell = { duration: 820, easing: EASE.inOut }
    play(run, core, [{ transform: 'scale(2.4, 1.9)', offset: 0.35 }], swell)
    play(run, aura, [{ opacity: 1, transform: 'scale(1.55)', offset: 0.35 }], swell)
    host?.querySelectorAll('[data-emit-ring]').forEach((ring, i) =>
      play(run, ring, [{ transform: 'scale(1.14)', offset: 0.35 }], { ...swell, delay: i * 70 }),
    )
    play(
      run,
      pulse,
      [
        { transform: 'scale(0.45)', opacity: 0 },
        { transform: 'scale(1)', opacity: 1, offset: 0.25 },
        { transform: 'scale(2.1)', opacity: 0 },
      ],
      { duration: 860, easing: EASE.out },
    )
    play(
      run,
      coneRef.current,
      [{ opacity: 1, offset: 0.4 }],
      swell,
    )
  }

  /**
   * The once-only effects play outside the run: a snap never finishes them halfway, and each ends
   * by itself within 640 ms. A snapped run drops its timers, so a snapped motion plays none.
   */
  const effect = (el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions) => el?.animate(keyframes, options)

  /**
   * Scan-beam print: a bright line climbs the glass from the emitter side while the page is drawn in
   * behind it (a clip wipe, over-bright at first), then the image flickers and its color channels
   * split for a moment before it stabilizes.
   */
  function print(run: Run, panel: Element | undefined, delay: number, duration: number) {
    if (!panel) return
    play(
      run,
      panel.querySelector('[data-inner]'),
      [
        { clipPath: 'inset(100% 0 0 0)', filter: 'brightness(2.4) saturate(1.5)' },
        { clipPath: 'inset(0% 0 0 0)', filter: 'brightness(1) saturate(1)' },
      ],
      { delay, duration, easing: EASE.inOut, fill: 'backwards' },
    )
    play(
      run,
      panel.querySelector('[data-beam]'),
      [
        { top: '100%', opacity: 0 },
        { opacity: 1, offset: 0.08 },
        { opacity: 1, offset: 0.88 },
        { top: '0%', opacity: 0 },
      ],
      { delay, duration, easing: EASE.inOut },
    )
    later(run, delay + duration, () => flicker(panel))
  }

  /** Power settling: a few dropped frames and an RGB split that closes up. Outside the run, so a snap never freezes it. */
  function flicker(panel: Element) {
    const inner = panel.querySelector('[data-inner]')
    const step = 'steps(1, end)'
    effect(inner, [
      { opacity: 1, easing: step },
      { opacity: 0.4, offset: 0.12, easing: step },
      { opacity: 1, offset: 0.24, easing: step },
      { opacity: 0.72, offset: 0.46, easing: step },
      { opacity: 1, offset: 0.58 },
      { opacity: 1 },
    ], { duration: 260 })
    effect(inner, [
      { filter: 'drop-shadow(-4px 0 rgb(255 48 79 / 0.75)) drop-shadow(4px 0 rgb(0 240 255 / 0.75))' },
      { filter: 'drop-shadow(0px 0 rgb(255 48 79 / 0)) drop-shadow(0px 0 rgb(0 240 255 / 0))' },
    ], { duration: 300, easing: EASE.out })
  }

  /** The arrival glitch: the frame tears for a moment and the corner ticks lock in. */
  function arrive(panel: Element | undefined) {
    const step = 'steps(1, end)'
    effect(panel?.querySelector('[data-frame]'), [
      { clipPath: 'inset(0 0 70% 0)', transform: 'translateX(-6px)', easing: step },
      { clipPath: 'inset(40% 0 20% 0)', transform: 'translateX(5px)', easing: step },
      { clipPath: 'inset(75% 0 0 0)', transform: 'translateX(-3px)', easing: step },
      { clipPath: 'inset(10% 0 55% 0)', transform: 'translateX(2px)', easing: step },
      { clipPath: 'inset(0 0 0 0)', transform: 'none' },
    ], { duration: 260 })
    for (const tick of panel?.querySelectorAll('[data-ticks] i') ?? []) {
      effect(tick, [{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE.rise })
    }
  }

  /**
   * Line-expand materialize: each panel shoots out of the emitter as a point, lands at its pose as
   * a thin over-bright line, then opens to full height with a small overshoot. Far panels first;
   * the front one is then printed by the scan beam and glitches as it locks.
   */
  function rise(run: Run, span: TimelineSpan) {
    const order = byDepth(setRef.current, 0)
    const each = Math.max(1, length(span) - (order.length - 1) * STAGGER)
    order.forEach((el, n) => {
      const pose = poseOf(el)
      play(
        run,
        el,
        [
          { transform: seed(), opacity: 0, filter: glow(el, 3), easing: EASE.out },
          { transform: squash(pose, 0.72, 0.012), opacity: 1, filter: glow(el, 3.2), offset: 0.34, easing: EASE.rise },
          { transform: squash(pose, 1.015, 1.035), opacity: opacityOf(el), filter: glow(el, 1.5), offset: 0.72, easing: EASE.out },
          { transform: pose || 'none', opacity: opacityOf(el), filter: restFilter(el) },
        ],
        { duration: each, delay: span.start + n * STAGGER, easing: 'linear', fill: 'backwards' },
      )
    })
    const front = order.at(-1)
    const frontAt = span.start + (order.length - 1) * STAGGER
    print(run, front, frontAt + each * 0.34, Math.max(380, each * 0.78))
    later(run, span.end, () => arrive(front))
  }

  /**
   * Dematerialize: each panel squeezes to a bright horizontal line, the line pinches to a point,
   * and the point is pulled down into the emitter. Nearest first.
   */
  function sink(run: Run, set: HTMLElement | null, at: number, span: TimelineSpan) {
    const order = byDepth(set, at).reverse()
    const each = Math.max(1, length(span) - (order.length - 1) * STAGGER)
    order.forEach((el, n) => {
      const pose = poseOf(el)
      play(
        run,
        el,
        [
          { transform: pose || 'none', opacity: opacityOf(el), filter: restFilter(el), easing: EASE.in },
          { transform: squash(pose, 1.03, 0.012), opacity: 1, filter: glow(el, 3), offset: 0.42, easing: EASE.inOut },
          { transform: squash(pose, 0.03, 0.012), opacity: 1, filter: glow(el, 3.6), offset: 0.7, easing: EASE.in },
          { transform: seed(), opacity: 0, filter: glow(el, 1) },
        ],
        { duration: each, delay: span.start + n * STAGGER, easing: 'linear', fill: 'forwards' },
      )
    })
  }

  const fade = (run: Run, el: Element | null, from: number, to: number, span: TimelineSpan, easing: string, fill: FillMode) =>
    play(run, el, [{ opacity: from }, { opacity: to }], { duration: length(span), delay: span.start, easing, fill })

  /** Open and switch end with the link stable; only a natural end decodes the readout. */
  const settled = (snapped: boolean) => {
    if (!snapped) decodeRef.current = true
    setLink(true)
    setAmbient(true)
    setLeaving(null)
  }

  function playOpen() {
    const timeline = openTimeline(false)
    const [glide, veil, cone, panels, bars] = (['glide', 'veil', 'cone', 'panels', 'bars'] as const).map((step) => spanOf(timeline, step))
    const run = begin('open', settled)
    const from = fromPage()
    play(run, emitRef.current, [
      { transform: from, offset: 0 },
      { transform: from, offset: glide.start / glide.end, easing: EASE.inOut },
      { transform: rest() },
    ], { duration: glide.end })
    flare(run, spanOf(timeline, 'flare'))
    rings(run, spanOf(timeline, 'flare').start, false)
    fade(run, veilRef.current, 0, 1, veil, EASE.inOut, 'backwards')
    // Line expand on the light itself: a thin stem shoots up out of the lens, then fans open into the cone.
    const coneLead = 180
    play(
      run,
      coneRef.current,
      [
        { transform: 'translateX(-50%) scale3d(0.02, 0.02, 1)', opacity: 0, easing: EASE.out },
        { transform: 'translateX(-50%) scale3d(0.025, 1.02, 1)', opacity: 1, offset: 0.4, easing: EASE.rise },
        { transform: 'translateX(-50%) scale3d(1.05, 1.02, 1)', opacity: 0.96, offset: 0.78, easing: EASE.out },
        { transform: 'translateX(-50%) scale3d(1, 1, 1)', opacity: 0.82 },
      ],
      { duration: length(cone) + coneLead, delay: Math.max(0, cone.start - coneLead), easing: 'linear', fill: 'backwards' },
    )
    rise(run, panels)
    for (const bar of [hudTopRef.current, hudBottomRef.current]) fade(run, bar, 0, 1, bars, EASE.out, 'backwards')
    later(run, panels.end + 40, () => done(run))
  }

  /** The old set retracts into the glowing bottom cone while the emitter surges and projects the new set upward. */
  function playSwitch() {
    const timeline = openTimeline(false)
    const shift = spanOf(timeline, 'flare').start
    const moved = (span: TimelineSpan): TimelineSpan => ({ step: span.step, start: span.start - shift, end: span.end - shift })
    const run = begin('switch', settled)
    sink(run, leavingRef.current, leaving?.front ?? 0, spanOf(closeTimeline(false), 'panels'))
    flare(run, moved(spanOf(timeline, 'flare')))
    play(
      run,
      coneRef.current,
      [
        { transform: 'translateX(-50%) scale3d(1, 1, 1)', opacity: 0.82 },
        { transform: 'translateX(-50%) scale3d(0.52, 0.42, 1)', opacity: 0.55, offset: 0.32 },
        { transform: 'translateX(-50%) scale3d(1.06, 1.08, 1)', opacity: 1, offset: 0.7 },
        { transform: 'translateX(-50%) scale3d(1, 1, 1)', opacity: 0.82 },
      ],
      { duration: 640, easing: EASE.inOut },
    )
    const panels = moved(spanOf(timeline, 'panels'))
    rise(run, panels)
    later(run, panels.end + 40, () => done(run))
  }

  function playMove() {
    const run = begin('move', () => {})
    const panel = setRef.current?.children[front]
    pulseEmitter(run)
    // The new front page is re-printed by the beam while it glides forward into place.
    print(run, panel, 60, SCAN_MS - 120)
    later(run, ARRIVE_AT, () => arrive(panel))
    later(run, SCAN_MS, () => done(run))
  }

  // Plays the motion the last open, switch or move asked for, once its panels are on the page.
  useLayoutEffect(() => {
    const kind = motionRef.current
    motionRef.current = null
    if (!kind || !open) return
    if (kind === 'open') playSound(still() ? 'open' : 'project')
    if (still()) return
    if (kind === 'open') playOpen()
    else if (kind === 'switch') playSwitch()
    else playMove()
    // Only a change of open, project or front panel starts a motion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slug, front])

  // "Link stable" decodes once as the assembly lands. The scramble is drawn in its own span, which
  // React leaves empty, while the real text (React's) hides; both are aria-hidden.
  useEffect(() => {
    const scramble = scrambleRef.current
    const label = linkTextRef.current
    if (!link || !decodeRef.current || !scramble || !label) return
    decodeRef.current = false
    const start = performance.now()
    const stop = () => {
      cancelAnimationFrame(frame)
      scramble.textContent = ''
      label.hidden = false
    }
    label.hidden = true
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 300)
      scramble.textContent = decodeFrame(LINK, t)
      if (t < 1) frame = requestAnimationFrame(tick)
      else stop()
    })
    return stop
  }, [link])

  // A timer must not outlive the viewer.
  useEffect(() => () => runRef.current?.timers.forEach((timer) => window.clearTimeout(timer)), [])

  function tilt(x: number, y: number) {
    sceneRef.current?.style.setProperty('--ry', `${x.toFixed(2)}deg`)
    sceneRef.current?.style.setProperty('--rx', `${y.toFixed(2)}deg`)
    // The Fresnel rim brightens with the tilt: 0 at rest, 1 at the window's edge.
    sceneRef.current?.style.setProperty('--tilt', Math.min(1, Math.hypot(x / (TILT.y / 2), y / (TILT.x / 2))).toFixed(2))
  }

  /** Tilt follows a fine pointer and stops when it stops; never on touch, a phone, or in the flat view. */
  function onPointerMove(event: PointerEvent<HTMLDialogElement>) {
    if (event.pointerType !== 'mouse' || phone || still() || !window.matchMedia(FINE).matches || runRef.current?.kind === 'close') return
    tilt((event.clientX / window.innerWidth - 0.5) * TILT.y, -(event.clientY / window.innerHeight - 0.5) * TILT.x)
  }

  /** The close: the open played backwards. A second close (Esc again) snaps it shut. */
  function close() {
    const dialog = dialogRef.current
    if (!dialog?.open) return
    if (runRef.current?.kind === 'close' || still()) {
      if (runRef.current?.kind !== 'close') playSound('back')
      snap()
      dialog.close()
      finishClose()
      return
    }
    playSound('collapse')
    // Silences the process pipeline's timers while the viewer folds up.
    dialog.dataset.closing = ''
    const timeline = closeTimeline(false)
    const [bars, panels, cone, veil, flareSpan, glide] = (['bars', 'panels', 'cone', 'veil', 'flare', 'glide'] as const).map((step) => spanOf(timeline, step))
    const run = begin('close', () => {
      dialog.close()
      run.anims.forEach((anim) => anim.cancel())
      finishClose()
    })
    setLink(false)
    tilt(0, 0)
    for (const bar of [hudTopRef.current, hudBottomRef.current]) fade(run, bar, 1, 0, bars, EASE.in, 'forwards')
    sink(run, setRef.current, front, panels)
    play(
      run,
      coneRef.current,
      [
        { transform: 'translateX(-50%) scale3d(1, 1, 1)', opacity: 0.82, easing: EASE.in },
        { transform: 'translateX(-50%) scale3d(0.025, 1, 1)', opacity: 1, offset: 0.5, easing: EASE.in },
        { transform: 'translateX(-50%) scale3d(0.02, 0.02, 1)', opacity: 0 },
      ],
      { duration: length(cone) + 120, delay: cone.start, easing: 'linear', fill: 'forwards' },
    )
    fade(run, veilRef.current, 1, 0, veil, EASE.inOut, 'forwards')
    flare(run, flareSpan)
    rings(run, cone.start, true)
    play(run, emitRef.current, [{ transform: rest() }, { transform: fromPage() }], { duration: length(glide), delay: glide.start, easing: EASE.inOut, fill: 'forwards' })
    // The packet's run back up the trace is the rack's, once the viewer has closed.
    void Promise.all(run.anims.map((anim) => anim.finished)).then(() => done(run), () => {})
  }

  // Every close lands here once, including one the browser makes without a cancel event (a second Esc).
  function finishClose() {
    if (!shownRef.current) return
    shownRef.current = false
    delete dialogRef.current?.dataset.closing
    snap()
    setAnnounce('')
    setLeaving(null)
    setLink(false)
    setAmbient(false)
    setDrawerOpen(false)
    // The next open starts again at panel 1.
    setView((old) => ({ ...old, front: 0 }))
    tilt(0, 0)
    onClose()
  }

  function onDialogClose() {
    finishClose()
  }

  function go(k: number) {
    const next = (k + pages.length) % pages.length
    if (next === front || runRef.current?.kind === 'close') return
    snap()
    playSound('page')
    motionRef.current = 'move'
    // Focus inside the old front panel would be left in an inert one: hand it to the title. A tab keeps it, on the new tab.
    if (sceneRef.current?.contains(document.activeElement)) titleRef.current?.focus()
    else if (tabsRef.current.includes(document.activeElement as HTMLButtonElement)) tabsRef.current[next]?.focus()
    setView({ slug, front: next })
    setAnnounce(panelLabel(next))
  }

  function switchTo(index: number) {
    if (runRef.current?.kind === 'close') return
    setDrawerOpen(false)
    const target = projects[(index + projects.length) % projects.length]
    titleRef.current?.focus()
    if (target.slug === slug) return
    snap()
    playSound('travel')
    if (!still()) setLeaving({ slug, front })
    setLink(false)
    motionRef.current = 'switch'
    const first = caseStudyPages(target)
    setAnnounce(`${target.title}. Panel 1 of ${first.length}: ${first[0].label}`)
    onSwitch(target.slug)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && drawerOpen) {
      event.preventDefault()
      event.stopPropagation()
      setDrawerOpen(false)
      return
    }
    const target = event.target as Element
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      go(front + (event.key === 'ArrowRight' ? 1 : -1))
    } else if ((event.key === 'Home' || event.key === 'End') && target.closest('[role="tab"]')) {
      event.preventDefault()
      go(event.key === 'Home' ? 0 : pages.length - 1)
    } else if ((event.key === 'PageDown' || event.key === 'PageUp') && !target.closest('[role="region"][tabindex]')) {
      // A reading region keeps its own paging keys.
      event.preventDefault()
      switchTo(at + (event.key === 'PageDown' ? 1 : -1))
    }
  }

  // A click on empty space (the stage, the HUD bars or the dialog itself) is a click outside the panels.
  function onBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (swipedRef.current) {
      swipedRef.current = false
      return
    }
    const hit = event.target
    if (drawerOpen && hit instanceof Element && !hit.closest('[data-holo-switcher]')) {
      setDrawerOpen(false)
      return
    }
    if (hit === dialogRef.current || hit === stageRef.current || hit === sceneRef.current || hit === hudTopRef.current || hit === hudBottomRef.current) close()
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swipedRef.current = false
    if (event.pointerType !== 'mouse') swipeRef.current = { x: event.clientX, y: event.clientY }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = swipeRef.current
    swipeRef.current = null
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipedRef.current = true
      go(front + (dx < 0 ? 1 : -1))
    }
  }

  // The motes rest while the tab is hidden (V24).
  useEffect(() => {
    const el = motesRef.current
    if (!el) return
    const sync = () => el.toggleAttribute('data-paused', document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [motes])

  const perspective = phone ? 900 : 1400

  /** One mote's path: where it starts across the floor, how long it rises (5 to 9 s) and where in that rise it begins. */
  const mote = (i: number) => ({ '--x': `${(i * 37 + 11) % 90 + 5}%`, '--d': `${5 + ((i * 7) % 5)}s`, '--o': ((i * 13) % 10) / 10 }) as CSSProperties

  return (
    <dialog
      ref={dialogRef}
      className={styles.viewer}
      aria-labelledby="holo-viewer-title"
      aria-describedby="holo-viewer-keys"
      data-holo-viewer
      onKeyDown={onKeyDown}
      onPointerMove={onPointerMove}
      onClick={onBackdrop}
      onClose={onDialogClose}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      {/* Our own backdrop, so the blur and dim fade on the same timeline as the rest. */}
      <div ref={veilRef} className={styles.veil} aria-hidden="true" data-veil />
      <div ref={hudTopRef} className={styles.hudTop}>
        <div className={styles.switcherWrap} data-holo-switcher>
          <h2 ref={titleRef} id="holo-viewer-title" className={styles.title} tabIndex={-1}>
            <button
              type="button"
              className={styles.switcherBtn}
              aria-haspopup="menu"
              aria-expanded={drawerOpen}
              aria-label={`${gig(at)} ${project.title}, project ${at + 1} of ${projects.length}. Switch project`}
              onClick={() => setDrawerOpen((was) => !was)}
            >
              <small className={styles.switcherGig}>{gig(at)}</small>
              <span className={styles.switcherName}>{project.title}</span>
              <span className={styles.switcherStep} aria-hidden="true">
                {String(at + 1).padStart(2, '0')}/{String(projects.length).padStart(2, '0')} ▾
              </span>
            </button>
          </h2>
          {drawerOpen && (
            <div className={styles.drawer} role="menu" aria-label="Switch project">
              {projects.map((item, i) => (
                <button
                  key={item.slug}
                  type="button"
                  role="menuitemradio"
                  aria-checked={i === at}
                  className={styles.drawerItem}
                  data-active={i === at ? '' : undefined}
                  onClick={() => switchTo(i)}
                >
                  <span className={styles.drawerGig}>{gig(i)}</span>
                  <span className={styles.drawerTitle}>{item.title}</span>
                  <span className={styles.drawerKind}>{item.status === 'completed' ? 'DONE' : 'WIP'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={styles.topRight}>
          <p id="holo-viewer-keys" className={`${styles.readout} ${styles.keys}`}>
            <span aria-hidden="true">FRESNEL PROJECTION // <b>{stable ? 'LOCKED' : 'SYNC'}</b></span>
            <span className="visually-hidden">
              Arrow keys: panels. Page Up and Page Down: projects. Esc: close.
            </span>
          </p>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Close hologram viewer"
            onClick={close}
          >
            <span aria-hidden="true">ESC</span> <span aria-hidden="true">✕</span>
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={styles.stage}
        role="region"
        aria-roledescription="carousel"
        aria-label="Case study panels"
        data-live={stable ? '' : undefined}
        data-glow={ambient || stable ? '' : undefined}
        style={{ perspective: `${perspective}px` }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div ref={coneRef} className={styles.cone} aria-hidden="true" data-cone>
          <i className={styles.coneA} data-ambient />
          <i className={styles.coneB} data-ambient />
        </div>
        {motes > 0 && (
          <div ref={motesRef} className={styles.motes} aria-hidden="true" data-motes data-ambient>
            {Array.from({ length: motes }, (_, i) => (
              <i key={i} style={mote(i)} />
            ))}
          </div>
        )}
        <div ref={sceneRef} className={styles.scene} data-holo-scene>
          {/* Three planes, each tilting a share of the pointer: the rear trace 0.3, the panels 0.6, the HUD 1 (V24). */}
          <div className={`${styles.plane} ${styles.rear}`} aria-hidden="true" data-plane="rear">
            <i />
            <i />
          </div>
          <div ref={emitRef} className={styles.emit} aria-hidden="true" data-viewer-emitter>
            <i className={styles.emitAura} data-emit-aura />
            <i className={styles.emitPulse} data-emit-pulse />
            <svg className={styles.emitSvg} data-emit-svg viewBox="0 0 360 92" focusable="false">
              <ellipse className={styles.emitRingCyan} data-emit-ring cx="180" cy="46" rx="164" ry="38" fill="none" stroke="rgba(0,240,255,0.68)" strokeWidth="1.5" strokeDasharray="24 10 6 10" />
              <ellipse className={styles.emitRingYellow} data-emit-ring cx="180" cy="46" rx="116" ry="27" fill="none" stroke="rgba(245,233,0,0.78)" strokeWidth="1.6" strokeDasharray="36 14" />
              <ellipse className={styles.emitRingInner} data-emit-ring cx="180" cy="46" rx="68" ry="16" fill="rgba(0,240,255,0.28)" stroke="#00f0ff" strokeWidth="1.5" />
              <ellipse cx="180" cy="46" rx="26" ry="7" fill="rgba(210,252,255,0.9)" />
            </svg>
            <i className={styles.emitCore} data-viewer-core />
          </div>
          <div className={`${styles.plane} ${styles.mid}`} data-plane="panel">
            {open && leaving && (
              <div ref={leavingRef} className={styles.set} aria-hidden="true" inert>
                {(() => {
                  const old = projects.find((p) => p.slug === leaving.slug) ?? project
                  const oldPages = caseStudyPages(old)
                  return oldPages.map((page, k) => {
                    const pose = panelPose(k, leaving.front, oldPages.length, phone)
                    return (
                      <HoloPanel
                        key={page.id}
                        project={old}
                        page={page}
                        label={`Panel ${k + 1} of ${oldPages.length}: ${page.label}`}
                        front={false}
                        onPick={() => {}}
                        style={{
                          transform: poseTransform(pose, size.width, size.height, perspective),
                          opacity: 1 - pose.dim,
                          filter: pose.blur ? `blur(${pose.blur}px) brightness(0.8)` : undefined,
                          pointerEvents: 'none',
                        }}
                      />
                    )
                  })
                })()}
              </div>
            )}
            <div ref={setRef} className={styles.set}>
              {open &&
                pages.map((page, k) => {
                  const pose = panelPose(k, front, pages.length, phone)
                  return (
                    <HoloPanel
                      key={`${slug}-${page.id}`}
                      project={project}
                      page={page}
                      panelIndex={k}
                      label={panelLabel(k)}
                      front={k === front}
                      onPick={() => go(k)}
                      style={{
                        transform: poseTransform(pose, size.width, size.height, perspective),
                        opacity: 1 - pose.dim,
                        filter: pose.blur ? `blur(${pose.blur}px) brightness(0.8)` : undefined,
                        pointerEvents: pose.dim >= 1 ? 'none' : undefined,
                      }}
                    />
                  )
                })}
            </div>
          </div>
          <div className={`${styles.plane} ${styles.hud}`} aria-hidden="true" data-plane="hud">
            <i className={styles.fresnel} data-fresnel />
            <i className={styles.bracket} />
            <i className={styles.bracket} />
            <i className={styles.bracket} />
            <i className={styles.bracket} />
          </div>
        </div>
      </div>

      <div ref={hudBottomRef} className={styles.hudBottom}>
        <span className={styles.readout} aria-hidden="true">
          Panel <b>{String(front + 1).padStart(2, '0')}/{String(pages.length).padStart(2, '0')}</b> · {pages[front].label}
        </span>
        <div className={styles.tabs} role="tablist" aria-label="Panels" data-cp-chamfer={phone ? '' : undefined}>
          {pages.map((page, k) => (
            <button
              key={page.id}
              id={`holo-tab-${k}`}
              ref={(node) => {
                tabsRef.current[k] = node
              }}
              type="button"
              role="tab"
              aria-controls={k === front ? `holo-panel-${k}` : undefined}
              className={styles.ix}
              aria-label={phone ? `${pageNumber(page.id)} ${SHORT[page.id]}, ${page.label}` : `${pageNumber(page.id)} ${page.label}`}
              aria-selected={k === front}
              tabIndex={k === front ? 0 : -1}
              onClick={() => go(k)}
            >
              <i className={styles.tickBar} aria-hidden="true" />
              <span className={styles.tickMeta}>
                <b>{pageNumber(page.id)}</b> <span className={styles.full}>{page.label}</span>
                <span className={styles.short}>{SHORT[page.id]}</span>
              </span>
            </button>
          ))}
        </div>
        <span className={`${styles.readout} ${styles.link}`} aria-hidden="true" data-link data-stable={stable ? '' : undefined}>
          <i />
          <span ref={scrambleRef} />
          <span ref={linkTextRef}>{stable ? LINK : 'Link acquiring'}</span>
        </span>
      </div>
      <p className="visually-hidden" aria-live="polite" data-holo-announce>
        {announce}
      </p>
    </dialog>
  )
}
