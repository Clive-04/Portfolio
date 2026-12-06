import { useCallback, useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { pageNumber, type CaseStudyPage } from '../../content/caseStudy'
import { cyberStatus } from '../../content/cyberpunk'
import type { FlowStep, Project } from '../../content/types'
import { decodeFrame } from '../../lib/decode'
import { GAP_MS, LIT_MS, pipelineSchedule, SEGMENT_MS } from '../../lib/pipeline'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import styles from './HoloViewer.module.css'

const plainStatus = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned' } as const

interface HoloPanelProps {
  project: Project
  page: CaseStudyPage
  /** "Panel 4 of 5: What I did": its place among the panels shown. */
  label: string
  front: boolean
  style: CSSProperties
  /** A side panel was clicked: bring it to the front. */
  onPick: () => void
}

/** Never an empty list: no items, no markup. */
function List({ items }: { items: string[] }) {
  return items.length > 0 ? (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  ) : null
}

function Group({ title, items }: { title: string; items: string[] }) {
  return items.length > 0 ? (
    <div className={styles.group}>
      <h4>{title}</h4>
      <List items={items} />
    </div>
  ) : null
}

/** Reduced motion or forced colors: the final state, everything lit, no packet. */
const REDUCED = '(prefers-reduced-motion: reduce), (forced-colors: active)'
/** The pipeline waits for the panel to land (the viewer's open puts it down by about 1.3 s). */
const START_MS = 700

/**
 * The pipeline. At rest every node is lit. A run dims them, then a packet crosses each segment
 * (transform only) and each node lights as it arrives while its label decodes. It plays once when
 * the panel comes to the front; pointing at or focusing a node replays it. It never loops.
 */
function Pipeline({ steps, front }: { steps: FlowStep[]; front: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const stopRef = useRef<(() => void) | null>(null)

  const play = useCallback(() => {
    const list = listRef.current
    if (!list || stopRef.current || window.matchMedia(REDUCED).matches) return
    const beats = pipelineSchedule(steps.length)
    const total = (beats.at(-1)?.at ?? 0) + LIT_MS
    const nodes = [...list.children].filter((el): el is HTMLElement => el.tagName === 'LI')
    const anims: Animation[] = []
    const opts = (delay: number, duration: number): KeyframeAnimationOptions => ({ delay, duration, fill: 'backwards', easing: 'linear' })
    const dot = (li: HTMLElement) => li.querySelector<HTMLElement>('[data-dot]')!
    nodes.forEach((li, i) => {
      anims.push(dot(li).animate([{ opacity: 0.25, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.5 }, { opacity: 1, transform: 'scale(1)' }], opts(beats[i].at, LIT_MS)))
      const fill = li.querySelector('[data-seg] i')
      if (fill) anims.push(fill.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], opts(beats[i].at + LIT_MS + GAP_MS, SEGMENT_MS)))
    })
    const packet = wrapRef.current?.querySelector('[data-packet]')
    if (packet && nodes.length > 1) {
      const y = nodes.map((li) => li.offsetTop + dot(li).offsetTop + dot(li).offsetHeight / 2)
      const frames = beats.flatMap(({ at }, i): Keyframe[] => {
        const here = { transform: `translateY(${y[i]}px)`, opacity: 1 }
        return i < beats.length - 1 ? [{ ...here, offset: at / total }, { ...here, offset: (at + LIT_MS + GAP_MS) / total }] : [{ ...here, offset: at / total }, { ...here, offset: 1 }]
      })
      anims.push(packet.animate(frames, { duration: total, easing: 'linear' }))
    }
    const labels = nodes.map((li) => ({ real: li.querySelector<HTMLElement>('[data-label]')!, scr: li.querySelector<HTMLElement>('[data-scr]')! }))
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = now - start
      labels.forEach(({ real, scr }, i) => {
        const p = (t - beats[i].at) / LIT_MS
        const decoding = p >= 0 && p < 1
        real.style.visibility = decoding ? 'hidden' : ''
        scr.textContent = decoding ? decodeFrame(real.textContent ?? '', p) : ''
      })
      if (t < total) frame = requestAnimationFrame(tick)
      else stopRef.current?.()
    })
    stopRef.current = () => {
      cancelAnimationFrame(frame)
      anims.forEach((anim) => anim.cancel())
      labels.forEach(({ real, scr }) => {
        real.style.visibility = ''
        scr.textContent = ''
      })
      stopRef.current = null
    }
  }, [steps])

  useEffect(() => {
    if (!front) return
    const id = window.setTimeout(play, START_MS)
    return () => {
      window.clearTimeout(id)
      stopRef.current?.()
    }
  }, [front, play])

  // The nodes are not controls, so they take no tab stops. Pointing at the pipeline or focusing the
  // panel's reading region (keyboard) replays it.
  useEffect(() => {
    const region = wrapRef.current?.closest('[role="region"]')
    region?.addEventListener('focusin', play)
    return () => region?.removeEventListener('focusin', play)
  }, [play])

  return (
    <div ref={wrapRef} className={styles.pipe} onPointerEnter={play}>
      <ol ref={listRef} className={styles.pipeline} role="list" data-pipeline>
        {steps.map((step, i) => (
          <li key={step.label}>
            <i className={styles.dot} aria-hidden="true" data-dot />
            {i < steps.length - 1 && (
              <span className={styles.seg} aria-hidden="true" data-seg>
                <i />
              </span>
            )}
            <b>
              <span data-label>{step.label}</span>
              <span className={styles.scr} aria-hidden="true" data-scr />
            </b>
            <span>{step.detail}</span>
          </li>
        ))}
      </ol>
      <i className={styles.packet} aria-hidden="true" data-packet />
    </div>
  )
}

