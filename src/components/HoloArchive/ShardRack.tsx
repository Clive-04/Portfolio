import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { cyberStatus } from '../../content/cyberpunk'
import { projects } from '../../content/projects'
import { routeConduits } from '../../lib/conduits'
import { closeTimeline, EASE, openTimeline, spanOf } from '../../lib/holoTimeline'
import { useEntrance } from '../../lib/useEntrance'
import { CYBER_PHONE, useMedia } from '../../lib/useMedia'
import { PageEmitter, type PageEmitterHandle } from './PageEmitter'
import styles from './HoloArchive.module.css'

const STILL = '(prefers-reduced-motion: reduce), (forced-colors: active)'

const plainStatus = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned' } as const

interface ShardRackProps {
  /** A shard was picked (Enter, Space or click). `from` is its button, where focus returns on close. */
  onOpen: (slug: string, from: HTMLElement) => void
  /** The project open in the viewer: its trace stays lit until the viewer closes (V6g). */
  openSlug?: string
}

/**
 * The Gig archive's closed state (shard reader spec V6a, V6f): one holo shard per
 * project, wired by circuit traces to the page emitter. Hover or focus lights a
 * shard's trace and flickers a ghost preview; Enter or click sends a packet down
 * the trace and opens the shard. Shards, numbers and traces all come from the
 * project list, so nothing is sized for a particular count.
 */
