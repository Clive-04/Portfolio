import { useRef, type CSSProperties } from 'react'
import type { Project, Skill } from '../../content/types'
import styles from './Loadout.module.css'

interface ProjectBusProps {
  skill: Skill
  projects: Project[]
  /** Maximum proof cards shown before "+N more projects". */
  limit: number
  showAll: boolean
  onToggleShowAll: () => void
}

/**
 * Project proof list for the selected skill: shows real context (project title,
 * role/team label, and 1-line summary from projects.ts) so visitors immediately
 * see what Clive actually built with that skill. Caps at `limit` before "+N more".
 */
export function ProjectBus({ skill, projects, limit, showAll, onToggleShowAll }: ProjectBusProps) {
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const shown = showAll ? projects : projects.slice(0, limit)
  const remaining = projects.length - shown.length
  const canCollapse = showAll && projects.length > limit

  return (
    <div className={styles.proofArea} data-loadout-bus>
      <p className={styles.proofHeading}>
        Where I used <strong>{skill.name}</strong>
      </p>

      {shown.length > 0 ? (
        <ul className={styles.proofList} data-loadout-pins>
          {shown.map((project, index) => {
            const assisted = skill.assisted?.includes(project.slug) ?? false
            return (
              <li
                key={project.slug}
                className={styles.proofCard}
                data-pin={project.slug}
                style={{ '--i': index } as CSSProperties}
              >
                <div className={styles.proofTop}>
                  <span className={styles.proofTitle}>{project.title}</span>
                  <span className={styles.proofMeta}>
                    {project.teamLabel}
                    {assisted ? (
                      <span className={styles.aiTag} aria-label="AI-assisted on this project">
                        AI-assisted
                      </span>
                    ) : null}
                  </span>
                </div>
                <p className={styles.proofSummary}>{project.summary}</p>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className={styles.empty}>Not linked to a listed project yet.</p>
      )}

      {remaining > 0 ? (
        <button
          ref={moreRef}
          type="button"
          className={styles.more}
          aria-expanded="false"
          data-bus-more
          onClick={() => {
            onToggleShowAll()
            requestAnimationFrame(() => moreRef.current?.focus())
          }}
        >
          +{remaining} more {remaining === 1 ? 'project' : 'projects'}
        </button>
      ) : canCollapse ? (
        <button
          ref={moreRef}
          type="button"
          className={styles.more}
          aria-expanded="true"
          data-bus-more
          onClick={() => {
            onToggleShowAll()
            requestAnimationFrame(() => moreRef.current?.focus())
          }}
        >
          Show fewer
        </button>
      ) : null}
    </div>
  )
}
