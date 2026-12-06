import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { caseStudyPages, pageNumber, type PageId } from '../../content/caseStudy'
import { projects } from '../../content/projects'
import { decodeFrame } from '../../lib/decode'
import { closeTimeline, EASE, openTimeline, spanOf, type TimelineSpan } from '../../lib/holoTimeline'
import { panelPose, poseTransform } from '../../lib/panelLayout'
import { particleBudget } from '../../lib/particles'
import { fits } from '../../lib/sectionStack'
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
      { transform: 'translateX(-50%) scaleY(1)', opacity: 0.5 },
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
    tilt(0, 0)
    for (const bar of [hudTopRef.current, hudBottomRef.current]) fade(run, bar, 1, 0, bars, EASE.in, 'forwards')
    sink(run, setRef.current, front, panels)
    play(run, coneRef.current, [
      { transform: 'translateX(-50%) scaleY(1)', opacity: 0.5 },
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
    setAnnounce('')
    setLeaving(null)
    setLink(false)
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
            <svg className={styles.emitSvg} viewBox="0 0 340 84" focusable="false">
              <ellipse className={styles.emitRingCyan} cx="170" cy="42" rx="146" ry="34" fill="none" stroke="rgba(0,240,255,0.62)" strokeWidth="1.5" strokeDasharray="22 10 5 10" />
              <ellipse className={styles.emitRingYellow} cx="170" cy="42" rx="102" ry="24" fill="none" stroke="rgba(245,233,0,0.7)" strokeWidth="1.5" strokeDasharray="36 14" />
              <ellipse cx="170" cy="42" rx="56" ry="14" fill="rgba(0,240,255,0.34)" stroke="#00f0ff" strokeWidth="1.5" />
              <ellipse cx="170" cy="42" rx="20" ry="5.5" fill="#ffffff" />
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
