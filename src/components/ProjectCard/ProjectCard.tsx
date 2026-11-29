import { useRef, type CSSProperties } from 'react'
import { cyberStatus } from '../../content/cyberpunk'
import type { Project, ProjectStatus } from '../../content/types'
import { cpHooks } from '../../lib/cpHooks'
import { useMagnetic } from '../../lib/useMagnetic'
import { usePreferences } from '../../lib/usePreferences'
import { usePulse } from '../../lib/usePulse'
import { Badge, type BadgeTone } from '../Badge/Badge'
import { ButtonLayers } from '../ButtonLink/ButtonLayers'
import buttonStyles from '../ButtonLink/ButtonLink.module.css'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { Icon } from '../Icon/Icon'
import { CaseStudyDialog, type CaseStudyHandle, type Neighbour } from './CaseStudyDialog'
import styles from './ProjectCard.module.css'

const statusBadge: Record<ProjectStatus, { label: string; tone: BadgeTone }> = {
  completed: { label: 'Completed', tone: 'done' },
  'in-progress': { label: 'In progress', tone: 'progress' },
  planned: { label: 'Planned', tone: 'pending' },
}

/** Technologies shown on the card; the case study lists them all. */
const VISIBLE_TAGS = 4

interface ProjectCardProps {
  project: Project
  /** Position in the grid: staggers the reveal and numbers the case study. */
  index?: number
  total?: number
  previous?: Neighbour
  next?: Neighbour
}

export function ProjectCard({ project, index = 0, total = 1, previous, next }: ProjectCardProps) {
  const cardRef = useRef<HTMLLIElement>(null)
  const cardCoverRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const caseStudyRef = useRef<CaseStudyHandle>(null)

  const status = statusBadge[project.status]
  const { design } = usePreferences()
  const isCyberpunk = design === 'classic'
  useMagnetic(triggerRef)
  usePulse(triggerRef)
  // Cyberpunk shows the themed word first, then the plain one: "Contract closed · Completed" (spec D12).
  const statusText = isCyberpunk ? (
    <>
      <span data-cyber-status>{cyberStatus[project.status]}</span> · {status.label}
    </>
  ) : (
    status.label
  )
  const visibleTags = project.stack.slice(0, VISIBLE_TAGS)
  const hiddenCount = project.stack.length - visibleTags.length
  const screenshot = project.screenshots[0]
  const forProject = <span className="visually-hidden"> for {project.title}</span>


  // Lazy: closed dialogs would otherwise download every screenshot on page load.
  // The card cover uses the same file, so by the time a visitor opens the
  // dialog the image is usually already cached.
  const cover = screenshot ? (
    <img
      src={screenshot.src}
      alt={screenshot.alt}
      width={screenshot.width}
      height={screenshot.height}
      loading="lazy"
      decoding="async"
    />
  ) : (
    // No screenshot: a decorative cover built from the project name.
    <div className={styles.placeholder} aria-hidden="true">
      <span>{project.title}</span>
    </div>
  )

  return (
    <li
      ref={cardRef}
      id={`project-${project.slug}`}
      className={styles.card}
      data-companion-anchor="projects"
      data-companion-place="top below beside"
      data-companion-act
      data-reveal
      data-spotlight
      style={{ '--reveal-delay': `${(index % 2) * 100}ms` } as CSSProperties}
    >
      {/* The cover is an extra mouse target; keyboard users use the button below. */}
      <div ref={cardCoverRef} className={styles.cover} onClick={() => caseStudyRef.current?.open()}>
        <span className={styles.coverBadge}>
          <Badge tone={status.tone}>{statusText}</Badge>
        </span>
        {screenshot ? (
          <img
            src={screenshot.src}
            alt=""
            width={screenshot.width}
            height={screenshot.height}
            loading="lazy"
            decoding="async"
          />
        ) : (
          cover
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.team}>{project.teamLabel}</p>
        <h3 className={styles.title}>{project.title}</h3>
        <p className={styles.summary}>{project.summary}</p>

        <ul role="list" className={styles.tags} aria-label={`${project.title} main technologies`}>
          {visibleTags.map((tech) => (
            <li key={tech.name}>
              <Badge>{tech.name}</Badge>
            </li>
          ))}
          {hiddenCount > 0 && (
            <li>
              <Badge>+{hiddenCount} more</Badge>
            </li>
          )}
        </ul>

        <div className={styles.actions}>
          <button
            ref={triggerRef}
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.sm}`}
            data-icon="arrow"
            aria-haspopup="dialog"
            onClick={() => caseStudyRef.current?.open()}
            {...cpHooks(design, 'button')}
          >
            <ButtonLayers>
              <span className={buttonStyles.label}>
                View case study{forProject}
              </span>
              <Icon name="arrow" className={buttonStyles.icon} />
            </ButtonLayers>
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
        cardRef={cardRef}
        cardCoverRef={cardCoverRef}
        triggerRef={triggerRef}
        statusBadge={<Badge tone={status.tone}>{statusText}</Badge>}
        cover={cover}
      />
    </li>
  )
}