export function ShardRack({ onOpen, openSlug }: ShardRackProps) {
  // A phone has no hover to drive the preview: each shard carries its own picture instead, and there is no emitter or trace.
  const phone = useMedia(CYBER_PHONE)
  const bayRef = useRef<HTMLDivElement>(null)
  const phase = useEntrance(bayRef)
  const emitterRef = useRef<PageEmitterHandle>(null)
  const tracesRef = useRef<SVGSVGElement>(null)
  const shardRefs = useRef<(HTMLButtonElement | null)[]>([])
  const portRefs = useRef<(HTMLElement | null)[]>([])
  const [paths, setPaths] = useState<string[]>([])
  const rackRef = useRef<HTMLOListElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [hovered, setHovered] = useState(-1)
  const [focused, setFocused] = useState(-1)
  const primed = hovered >= 0 ? hovered : focused
  const openIndex = projects.findIndex((project) => project.slug === openSlug)
  const lit = openIndex >= 0 ? openIndex : primed

  const draw = useCallback(() => {
    const bay = bayRef.current
    const emitter = emitterRef.current
    if (!bay || !emitter) return
    const bounds = bay.getBoundingClientRect()
    const core = emitter.getRect()
    const dockEl = bay.querySelector<HTMLElement>('[data-emitter]')
    const gutterRight = dockEl ? dockEl.getBoundingClientRect().left - bounds.left - 8 : undefined
    const ports = portRefs.current.slice(0, projects.length).map((port) => {
      const r = port?.getBoundingClientRect() ?? new DOMRect()
      return { x: r.left + r.width / 2 - bounds.left, y: r.top + r.height / 2 - bounds.top }
    })
    const next = routeConduits(
      ports,
      { x: core.left + core.width / 2 - bounds.left, y: core.top + core.height / 2 - bounds.top },
      gutterRight,
    )
    const width = Math.round(bounds.width)
    const height = Math.round(bounds.height)
    setBox((old) => (old.width === width && old.height === height ? old : { width, height }))
    setPaths((old) => (old.join('|') === next.join('|') ? old : next))
  }, [])

  useLayoutEffect(() => {
    const bay = bayRef.current
    if (!bay) return
    // Observing fires once straight away, which is the first draw.
    const observer = new ResizeObserver(draw)
    observer.observe(bay)
    // A font swap or a padding change moves the ports without resizing the bay.
    if (rackRef.current) observer.observe(rackRef.current)
    shardRefs.current.forEach((shard) => shard && observer.observe(shard))
    const fonts = document.fonts
    fonts?.addEventListener('loadingdone', draw)
    void fonts?.ready.then(draw)
    return () => {
      observer.disconnect()
      fonts?.removeEventListener('loadingdone', draw)
    }
  }, [draw])

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = projects.length - 1
    const target =
      event.key === 'ArrowDown' ? (index === last ? 0 : index + 1)
      : event.key === 'ArrowUp' ? (index === 0 ? last : index - 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : -1
    if (target < 0) return
    event.preventDefault()
    shardRefs.current[target]?.focus()
  }

  function pick(index: number) {
    const button = shardRefs.current[index]
    if (!button) return
    const still = window.matchMedia(STILL).matches
    if (!still) {
      packet(index, false)
      drawTrace(index)
    }
    emitterRef.current?.flare(still)
    onOpen(projects[index].slug, button)
  }

  /** The trace to the emitter draws itself once as the viewer opens, ending where the glide ends. */
  function drawTrace(index: number) {
    const path = tracesRef.current?.querySelector<SVGPathElement>(`[data-trace="${index}"]`)
    const dash = '1 1'
    path?.animate(
      [{ strokeDasharray: dash, strokeDashoffset: 1 }, { strokeDasharray: dash, strokeDashoffset: 0 }],
      { duration: spanOf(openTimeline(false), 'glide').end, easing: EASE.out },
    )
  }

  /** A packet runs down a shard's trace to the emitter, or back up it as the viewer closes (V6g). */
  function packet(index: number, back: boolean) {
    const path = tracesRef.current?.querySelector<SVGPathElement>(`[data-packet="${index}"]`)
    const span = spanOf(back ? closeTimeline(false) : openTimeline(false), 'packet')
    const ends = [
      { strokeDashoffset: 0.14, opacity: 1 },
      { strokeDashoffset: -1, opacity: 1 },
    ]
    path?.animate(back ? ends.reverse() : ends, { duration: span.end - span.start, easing: back ? EASE.out : EASE.in })
  }

  // When the viewer closes, the packet runs back up the trace to its shard.
  const shownRef = useRef(-1)
  useEffect(() => {
    const was = shownRef.current
    shownRef.current = openIndex
    if (was >= 0 && openIndex < 0 && !window.matchMedia(STILL).matches) packet(was, true)
  }, [openIndex])

  return (
    <div ref={bayRef} className={styles.bay} data-rack data-phase={phase}>
      <ol ref={rackRef} className={styles.rack} role="list" aria-label="Gig shards (Projects)">
        {projects.map((project, index) => {
          const number = String(index + 1).padStart(2, '0')
          return (
            <li key={project.slug} style={{ '--i': index } as CSSProperties}>
              <button
                ref={(node) => {
                  shardRefs.current[index] = node
                }}
                type="button"
                className={styles.shard}
                data-cp-chamfer="frame"
                data-shard={project.slug}
                data-lit={lit === index ? '' : undefined}
                aria-haspopup="dialog"
                onClick={() => pick(index)}
                onKeyDown={(event) => move(event, index)}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHovered(index)
                }}
                onPointerLeave={() => setHovered(-1)}
                onFocus={() => setFocused(index)}
                onBlur={() => setFocused(-1)}
              >
                <span className={styles.pins} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className={styles.ticks} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className={styles.shardTop}>
                  <span className={styles.id}>GIG {number}</span>
                  <span className={styles.tag} data-status={project.status}>
                    <span data-cyber-status>{cyberStatus[project.status]}</span>
                    <span className="visually-hidden">{' · '}{plainStatus[project.status]}</span>
                  </span>
                </span>
                <span className={styles.title}>{project.title}</span>
                <span className={styles.sub}>{project.teamLabel}</span>
                <span
                  ref={(node) => {
                    portRefs.current[index] = node
                  }}
                  className={styles.port}
                  aria-hidden="true"
                />
                {phone && project.screenshots[0] && (
                  <img
                    className={styles.thumb}
                    src={project.screenshots[0].src}
                    alt=""
                    width={project.screenshots[0].width}
                    height={project.screenshots[0].height}
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </button>
            </li>
          )
        })}
      </ol>
      {!phone && (
        <PageEmitter
          ref={emitterRef}
          primed={{ project: projects[lit >= 0 ? lit : 0], index: lit >= 0 ? lit : 0 }}
          active={lit >= 0}
          onInspect={() => pick(lit >= 0 ? lit : 0)}
        />
      )}
      <svg
        ref={tracesRef}
        className={styles.traces}
        viewBox={`0 0 ${box.width} ${box.height}`}
        aria-hidden="true"
        focusable="false"
        data-traces
      >
        {paths.map((d, index) => (
          <g key={projects[index].slug}>
            <path className={styles.trace} data-trace={index} data-lit={lit === index ? '' : undefined} d={d} pathLength={1} />
            <path className={styles.packet} data-packet={index} d={d} pathLength={1} />
          </g>
        ))}
      </svg>
    </div>
  )
}
