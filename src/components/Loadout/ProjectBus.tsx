import { useId, useRef, type KeyboardEvent } from 'react'
import type { Project } from '../../content/types'
import styles from './Loadout.module.css'

interface ProjectBusProps {
  projects: Project[]
  totalSkills: number
  /** Maximum project pills shown before "+N more projects" when unfiltered. */
  pinLimit: number
  /** Project slugs currently lit by the active category, skill, or project filter. */
  litSlugs: Set<string>
  /** Currently selected project slug, or null when showing all projects. */
  selectedSlug: string | null
  query: string
  showAll: boolean
  onQueryChange: (value: string) => void
  onToggleShowAll: () => void
  onSelectProject: (slug: string) => void
  onClearProject: () => void
}

/**
 * Top Project Filter Bar: lets visitors filter the Cyberware Rig and all six
 * skill bays by project in one click, or see which projects light up for any
 * selected skill. Scales past 8 desktop / 6 phone projects with "+N more" and search.
 */
export function ProjectBus({
  projects,
  totalSkills,
  pinLimit,
  litSlugs,
  selectedSlug,
  query,
  showAll,
  onQueryChange,
  onToggleShowAll,
  onSelectProject,
  onClearProject,
}: ProjectBusProps) {
  const filterId = useId()
  const pinRefs = useRef<(HTMLButtonElement | null)[]>([])
  const moreRef = useRef<HTMLButtonElement | null>(null)

  const trimmed = query.trim().toLowerCase()
  const filtered = trimmed
    ? projects.filter((p) => p.title.toLowerCase().includes(trimmed))
    : projects
  const shown = showAll || trimmed ? filtered : filtered.slice(0, pinLimit)
  const remaining = filtered.length - shown.length
  const canCollapse = showAll && !trimmed && projects.length > pinLimit

  function onPinKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    const count = shown.length
    if (count === 0) return
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % count
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + count) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return
    event.preventDefault()
    pinRefs.current[next]?.focus()
  }

  return (
    <div className={styles.filterBar} data-loadout-bus data-bus-on={litSlugs.size > 0 ? 'true' : undefined}>
      <div className={styles.filterTop}>
        <p className={styles.filterLabel}>
          Filter by project <span className={styles.filterHint}>— click a project to highlight its skills</span>
        </p>
        <div className={styles.searchWrap}>
          <label className="visually-hidden" htmlFor={filterId}>
            Search projects
          </label>
          <input
            id={filterId}
            type="search"
            className={styles.busFilter}
            placeholder="Search projects…"
            autoComplete="off"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
      </div>

      <ul className={styles.pins} aria-label="Projects" data-loadout-pins>
        <li>
          <button
            type="button"
            className={styles.allBtn}
            aria-pressed={selectedSlug === null}
            data-pin-all
            onClick={onClearProject}
          >
            All skills ({totalSkills})
          </button>
        </li>
        {shown.map((project, index) => {
          const pressed = selectedSlug === project.slug
          const lit = litSlugs.has(project.slug)
          return (
            <li key={project.slug}>
              <button
                ref={(el) => {
                  pinRefs.current[index] = el
                }}
                type="button"
                className={styles.pin}
                aria-pressed={pressed}
                data-pin={project.slug}
                data-lit={lit ? 'true' : undefined}
                onClick={() => (pressed ? onClearProject() : onSelectProject(project.slug))}
                onKeyDown={(event) => onPinKeyDown(index, event)}
              >
                {project.title}
              </button>
            </li>
          )
        })}
        {remaining > 0 ? (
          <li>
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
          </li>
        ) : canCollapse ? (
          <li>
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
          </li>
        ) : null}
      </ul>
      {filtered.length === 0 ? <p className={styles.empty}>No projects match “{query.trim()}”.</p> : null}
    </div>
  )
}
