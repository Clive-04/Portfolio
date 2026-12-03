import { useId, useRef, type KeyboardEvent } from 'react'
import type { Project } from '../../content/types'
import styles from './Loadout.module.css'

interface ProjectBusProps {
  projects: Project[]
  /** Maximum pins shown before "+N more projects" when unfiltered. */
  pinLimit: number
  /** Project slugs currently wired to the active sector, skill, or project. */
  litSlugs: Set<string>
  /** Currently selected project slug, or null when a sector/skill is selected. */
  selectedSlug: string | null
  query: string
  showAll: boolean
  onQueryChange: (value: string) => void
  onToggleShowAll: () => void
  onSelectProject: (slug: string) => void
}

/**
 * The filterable project bus beside the implant die. Shows up to `pinLimit`
 * projects (8 desktop, 6 phone) before "+N more projects", so adding projects
 * never crowds the chip.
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
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % count
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + count) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return
    event.preventDefault()
    pinRefs.current[next]?.focus()
  }

  return (
    <div className={styles.bus} data-loadout-bus data-bus-on={litSlugs.size > 0 ? 'true' : undefined}>
      <p className={styles.busHead}>Projects</p>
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
      <ul className={styles.pins} aria-label="Projects" data-loadout-pins>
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
                onClick={() => onSelectProject(project.slug)}
                onKeyDown={(event) => onPinKeyDown(index, event)}
              >
                {project.title}
              </button>
            </li>
          )
        })}
        {remaining > 0 ? (
          <li className={styles.moreItem}>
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
          <li className={styles.moreItem}>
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
