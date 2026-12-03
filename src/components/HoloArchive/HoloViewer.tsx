import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { caseStudyPages, pageNumber } from '../../content/caseStudy'
import { projects } from '../../content/projects'
import { panelPose, poseTransform } from '../../lib/panelLayout'
import { HoloPanel } from './HoloPanel'
import styles from './HoloViewer.module.css'

/** Below this the panels become a shallow card stack. */
const PHONE = '(max-width: 760px)'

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

  const at = Math.max(0, projects.findIndex((p) => p.slug === slug))
  const project = projects[at]
  const pages = caseStudyPages(project)
  const panelLabel = (k: number) => `Panel ${k + 1} of ${pages.length}: ${pages[k].label}`

  // The front page belongs to one project: a switch starts again at page 1.
  const [view, setView] = useState({ slug, front: 0 })
  const front = view.slug === slug ? Math.min(view.front, pages.length - 1) : 0
  const [drawer, setDrawer] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)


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

  function close() {
    dialogRef.current?.close()
  }

  // Every close lands here, including one the browser makes without a cancel event (a second Esc).
  function onDialogClose() {
    setDrawer(false)
    setAnnounce('')
    if (open) onClose()
  }

  function go(k: number) {
    const next = (k + pages.length) % pages.length
    if (next === front) return
    // Focus inside the old front panel would be left in an inert one: hand it to the title.
    if (sceneRef.current?.contains(document.activeElement)) titleRef.current?.focus()
    setView({ slug, front: next })
    setAnnounce(panelLabel(next))
  }

  function switchTo(index: number) {
    setDrawer(false)
    const target = projects[(index + projects.length) % projects.length]
    titleRef.current?.focus()
    if (target.slug === slug) return
    const first = caseStudyPages(target)
    setAnnounce(`${target.title}. Panel 1 of ${first.length}: ${first[0].label}`)
    onSwitch(target.slug)
  }

  function toggleDrawer(show: boolean) {
    setDrawer(show)
    if (show) requestAnimationFrame(() => drawerRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus())
  }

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
      onClose={onDialogClose}
      onCancel={(event) => {
        event.preventDefault()
        if (drawer) {
          setDrawer(false)
          projectsRef.current?.focus()
        } else close()
      }}
    >
      <div className={styles.hudTop}>
        <h2 ref={titleRef} id="holo-viewer-title" className={styles.title} tabIndex={-1}>
          <small>{gig(at)}</small> {project.title}
        </h2>
        <button type="button" className={styles.hb} aria-label="Previous project" onClick={() => switchTo(at - 1)}>
          ◂ <span className={styles.lbl}>Project</span>
        </button>
        <button
          ref={projectsRef}
          type="button"
          className={styles.hb}
          aria-expanded={drawer}
          aria-controls="holo-viewer-projects"
          onClick={() => toggleDrawer(!drawer)}
        >
          ☰ <span className={styles.lbl}>Projects</span>
        </button>
        <button type="button" className={styles.hb} aria-label="Next project" onClick={() => switchTo(at + 1)}>
          <span className={styles.lbl}>Project</span> ▸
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
        <div ref={sceneRef} className={styles.scene}>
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

      <div className={styles.hudBottom}>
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
      </div>
      <p className="visually-hidden" aria-live="polite" data-holo-announce>
        {announce}
      </p>
    </dialog>
  )
}
