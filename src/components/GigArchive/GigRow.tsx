import { useRef, type RefObject } from 'react'
import { cyberStatus } from '../../content/cyberpunk'
import type { Project, ProjectStatus } from '../../content/types'
import { Badge, type BadgeTone } from '../Badge/Badge'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { Icon } from '../Icon/Icon'
import { CaseStudyDialog, type CaseStudyHandle, type Neighbour } from '../ProjectCard/CaseStudyDialog'
import styles from './GigArchive.module.css'

const statusBadge: Record<ProjectStatus, { label: string; tone: BadgeTone }> = {
  completed: { label: 'Completed', tone: 'done' },
  'in-progress': { label: 'In progress', tone: 'progress' },
  planned: { label: 'Planned', tone: 'pending' },
}

/** Technologies shown on the row; the case study lists them all. */
const VISIBLE_TAGS = 4

/** True when the element is rendered and at least partly on screen. */
function onScreen(element: Element | null | undefined) {
  if (!element?.checkVisibility()) return false
  const box = element.getBoundingClientRect()
  return box.bottom > 0 && box.top < window.innerHeight && box.width > 0
}

interface GigRowProps {
  project: Project
  index: number
  total: number
  previous?: Neighbour
  next?: Neighbour
  /** True while the projection viewport shows this gig. */
  reading: boolean
  /** The projection viewport, when rendered: the morph source when this row's own image is off screen. */
  viewportRef: RefObject<HTMLDivElement | null>
}

/**
 * One gig in the archive: its number, image, name, summary, status, and main
 * technologies, a plain button that opens the case study, and the live and
 * code links. The button's hit area stretches over the whole row.
 */
export function GigRow({ project, index, total, previous, next, reading, viewportRef }: GigRowProps) {
  const rowRef = useRef<HTMLLIElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const caseStudyRef = useRef<CaseStudyHandle>(null)

  const status = statusBadge[project.status]
  const statusText = (
    <>
      {/* No-break spaces: the badge is a flex box, which would drop a plain leading space. */}
      <span data-cyber-status>{cyberStatus[project.status]}</span>
      {' · '}
      {status.label}
    </>
  )
  const visibleTags = project.stack.slice(0, VISIBLE_TAGS)
  const hiddenCount = project.stack.length - visibleTags.length
  const screenshot = project.screenshots[0]
  const forProject = <span className="visually-hidden"> for {project.title}</span>
  const number = String(index + 1).padStart(2, '0')

  // Lazy, like the Pixel cards: below the fold, rows download their image only when near.
  const cover = screenshot ? (
    <img src={screenshot.src} alt={screenshot.alt} width={screenshot.width} height={screenshot.height} loading="lazy" decoding="async" />
  ) : (
    <div className={styles.placeholder} aria-hidden="true">
      <span>{project.title}</span>
    </div>
  )

  // The morph starts from this row's image when it is on screen; otherwise from the
  // viewport, but only while the viewport shows this gig (plan Review Focus 3).
  function open() {
    const viewport = viewportRef.current
    const source = onScreen(frameRef.current)
      ? frameRef.current
      : viewport?.dataset.projection === project.slug
        ? viewport.querySelector('img')
        : null
    caseStudyRef.current?.open(source)
  }

  return (
    <li
      ref={rowRef}
      id={`project-${project.slug}`}
      className={styles.row}
      data-gig={project.slug}
      data-reading={reading || undefined}
      data-reveal
    >
      <p className={styles.code} aria-hidden="true">
        GIG {number}
        {reading && <span className={styles.live}>On projection</span>}
      </p>

      <div ref={frameRef} className={styles.frame}>
        {cover}
      </div>

      <div className={styles.body}>
        <p className={styles.team}>{project.teamLabel}</p>
        <h3 className={styles.title}>{project.title}</h3>
        <p className={styles.summary}>{project.summary}</p>
        <p className={styles.status}>
          <Badge tone={status.tone}>{statusText}</Badge>
        </p>
        <ul role="list" className={styles.tags} aria-label={`${project.title} main technologies`}>
          {visibleTags.map((tech) => (
            <li key={tech.name}>{tech.name}</li>
          ))}
          {hiddenCount > 0 && <li>+{hiddenCount} more</li>}
        </ul>

        <div className={styles.actions}>
          <button ref={triggerRef} type="button" className={styles.open} aria-haspopup="dialog" onClick={open}>
            Open case study{forProject}
            <Icon name="arrow" className={styles.arrow} />
          </button>
          {project.links.live && (
            <ButtonLink href={project.links.live} variant="secondary" size="sm" external>
              Live{forProject}
            </ButtonLink>
          )}
          {project.links.repository && (
            <ButtonLink href={project.links.repository} variant="secondary" size="sm" leadingIcon="github" external>
              Code{forProject}
            </ButtonLink>
          )}
        </div>
      </div>

      <CaseStudyDialog
        ref={caseStudyRef}
        project={project}
        index={index}
        total={total}
        previous={previous}
        next={next}
        cardRef={rowRef}
        cardCoverRef={frameRef}
        triggerRef={triggerRef}
        statusBadge={<Badge tone={status.tone}>{statusText}</Badge>}
        cover={cover}
      />
    </li>
  )
}
