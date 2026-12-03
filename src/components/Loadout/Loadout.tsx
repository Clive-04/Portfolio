import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { Project, SkillGroup } from '../../content/types'
import { loadoutLinks, projectsForSkill, sectorsForProject } from '../../lib/loadoutLinks'
import { ImplantChip } from './ImplantChip'
import { ProjectBus } from './ProjectBus'
import styles from './Loadout.module.css'

const PHONE_QUERY = '(max-width: 45rem)'
const MAX_INLINE_BADGES = 3

type Selection =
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
 * Cyberpunk Loadout — Concept C v2 (Orbital Cyber-Core + Holo Spec Panel):
 * Top searchable Project HUD bar + glowing 6-node Orbital Cyber-Core on the left
 * + focused holographic readout panel on the right. Triggered target-lock & scan
 * transitions on selection (no perpetual motion; instant under reduced motion).
 */
export function Loadout({ groups, projects }: LoadoutProps) {
  const sectors = useMemo(() => loadoutLinks(groups, projects), [groups, projects])
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects])

  const pinLimit = useCompactLimit()
  const [selection, setSelection] = useState<Selection>({ kind: 'sector', sectorIndex: 0 })
  const [query, setQuery] = useState('')
  const [showAllPins, setShowAllPins] = useState(false)
  const [expandedSkills, setExpandedSkills] = useState<Set<string>>(() => new Set())
  const [pulseKey, setPulseKey] = useState(0)
  const [announcement, setAnnouncement] = useState('')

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

  function bumpPulse() {
    setPulseKey((k) => k + 1)
  }

  function selectSector(index: number) {
    const sec = sectors[index]
    if (!sec) return
    setSelection({ kind: 'sector', sectorIndex: index })
    setExpandedSkills(new Set())
    bumpPulse()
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
    bumpPulse()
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
    bumpPulse()
    setAnnouncement(
      `${project.title}: ${skillCount} ${skillCount === 1 ? 'skill' : 'skills'} across ${links.length} ${links.length === 1 ? 'category' : 'categories'}.`,
    )
  }

  function toggleSkillBadges(skillName: string) {
    setExpandedSkills((prev) => {
      const next = new Set(prev)
      if (next.has(skillName)) next.delete(skillName)
      else next.add(skillName)
      return next
    })
  }

  const panelKey = activeProject ? `proj:${activeProject.slug}` : `sec:${activeSectorIndex ?? 0}`
  const totalProjectSkills = projectSectorLinks.reduce((sum, entry) => sum + entry.skills.length, 0)

  return (
    <div className={styles.wrap} data-loadout>
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-loadout-announce>
        {announcement}
      </p>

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
        onClearProject={() => selectSector(activeSectorIndex ?? 0)}
      />

      <div className={styles.layout}>
        <ImplantChip
          sectors={sectors}
          selectedIndex={activeSectorIndex}
          activeProjectTitle={activeProject?.title ?? null}
          hitCounts={hitCounts}
          pulseKey={pulseKey}
          onSelect={selectSector}
        />

        <div className={styles.holo} data-loadout-readout>
          <span className={styles.ticks} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>

          {/* One-shot holographic scan sweep whenever the panel switches */}
          <div key={panelKey} className={styles.holoBody}>
            {pulseKey > 0 ? <span className={styles.scanSweep} aria-hidden="true" /> : null}

            {activeProject ? (
              <>
                <div className={styles.panelHead}>
                  <div>
                    <p className={styles.kicker}>Project skills breakdown</p>
                    <h3 className={styles.heading}>{activeProject.title}</h3>
                    <p className={styles.blurb}>
                      {totalProjectSkills} {totalProjectSkills === 1 ? 'skill' : 'skills'} used across{' '}
                      {projectSectorLinks.length} {projectSectorLinks.length === 1 ? 'category' : 'categories'}.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={styles.clearBtn}
                    onClick={() => selectSector(0)}
                  >
                    Back to categories
                  </button>
                </div>

                <div className={styles.projectGroups}>
                  {projectSectorLinks.map(({ sector, skills }, groupIndex) => (
                    <div
                      key={sector.sector}
                      className={styles.projectGroup}
                      style={{ '--i': groupIndex } as CSSProperties}
                    >
                      <h4 className={styles.projectGroupTitle}>
                        <span>{sector.plain}</span>
                        <span className={styles.projectGroupSub}>
                          {sector.sector} · {skills.length}
                        </span>
                      </h4>
                      <ul className={styles.projectChips}>
                        {skills.map((skill) => (
                          <li key={skill.name} className={styles.projectChip}>
                            {skill.name}
                            {skill.assisted?.includes(activeProject.slug) ? (
                              <span className={styles.aiTag} aria-label="AI-assisted">
                                AI-assisted
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            ) : activeSector ? (
              <>
                <div className={styles.panelHead}>
                  <div>
                    <p className={styles.kicker}>{activeSector.sector}</p>
                    <h3 className={styles.heading}>{activeSector.plain}</h3>
                    <p className={styles.blurb}>{activeSector.blurb}</p>
                  </div>
                  <span className={styles.statusTag}>
                    <span className={styles.led} aria-hidden="true" />
                    {activeSector.skills.length} {activeSector.skills.length === 1 ? 'skill' : 'skills'}
                  </span>
                </div>

                <ul className={styles.rows} data-loadout-skills>
                  {activeSector.skills.map((skill, rowIndex) => {
                    const wired = projectsForSkill(skill, projects)
                    const isPressed = selection.kind === 'skill' && selection.skillName === skill.name
                    const isExpanded = expandedSkills.has(skill.name)
                    const visibleSlugs = isExpanded ? wired : wired.slice(0, MAX_INLINE_BADGES)
                    const extraCount = wired.length - visibleSlugs.length
                    const hasAssisted = (skill.assisted?.length ?? 0) > 0

                    return (
                      <li
                        key={skill.name}
                        className={styles.row}
                        data-pressed={isPressed ? 'true' : undefined}
                        style={{ '--i': rowIndex } as CSSProperties}
                      >
                        <button
                          type="button"
                          className={styles.skillTrigger}
                          aria-pressed={isPressed}
                          data-skill={skill.name}
                          onClick={() => selectSkill(activeSectorIndex ?? 0, skill.name)}
                        >
                          <span className={styles.skillName}>{skill.name}</span>
                          {hasAssisted ? (
                            <span className={styles.aiTag} aria-label="AI-assisted">
                              AI-assisted
                            </span>
                          ) : null}
                        </button>

                        <div className={styles.badgeGroup}>
                          {visibleSlugs.length > 0 ? (
                            visibleSlugs.map((slug) => {
                              const title = projectBySlug.get(slug)?.title ?? slug
                              return (
                                <button
                                  key={slug}
                                  type="button"
                                  className={styles.projBadge}
                                  onClick={() => selectProject(slug)}
                                >
                                  {title}
                                </button>
                              )
                            })
                          ) : (
                            <span className={styles.unlinked}>No project linked</span>
                          )}
                          {extraCount > 0 ? (
                            <button
                              type="button"
                              className={styles.moreBadge}
                              aria-expanded="false"
                              onClick={() => toggleSkillBadges(skill.name)}
                            >
                              +{extraCount}
                            </button>
                          ) : isExpanded && wired.length > MAX_INLINE_BADGES ? (
                            <button
                              type="button"
                              className={styles.moreBadge}
                              aria-expanded="true"
                              onClick={() => toggleSkillBadges(skill.name)}
                            >
                              Less
                            </button>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