/** The page's real content (shard reader spec V6c). Only the front panel is reachable. */
function Body({ project, page, front }: { project: Project; page: CaseStudyPage; front: boolean }) {
  switch (page.id) {
    case 'img': {
      const shot = project.screenshots[0]
      return (
        <div className={styles.shot}>
          <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} decoding="async" />
        </div>
      )
    }
    case 'what':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <p className={styles.lead}>{project.summary}</p>
          <p className={styles.meta}>
            <span className={styles.status} data-status={project.status}>
              {cyberStatus[project.status]} · {plainStatus[project.status]}
            </span>
            <span>{project.teamLabel}</span>
          </p>
          <p>{project.problem}</p>
          <List items={project.features} />
          <div className={styles.links}>
            {project.links.live && (
              <ButtonLink href={project.links.live} size="sm" external>
                Visit live site
              </ButtonLink>
            )}
            {project.links.repository && (
              <ButtonLink href={project.links.repository} variant="secondary" size="sm" leadingIcon="github" external>
                View code
              </ButtonLink>
            )}
            {project.links.history && (
              <ButtonLink href={project.links.history} variant="secondary" size="sm" leadingIcon="github" external>
                Original history
              </ButtonLink>
            )}
          </div>
        </div>
      )
    case 'did': {
      const { owned = [], team = [], ai = [] } = project.ownership ?? {}
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          {project.role && <p>{project.role}</p>}
          <Group title="Owned & built" items={owned} />
          <Group title="Team seam" items={team} />
          <Group title="AI-assisted" items={ai} />
          {project.collaboration.trim() !== '' && (
            <div className={styles.group}>
              <h4>Collaboration</h4>
              <p>{project.collaboration}</p>
            </div>
          )}
        </div>
      )
    }
    case 'how':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          {!!project.flow?.length && <Pipeline steps={project.flow} front={front} />}
          {project.stack.length > 0 && (
            <ul role="list" className={styles.chips}>
              {project.stack.map((tech) => (
                <li key={tech.name}>{tech.name}</li>
              ))}
            </ul>
          )}
        </div>
      )
    case 'proof':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <Group title="Validation" items={project.validation} />
          <Group title="Limits" items={project.limitations} />
        </div>
      )
  }
}

/** The hover edge glow follows a mouse pointer around the frame (V6e). */
function glow(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const panel = event.currentTarget
  const r = panel.getBoundingClientRect()
  panel.style.setProperty('--mx', `${(((event.clientX - r.left) / r.width) * panel.offsetWidth).toFixed(0)}px`)
  panel.style.setProperty('--my', `${(((event.clientY - r.top) / r.height) * panel.offsetHeight).toFixed(0)}px`)
}

function unglow(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--mx')
  event.currentTarget.style.removeProperty('--my')
}

/**
 * One floating hologram panel (shard reader spec V6e). A side panel is hidden from assistive
 * technology and its content is inert; clicking it pulls it to the front. The frame band holds the
 * effects (grain, edge glow, edge scan, arrival glitch), so none of them touches the text.
 */
export function HoloPanel({ project, page, label, front, style, onPick }: HoloPanelProps) {
  return (
    <section
      className={styles.panel}
      data-page={page.id}
      data-front={front ? '' : undefined}
      aria-roledescription="slide"
      aria-label={label}
      aria-hidden={front ? undefined : true}
      style={style}
      onClick={front ? undefined : onPick}
      onPointerMove={glow}
      onPointerLeave={unglow}
    >
      <div className={styles.panelInner} inert={!front}>
        <header className={styles.panelHead}>
          <b aria-hidden="true">{pageNumber(page.id)}</b>
          <h3>{page.label}</h3>
        </header>
        <Body project={project} page={page} front={front} />
      </div>
      <span className={styles.frame} aria-hidden="true" data-frame>
        <i className={styles.scan} data-scan />
      </span>
      <span className={styles.ticks} aria-hidden="true" data-ticks>
        <i />
        <i />
        <i />
        <i />
      </span>
    </section>
  )
}
