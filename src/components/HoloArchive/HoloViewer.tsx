import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { caseStudyPages, pageNumber } from '../../content/caseStudy'
import { projects } from '../../content/projects'
import { decodeFrame } from '../../lib/decode'
import { closeTimeline, EASE, openTimeline, spanOf, type TimelineSpan } from '../../lib/holoTimeline'
import { panelPose, poseTransform } from '../../lib/panelLayout'
import { HoloPanel } from './HoloPanel'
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
  /** The viewer has closed (✕, Esc or the backdrop). */
  onClose: () => void
  /** Show another project (Prev, Next or the Projects list). */
  onSwitch: (slug: string) => void
}

const gig = (index: number) => `GIG ${String(index + 1).padStart(2, '0')}`

/**
 * The layered hologram viewer (shard reader spec V6c, V6e, V6h): a native modal dialog whose
 * pages float as panels around the front one. ◂ ▸, ← →, swipe, the index, or clicking a side
 * panel pulls that panel to the front. Only the front panel is reachable. Phones get a card
 * stack; reduced motion and forced colors get one flat panel (in CSS).
 */
export function HoloViewer({ open, slug, onClose, onSwitch }: HoloViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const projectsRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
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
  const [drawer, setDrawer] = useState(false)
  const drawerFxRef = useRef<{ anims: Animation[]; closing: boolean }>({ anims: [], closing: false })
  const drawerOpeningRef = useRef(false)
  const [announce, setAnnounce] = useState('')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  // The set a switch leaves behind, sinking into the cone while the new one rises.
  const [leaving, setLeaving] = useState<{ slug: string; front: number } | null>(null)
  const [link, setLink] = useState(false)
  // With no motion there is no assembly to wait for.
  const stable = link || (open && window.matchMedia(STILL).matches)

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
  /** Where panels lift from and sink to: a point on the emitter. */
  const seed = () => `${rest()} scale(0.03)`
  /** FLIP "first": the page emitter, in the viewer emitter's coordinates. Measured each time, so a resize is followed. */
  function fromPage() {
    const stage = stageRef.current?.getBoundingClientRect()
    const page = document.querySelector('#projects [data-emitter-core]')?.getBoundingClientRect()
    if (!stage || !page?.width) return rest()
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

  function flare(run: Run, span: TimelineSpan) {
    const [far, near, core] = emitRef.current?.children ?? []
    const options = { duration: length(span), delay: span.start, easing: EASE.out }
    play(run, core, [{ transform: 'scale(1)' }, { transform: 'scale(2.6)', filter: 'brightness(1.8)', offset: 0.3 }, { transform: 'scale(1)' }], options)
    play(run, near, [{ transform: 'rotateX(78deg) scale(0.9)', opacity: 0.75 }, { transform: 'rotateX(78deg) scale(1.15)', opacity: 0.95, offset: 0.4 }, { transform: 'rotateX(78deg) scale(1)', opacity: 0.35 }], options)
    play(run, far, [{ transform: 'rotateX(78deg) scale(0.5)', opacity: 0.2 }, { transform: 'rotateX(78deg) scale(1)', opacity: 0.22 }], options)
  }

  /**
   * The once-only effects play outside the run: a snap never finishes them halfway, and each ends
   * by itself within 640 ms. A snapped run drops its timers, so a snapped motion plays none.
   */
  const effect = (el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions) => el?.animate(keyframes, options)

  /** The edge scan: a band of scanlines sweeps the front panel's frame once. */
  function scan(panel: Element | undefined) {
    effect(panel?.querySelector('[data-scan]'), [
      { opacity: 0, transform: 'translateY(-24px)' },
      { opacity: 1, offset: 0.2 },
      { opacity: 0, transform: 'translateY(24px)' },
    ], { duration: SCAN_MS })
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

  /** The panels lift out of the cone, far ones first; the front one scans and glitches as it locks. */
  function rise(run: Run, span: TimelineSpan) {
    const order = byDepth(setRef.current, 0)
    const each = Math.max(1, length(span) - (order.length - 1) * STAGGER)
    order.forEach((el, n) =>
      play(run, el, [{ transform: seed(), opacity: 0, offset: 0 }], { duration: each, delay: span.start + n * STAGGER, easing: EASE.rise, fill: 'backwards' }),
    )
    const front = order.at(-1)
    later(run, span.end - 220, () => scan(front))
    later(run, span.end, () => arrive(front))
  }

  /** A set's panels sink back into the cone, nearest first. */
  function sink(run: Run, set: HTMLElement | null, at: number, span: TimelineSpan) {
    const order = byDepth(set, at).reverse()
    const each = Math.max(1, length(span) - (order.length - 1) * STAGGER)
    order.forEach((el, n) =>
      play(run, el, [{ transform: seed(), opacity: 0, offset: 1 }], { duration: each, delay: span.start + n * STAGGER, easing: EASE.in, fill: 'forwards' }),
    )
  }

  const fade = (run: Run, el: Element | null, from: number, to: number, span: TimelineSpan, easing: string, fill: FillMode) =>
    play(run, el, [{ opacity: from }, { opacity: to }], { duration: length(span), delay: span.start, easing, fill })

  /** Open and switch end with the link stable; only a natural end decodes the readout. */
  const settled = (snapped: boolean) => {
    if (!snapped) decodeRef.current = true
    setLink(true)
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
    fade(run, veilRef.current, 0, 1, veil, EASE.inOut, 'backwards')
    play(run, coneRef.current, [
      { transform: 'translateX(-50%) scaleY(0)', opacity: 0 },
      { opacity: 0.4, offset: 0.6 },
      { transform: 'translateX(-50%) scaleY(1)', opacity: 0.16 },
    ], { duration: length(cone), delay: cone.start, easing: EASE.out, fill: 'backwards' })
    rise(run, panels)
    for (const bar of [hudTopRef.current, hudBottomRef.current]) fade(run, bar, 0, 1, bars, EASE.out, 'backwards')
    later(run, panels.end + 40, () => done(run))
  }

  /** The old set sinks while the new one rises from the same cone: the open's flare and lift, without the glide. */
  function playSwitch() {
    const timeline = openTimeline(false)
    const shift = spanOf(timeline, 'flare').start
    const moved = (span: TimelineSpan): TimelineSpan => ({ step: span.step, start: span.start - shift, end: span.end - shift })
    const run = begin('switch', settled)
    sink(run, leavingRef.current, leaving?.front ?? 0, spanOf(closeTimeline(false), 'panels'))
    flare(run, moved(spanOf(timeline, 'flare')))
    const panels = moved(spanOf(timeline, 'panels'))
    rise(run, panels)
    later(run, panels.end + 40, () => done(run))
  }

  function playMove() {
    const run = begin('move', () => {})
    const panel = setRef.current?.children[front]
    scan(panel)
    later(run, ARRIVE_AT, () => arrive(panel))
    later(run, SCAN_MS, () => done(run))
  }

  // Plays the motion the last open, switch or move asked for, once its panels are on the page.
  useLayoutEffect(() => {
    const kind = motionRef.current
    motionRef.current = null
    if (!kind || !open || still()) return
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
      snap()
      dialog.close()
      finishClose()
      return
    }
    const timeline = closeTimeline(false)
    const [bars, panels, cone, veil, flareSpan, glide] = (['bars', 'panels', 'cone', 'veil', 'flare', 'glide'] as const).map((step) => spanOf(timeline, step))
    const run = begin('close', () => {
      dialog.close()
      run.anims.forEach((anim) => anim.cancel())
      finishClose()
    })
    setLink(false)
    setDrawer(false)
    tilt(0, 0)
    for (const bar of [hudTopRef.current, hudBottomRef.current]) fade(run, bar, 1, 0, bars, EASE.in, 'forwards')
    sink(run, setRef.current, front, panels)
    play(run, coneRef.current, [
      { transform: 'translateX(-50%) scaleY(1)', opacity: 0.16 },
      { transform: 'translateX(-50%) scaleY(0)', opacity: 0 },
    ], { duration: length(cone), delay: cone.start, easing: EASE.in, fill: 'forwards' })
    fade(run, veilRef.current, 1, 0, veil, EASE.inOut, 'forwards')
    flare(run, flareSpan)
    play(run, emitRef.current, [{ transform: rest() }, { transform: fromPage() }], { duration: length(glide), delay: glide.start, easing: EASE.inOut, fill: 'forwards' })
    // The packet's run back up the trace is the rack's, once the viewer has closed.
    void Promise.all(run.anims.map((anim) => anim.finished)).then(() => done(run), () => {})
  }

  // Every close lands here once, including one the browser makes without a cancel event (a second Esc).
  function finishClose() {
    if (!shownRef.current) return
    shownRef.current = false
    snap()
    setDrawer(false)
    setAnnounce('')
    setLeaving(null)
    setLink(false)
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
    motionRef.current = 'move'
    // Focus inside the old front panel would be left in an inert one: hand it to the title.
    if (sceneRef.current?.contains(document.activeElement)) titleRef.current?.focus()
    setView({ slug, front: next })
    setAnnounce(panelLabel(next))
  }

  function switchTo(index: number) {
    if (runRef.current?.kind === 'close') return
    setDrawer(false)
    const target = projects[(index + projects.length) % projects.length]
    titleRef.current?.focus()
    if (target.slug === slug) return
    snap()
    if (!still()) setLeaving({ slug, front })
    setLink(false)
    motionRef.current = 'switch'
    const first = caseStudyPages(target)
    setAnnounce(`${target.title}. Panel 1 of ${first.length}: ${first[0].label}`)
    onSwitch(target.slug)
  }

  // ---------- The Projects drawer: a short scan-down reveal; the close plays it back up ----------

  function stopDrawerFx() {
    drawerFxRef.current.anims.forEach((anim) => anim.cancel())
    drawerFxRef.current = { anims: [], closing: false }
  }

  function openDrawer() {
    stopDrawerFx()
    drawerOpeningRef.current = true
    setDrawer(true)
  }

  /** A second close while one plays (Esc again) shuts it at once. */
  function closeDrawer() {
    const el = drawerRef.current
    if (drawerFxRef.current.closing || !el || still()) {
      setDrawer(false)
      return
    }
    stopDrawerFx()
    const anim = el.animate([{ clipPath: 'inset(0 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 100% 0)', opacity: 0.4 }], { duration: 220, easing: EASE.in, fill: 'forwards' })
    drawerFxRef.current = { anims: [anim], closing: true }
    anim.finished.then(() => {
      if (drawerFxRef.current.anims[0] === anim) setDrawer(false)
    }, () => {})
  }

  // Focus goes to the current gig as the drawer opens; the reveal plays before the first paint.
  useLayoutEffect(() => {
    const el = drawerRef.current
    if (!drawer) {
      stopDrawerFx()
      return
    }
    if (!drawerOpeningRef.current || !el) return
    drawerOpeningRef.current = false
    el.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus()
    if (still()) return
    const items = [...el.children]
    drawerFxRef.current.anims = [
      el.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 280, easing: EASE.out }),
      ...items.map((item, i) =>
        item.animate([{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0.45, offset: 0.6 }, { opacity: 1 }], { duration: 180, delay: Math.round((i / items.length) * 100), fill: 'backwards' }),
      ),
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawer])

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (drawer || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      go(front + (event.key === 'ArrowRight' ? 1 : -1))
    }
  }

  // The backdrop is the stage's empty space.
  function onStageClick(event: MouseEvent<HTMLDivElement>) {
    if (swipedRef.current) {
      swipedRef.current = false
      return
    }
    if (event.target === stageRef.current || event.target === sceneRef.current) close()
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

  const perspective = phone ? 900 : 1400

  return (
    <dialog
      ref={dialogRef}
      className={styles.viewer}
      aria-labelledby="holo-viewer-title"
      data-holo-viewer
      onKeyDown={onKeyDown}
      onPointerMove={onPointerMove}
      onClose={onDialogClose}
      onCancel={(event) => {
        event.preventDefault()
        if (drawer) {
          projectsRef.current?.focus()
          closeDrawer()
        } else close()
      }}
    >
      {/* Our own backdrop, so the blur and dim fade on the same timeline as the rest. */}
      <div ref={veilRef} className={styles.veil} aria-hidden="true" data-veil />
      <div ref={hudTopRef} className={styles.hudTop}>
        <h2 ref={titleRef} id="holo-viewer-title" className={styles.title} tabIndex={-1}>
          <small>{gig(at)}</small> {project.title}
        </h2>
        <button type="button" className={styles.hb} aria-label="Previous project" title="Previous project" onClick={() => switchTo(at - 1)}>
          ◂
        </button>
        <button
          ref={projectsRef}
          type="button"
          className={styles.hb}
          aria-label="Projects"
          title="Projects"
          aria-expanded={drawer}
          aria-controls="holo-viewer-projects"
          onClick={() => (drawer && !drawerFxRef.current.closing ? closeDrawer() : openDrawer())}
        >
          ☰
        </button>
        <button type="button" className={styles.hb} aria-label="Next project" title="Next project" onClick={() => switchTo(at + 1)}>
          ▸
        </button>
        <button type="button" className={styles.hb} aria-label="Close" onClick={close}>
          ✕
        </button>
        <div ref={drawerRef} id="holo-viewer-projects" className={styles.drawer} role="group" aria-label="All projects" hidden={!drawer}>
          {projects.map((p, i) => (
            <button key={p.slug} type="button" className={styles.pj} aria-current={i === at} onClick={() => switchTo(i)}>
              <small>{gig(i)}</small> <b>{p.title}</b>
            </button>
          ))}
        </div>
      </div>

      <div
        ref={stageRef}
        className={styles.stage}
        role="region"
        aria-roledescription="carousel"
        aria-label="Case study panels"
        style={{ perspective: `${perspective}px` }}
        onClick={onStageClick}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div ref={coneRef} className={styles.cone} aria-hidden="true" data-cone />
        <div ref={sceneRef} className={styles.scene} data-holo-scene>
          <div ref={emitRef} className={styles.emit} aria-hidden="true" data-viewer-emitter>
            <i className={`${styles.emitRing} ${styles.emitFar}`} />
            <i className={`${styles.emitRing} ${styles.emitNear}`} />
            <i className={styles.emitCore} data-viewer-core />
          </div>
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
      </div>

      <div ref={hudBottomRef} className={styles.hudBottom}>
        <span className={styles.readout} aria-hidden="true">
          Panel <b>{String(front + 1).padStart(2, '0')}/{String(pages.length).padStart(2, '0')}</b> · {pages[front].label}
        </span>
        <div className={styles.nav}>
          <button type="button" className={styles.hb} aria-label="Previous panel" onClick={() => go(front - 1)}>
            ◂
          </button>
          <div className={styles.index} role="group" aria-label="Panels">
            {pages.map((page, k) => (
              <button
                key={page.id}
                type="button"
                className={styles.ix}
                aria-label={`${pageNumber(page.id)} ${page.label}`}
                aria-current={k === front ? 'step' : undefined}
                onClick={() => go(k)}
              >
                {pageNumber(page.id)}
              </button>
            ))}
          </div>
          <button type="button" className={styles.hb} aria-label="Next panel" onClick={() => go(front + 1)}>
            ▸
          </button>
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
