import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Project, SkillGroup } from '../../content/types'
import { loadoutLinks, projectsForSkill, sectorsForProject } from '../../lib/loadoutLinks'
import { ImplantChip } from './ImplantChip'
import { ProjectBus } from './ProjectBus'
import styles from './Loadout.module.css'

const PHONE_QUERY = '(max-width: 45rem)'

type Selection =
  | { kind: 'sector'; sectorIndex: number }
  | { kind: 'skill'; sectorIndex: number; skillName: string }
  | { kind: 'project'; slug: string }

interface LoadoutProps {
  groups: SkillGroup[]
  projects: Project[]
}

function useCompactLimits() {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(PHONE_QUERY).matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(PHONE_QUERY)
    const onChange = () => setCompact(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return compact ? { pinLimit: 6, skillLimit: 5 } : { pinLimit: 8, skillLimit: 6 }
}

/**
 * Cyberpunk Loadout (spec V7, SR5, SR10): plain-English-first skill categories
 * wired to a searchable Projects list and detail readout. Selecting a category,
 * skill, or project lights connections both ways and announces one concise summary.
 */
export function Loadout({ groups, projects }: LoadoutProps) {
  const sectors = useMemo(() => loadoutLinks(groups, projects), [groups, projects])
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects])
  const totalSkills = useMemo(() => sectors.reduce((sum, s) => sum + s.skills.length, 0), [sectors])

  const { pinLimit, skillLimit } = useCompactLimits()
  const [selection, setSelection] = useState<Selection>({ kind: 'sector', sectorIndex: 0 })
  const [query, setQuery] = useState('')
  const [showAllPins, setShowAllPins] = useState(false)
  const [showAllSkills, setShowAllSkills] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const skillRefs = useRef<(HTMLButtonElement | null)[]>([])

  const activeSectorIndex =
    selection.kind === 'project'
      ? null
      : Math.min(selection.sectorIndex, Math.max(0, sectors.length - 1))

  const activeSector = activeSectorIndex !== null ? sectors[activeSectorIndex] ?? null : null
  const activeSkill =
    selection.kind === 'skill' && activeSector
      ? activeSector.skills.find((k) => k.name === selection.skillName) ?? null
      : null
  const activeProject = selection.kind === 'project' ? projectBySlug.get(selection.slug) ?? null : null

  const litSlugs = useMemo(() => {
    if (selection.kind === 'project') return new Set([selection.slug])
    if (selection.kind === 'skill' && activeSkill) return new Set(projectsForSkill(activeSkill, projects))
    if (activeSector) return new Set(activeSector.projectSlugs)
    return new Set<string>()
  }, [selection, activeSkill, activeSector, projects])

  const projectSectorLinks = useMemo(
    () => (selection.kind === 'project' ? sectorsForProject(sectors, selection.slug) : []),
    [selection, sectors],
  )

  const hitCounts = useMemo(() => {
    const map = new Map<number, number>()
    if (selection.kind !== 'project') return map
    sectors.forEach((sec, index) => {
      const count = sec.skills.filter((k) => k.projects.includes(selection.slug)).length
      if (count > 0) map.set(index, count)
    })
    return map
  }, [selection, sectors])

  // Only count lit projects hidden behind "+N more" when the bus is unfiltered and collapsed.
  const hiddenLitCount =
    showAllPins || query.trim()
      ? 0
      : [...litSlugs].filter((slug) => !projects.slice(0, pinLimit).some((p) => p.slug === slug)).length

  const sortedSkills = useMemo(() => {
    if (!activeSector) return []
    return [...activeSector.skills].sort(
      (a, b) => projectsForSkill(b, projects).length - projectsForSkill(a, projects).length,
    )
  }, [activeSector, projects])

  const shownSkills = showAllSkills ? sortedSkills : sortedSkills.slice(0, skillLimit)
  const hiddenSkillCount = sortedSkills.length - shownSkills.length

  function selectSector(index: number) {
    const sec = sectors[index]
    if (!sec) return
    setSelection({ kind: 'sector', sectorIndex: index })
    setShowAllSkills(false)
    setAnnouncement(
      `${sec.plain} (${sec.sector}): ${sec.skills.length} ${sec.skills.length === 1 ? 'skill' : 'skills'} used in ${sec.projectSlugs.length} ${sec.projectSlugs.length === 1 ? 'project' : 'projects'}.`,
    )
  }

  function selectSkill(sectorIndex: number, skillName: string) {
    if (selection.kind === 'skill' && selection.sectorIndex === sectorIndex && selection.skillName === skillName) {
      selectSector(sectorIndex)
      return
    }
    const sec = sectors[sectorIndex]
    const skill = sec?.skills.find((k) => k.name === skillName)
    if (!sec || !skill) return
    const slugs = projectsForSkill(skill, projects)
    const names = slugs.map((slug) => projectBySlug.get(slug)?.title ?? slug)
    setSelection({ kind: 'skill', sectorIndex, skillName })
    setAnnouncement(
      names.length
        ? `${skill.name}: used in ${names.length} ${names.length === 1 ? 'project' : 'projects'} — ${names.join(', ')}.`
        : `${skill.name}: not linked to a listed project yet.`,
    )
  }

  function selectProject(slug: string) {
    const project = projectBySlug.get(slug)
    if (!project) return
    const links = sectorsForProject(sectors, slug)
    const skillCount = links.reduce((sum, entry) => sum + entry.skills.length, 0)
    setSelection({ kind: 'project', slug })
    setShowAllSkills(false)
    setAnnouncement(
      `${project.title}: ${skillCount} ${skillCount === 1 ? 'skill' : 'skills'} across ${links.length} ${links.length === 1 ? 'category' : 'categories'}.`,
    )
  }

  function onSkillKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    const count = shownSkills.length
    if (count === 0) return
    let next: number | null = null
    if (event.key === 'ArrowDown') next = (index + 1) % count
    else if (event.key === 'ArrowUp') next = (index - 1 + count) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return
    event.preventDefault()
    skillRefs.current[next]?.focus()
  }

  const activeSkillProjects = activeSkill
    ? projectsForSkill(activeSkill, projects).map((slug) => projectBySlug.get(slug)?.title ?? slug)
    : []

  return (
    <div className={styles.wrap} data-loadout>
      <p className={styles.guide}>
        Click a category, a skill, or a project to highlight how they connect.
      </p>

      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-loadout-announce>
        {announcement}
      </p>

      <div className={styles.loadout}>
        <ImplantChip
          sectors={sectors}
          selectedIndex={activeSectorIndex}
          hitCounts={hitCounts}
          onSelect={selectSector}
        />

        <ProjectBus
          projects={projects}
          pinLimit={pinLimit}
          litSlugs={litSlugs}
          selectedSlug={selection.kind === 'project' ? selection.slug : null}
          query={query}
          showAll={showAllPins}
          onQueryChange={setQuery}
          onToggleShowAll={() => setShowAllPins((v) => !v)}
          onSelectProject={selectProject}
        />

        <div className={styles.readout} data-loadout-readout>
          {activeProject ? (
            <>
              <p className={styles.kicker}>Selected project</p>
              <h3 className={styles.heading}>{activeProject.title}</h3>
              <p className={styles.blurb}>Skills used in this project:</p>
              <ul className={styles.projectLinks}>
                {projectSectorLinks.map(({ sector, skills }) => (
                  <li key={sector.sector} className={styles.projectRow}>
                    <strong className={styles.rowSector}>{sector.plain}</strong>
                    <span>
                      {skills
                        .map((skill) =>
                          skill.assisted?.includes(activeProject.slug) ? `${skill.name} (AI-assisted)` : skill.name,
                        )
                        .join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : activeSector ? (
            <>
              <p className={styles.kicker}>
                {activeSector.skills.length} of {totalSkills} skills · {activeSector.sector}
              </p>
              <h3 className={styles.heading}>{activeSector.plain}</h3>
              <p className={styles.blurb}>{activeSector.blurb}</p>

              <ul className={styles.skills} data-loadout-skills>
                {shownSkills.map((skill, index) => {
                  const wired = projectsForSkill(skill, projects)
                  const ratio = projects.length > 0 ? (wired.length / projects.length) * 100 : 0
                  const pressed = selection.kind === 'skill' && selection.skillName === skill.name
                  const hasAssisted = (skill.assisted?.length ?? 0) > 0
                  return (
                    <li key={skill.name}>
                      <button
                        ref={(el) => {
                          skillRefs.current[index] = el
                        }}
                        type="button"
                        className={styles.skillBtn}
                        aria-pressed={pressed}
                        data-skill={skill.name}
                        onClick={() => selectSkill(activeSectorIndex ?? 0, skill.name)}
                        onKeyDown={(event) => onSkillKeyDown(index, event)}
                      >
                        <span className={styles.skillName}>
                          {skill.name}
                          {hasAssisted ? (
                            <span className={styles.aiTag} aria-label="AI-assisted">
                              AI-assisted
                            </span>
                          ) : null}
                        </span>
                        <span className={styles.meter} aria-hidden="true">
                          <span className={styles.meterFill} style={{ width: `${ratio}%` }} />
                        </span>
                        <span className={styles.skillRatio}>
                          {wired.length} {wired.length === 1 ? 'project' : 'projects'}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {sortedSkills.length > skillLimit ? (
                <button
                  type="button"
                  className={styles.more}
                  aria-expanded={showAllSkills}
                  data-skills-more
                  onClick={() => setShowAllSkills((v) => !v)}
                >
                  {showAllSkills
                    ? `Show top ${skillLimit}`
                    : `+${hiddenSkillCount} more ${hiddenSkillCount === 1 ? 'skill' : 'skills'}`}
                </button>
              ) : null}

              <p className={styles.summary}>
                {activeSkill
                  ? activeSkillProjects.length > 0
                    ? `Used in: ${activeSkillProjects.join(' · ')}`
                    : 'Not linked to a listed project yet.'
                  : `Highlighted in ${litSlugs.size} ${litSlugs.size === 1 ? 'project' : 'projects'}${
                      hiddenLitCount > 0 ? ` (${hiddenLitCount} under “+more”)` : ''
                    }`}
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
