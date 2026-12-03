import { useEffect, useMemo, useState } from 'react'
import type { Project, SkillGroup } from '../../content/types'
import { loadoutLinks, projectsForSkill, sectorsForProject } from '../../lib/loadoutLinks'
import { ImplantChip } from './ImplantChip'
import { ProjectBus } from './ProjectBus'
import styles from './Loadout.module.css'

const PHONE_QUERY = '(max-width: 45rem)'

type Selection =
  | { kind: 'all' }
  | { kind: 'sector'; sectorIndex: number }
  | { kind: 'skill'; sectorIndex: number; skillName: string }
  | { kind: 'project'; slug: string }

interface LoadoutProps {
  groups: SkillGroup[]
  projects: Project[]
}

function useCompactLimit() {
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

  return compact ? 6 : 8
}

/**
 * Cyberpunk Loadout — Concept A (Cyberware Rig Schematic):
 * Top Project filter bar + sticky SVG cyber-body rig on the left + all six
 * always-visible skill bays on the right. Clicking a project lights matching
 * skills and rig zones; clicking a skill opens an inline proof bar inside its bay.
 */
export function Loadout({ groups, projects }: LoadoutProps) {
  const sectors = useMemo(() => loadoutLinks(groups, projects), [groups, projects])
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects])
  const totalSkills = useMemo(() => sectors.reduce((sum, s) => sum + s.skills.length, 0), [sectors])

  const pinLimit = useCompactLimit()
  const [selection, setSelection] = useState<Selection>({ kind: 'all' })
  const [query, setQuery] = useState('')
  const [showAllPins, setShowAllPins] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const activeSectorIndex =
    selection.kind === 'sector' || selection.kind === 'skill'
      ? Math.min(selection.sectorIndex, Math.max(0, sectors.length - 1))
      : null

  const activeSector = activeSectorIndex !== null ? sectors[activeSectorIndex] ?? null : null
  const activeSkill =
    selection.kind === 'skill' && activeSector
      ? activeSector.skills.find((k) => k.name === selection.skillName) ?? null
      : null
  const activeProject = selection.kind === 'project' ? projectBySlug.get(selection.slug) ?? null : null

  const litSlugs = useMemo(() => {
    if (selection.kind === 'project') return new Set([selection.slug])
    if (selection.kind === 'skill' && activeSkill) return new Set(projectsForSkill(activeSkill, projects))
    if (selection.kind === 'sector' && activeSector) return new Set(activeSector.projectSlugs)
    return new Set<string>()
  }, [selection, activeSkill, activeSector, projects])

  const hitCounts = useMemo(() => {
    const map = new Map<number, number>()
    if (selection.kind !== 'project') return map
    sectors.forEach((sec, index) => {
      const count = sec.skills.filter((k) => k.projects.includes(selection.slug)).length
      if (count > 0) map.set(index, count)
    })
    return map
  }, [selection, sectors])

  function clearSelection() {
    setSelection({ kind: 'all' })
    setAnnouncement(`Showing all ${totalSkills} skills across ${sectors.length} categories.`)
  }

  function selectSector(index: number) {
    if (selection.kind === 'sector' && selection.sectorIndex === index) {
      clearSelection()
      return
    }
    const sec = sectors[index]
    if (!sec) return
    setSelection({ kind: 'sector', sectorIndex: index })
    setAnnouncement(
      `${sec.plain} (${sec.sector}): ${sec.skills.length} ${sec.skills.length === 1 ? 'skill' : 'skills'} used in ${sec.projectSlugs.length} ${sec.projectSlugs.length === 1 ? 'project' : 'projects'}.`,
    )
  }

  function selectSkill(sectorIndex: number, skillName: string) {
    if (selection.kind === 'skill' && selection.sectorIndex === sectorIndex && selection.skillName === skillName) {
      clearSelection()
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
    setAnnouncement(
      `${project.title}: ${skillCount} ${skillCount === 1 ? 'skill' : 'skills'} across ${links.length} ${links.length === 1 ? 'category' : 'categories'}.`,
    )
  }

  return (
    <div className={styles.wrap} data-loadout>
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-loadout-announce>
        {announcement}
      </p>

      <ProjectBus
        projects={projects}
        totalSkills={totalSkills}
        pinLimit={pinLimit}
        litSlugs={litSlugs}
        selectedSlug={selection.kind === 'project' ? selection.slug : null}
        query={query}
        showAll={showAllPins}
        onQueryChange={setQuery}
        onToggleShowAll={() => setShowAllPins((v) => !v)}
        onSelectProject={selectProject}
        onClearProject={clearSelection}
      />

      <div className={styles.stage}>
        <ImplantChip
          sectors={sectors}
          selectedIndex={activeSectorIndex}
          hitCounts={hitCounts}
          onSelect={selectSector}
        />

        <div className={styles.bays} data-loadout-bays>
          {sectors.map((sec, sectorIndex) => {
            const baySelected = activeSectorIndex === sectorIndex
            const projectHits = hitCounts.get(sectorIndex) ?? 0
            const bayLit = activeProject ? projectHits > 0 : baySelected
            const bayDim = (activeProject && projectHits === 0) || (activeSectorIndex !== null && !baySelected)
            const inspectedSkill =
              selection.kind === 'skill' && selection.sectorIndex === sectorIndex ? activeSkill : null
            const inspectedProjects = inspectedSkill
              ? projectsForSkill(inspectedSkill, projects).map((slug) => ({
                  slug,
                  title: projectBySlug.get(slug)?.title ?? slug,
                  assisted: inspectedSkill.assisted?.includes(slug) ?? false,
                }))
              : []

            return (
              <section
                key={sec.sector}
                className={styles.bay}
                data-bay={sec.code}
                data-lit={bayLit ? 'true' : undefined}
                data-dim={bayDim ? 'true' : undefined}
                aria-labelledby={`loadout-bay-${sec.code}`}
              >
                <div className={styles.bayHead}>
                  <button
                    type="button"
                    className={styles.bayToggle}
                    aria-pressed={baySelected}
                    onClick={() => selectSector(sectorIndex)}
                  >
                    <h3 id={`loadout-bay-${sec.code}`} className={styles.bayTitle}>
                      {sec.plain}
                    </h3>
                    <span className={styles.baySlot}>{sec.sector}</span>
                  </button>
                  <span className={styles.bayCount}>
                    {activeProject
                      ? `${projectHits} / ${sec.skills.length} used`
                      : `${sec.skills.length} ${sec.skills.length === 1 ? 'skill' : 'skills'}`}
                  </span>
                </div>

                <p className={styles.bayBlurb}>{sec.blurb}</p>

                <ul className={styles.chips} data-loadout-skills>
                  {sec.skills.map((skill) => {
                    const wired = projectsForSkill(skill, projects)
                    const isPressed = selection.kind === 'skill' && selection.sectorIndex === sectorIndex && selection.skillName === skill.name
                    const matchesProject = activeProject ? skill.projects.includes(activeProject.slug) : false
                    const chipDim = activeProject !== null && !matchesProject
                    const isAssisted = activeProject
                      ? skill.assisted?.includes(activeProject.slug) ?? false
                      : (skill.assisted?.length ?? 0) > 0

                    return (
                      <li key={skill.name}>
                        <button
                          type="button"
                          className={styles.chip}
                          aria-pressed={isPressed}
                          data-skill={skill.name}
                          data-lit={matchesProject || isPressed ? 'true' : undefined}
                          data-dim={chipDim ? 'true' : undefined}
                          onClick={() => selectSkill(sectorIndex, skill.name)}
                        >
                          <span>{skill.name}</span>
                          {isAssisted ? (
                            <span className={styles.aiTag} aria-label="AI-assisted">
                              AI
                            </span>
                          ) : null}
                          <span className={styles.chipCount} aria-hidden="true">
                            {wired.length}
                          </span>
                          <span className="visually-hidden">
                            , used in {wired.length} {wired.length === 1 ? 'project' : 'projects'}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {inspectedSkill ? (
                  <div className={styles.proofBar} data-loadout-proof>
                    <span className={styles.proofSkill}>{inspectedSkill.name}:</span>{' '}
                    {inspectedProjects.length > 0 ? (
                      <>
                        used in{' '}
                        {inspectedProjects.map((p, i) => (
                          <span key={p.slug}>
                            {i > 0 ? ' · ' : ''}
                            <button
                              type="button"
                              className={styles.proofLink}
                              onClick={() => selectProject(p.slug)}
                            >
                              {p.title}
                              {p.assisted ? ' (AI-assisted)' : ''}
                            </button>
                          </span>
                        ))}
                      </>
                    ) : (
                      'not linked to a listed project yet.'
                    )}
                  </div>
                ) : null}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
