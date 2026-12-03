import { useId, useRef, type KeyboardEvent } from 'react'
import type { Project } from '../../content/types'
import styles from './Loadout.module.css'

interface ProjectBusProps {
  projects: Project[]
  /** Maximum project pills shown before "+N more projects" when unfiltered. */
  pinLimit: number
  /** Project slugs currently wired to the active category, skill, or project. */
  litSlugs: Set<string>
  /** Currently selected project slug, or null when browsing by category. */
  selectedSlug: string | null
  query: string
  showAll: boolean
  onQueryChange: (value: string) => void
  onToggleShowAll: () => void
  onSelectProject: (slug: string) => void
  onClearProject: () => void
}

/**
 * Top Project HUD bar: lets visitors switch between browsing by category ("All projects")
 * or inspecting the exact skills used in a single project. Caps visible pills at
 * 8 desktop / 6 phone before "+N more projects" and includes search so 10+ projects never clutter.
 */
export function ProjectBus({
  projects,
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
    <div className={styles.hud} data-loadout-bus data-bus-on={selectedSlug ? 'true' : undefined}>
      <div className={styles.hudTop}>
        <p className={styles.hudLabel}>
          Filter by project{' '}
          <span className={styles.hudHint}>— pick a project to see every skill it uses</span>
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
            All projects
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
