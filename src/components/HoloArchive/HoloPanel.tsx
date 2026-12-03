import type { CSSProperties, PointerEvent } from 'react'
import { pageNumber, type CaseStudyPage } from '../../content/caseStudy'
import { cyberStatus } from '../../content/cyberpunk'
import type { Project } from '../../content/types'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import styles from './HoloViewer.module.css'

const plainStatus = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned' } as const

interface HoloPanelProps {
  project: Project
  page: CaseStudyPage
  /** "Panel 4 of 8: What I built": its place among the panels shown. */
  label: string
  front: boolean
  style: CSSProperties
  /** A side panel was clicked: bring it to the front. */
  onPick: () => void
}

/** The page's real content (shard reader spec V6c). Only the front panel is reachable. */
function Body({ project, page }: { project: Project; page: CaseStudyPage }) {
  switch (page.id) {
    case 'img': {
      const shot = project.screenshots[0]
      return (
        <div className={styles.shot}>
          <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} decoding="async" />
        </div>
      )
    }
    case 'overview':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <p className={styles.lead}>{project.summary}</p>
          <p className={styles.meta}>
            <span className={styles.status} data-status={project.status}>
              {cyberStatus[project.status]} · {plainStatus[project.status]}
            </span>
            <span>{project.teamLabel}</span>
          </p>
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
    case 'problem':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <p className={styles.lead}>{project.problem}</p>
        </div>
      )
    case 'built':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <p>{project.role}</p>
          <p className={styles.muted}>{project.collaboration}</p>
        </div>
      )
    case 'stack':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <ul role="list" className={styles.chips}>
            {project.stack.map((tech) => (
              <li key={tech.name}>{tech.name}</li>
            ))}
          </ul>
        </div>
      )
    default: {
      const items = page.id === 'features' ? project.features : page.id === 'proof' ? project.validation : project.limitations
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )
    }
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
        <Body project={project} page={page} />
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
