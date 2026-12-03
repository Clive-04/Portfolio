import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Project, SkillGroup } from '../../content/types'
import { loadoutLinks, projectsForSkill } from '../../lib/loadoutLinks'
import { ImplantChip } from './ImplantChip'
import { ProjectBus } from './ProjectBus'
import styles from './Loadout.module.css'

const PHONE_QUERY = '(max-width: 45rem)'

interface LoadoutProps {
  groups: SkillGroup[]
  projects: Project[]
}

function useProofLimit() {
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

  return compact ? 3 : 4
}

/**
 * Cyberpunk Loadout (spec V7, SR5, SR10):
 * One uncluttered focal point — the glowing Orbital Cyber-Core (6 plain-English
 * categories) beside a focused Holo Spec Panel. Picking a category shows its
 * skill chips; picking any skill shows real project proof cards (title, role,
 * and 1-line summary from projects.ts).
 */
export function Loadout({ groups, projects }: LoadoutProps) {
  const sectors = useMemo(() => loadoutLinks(groups, projects), [groups, projects])
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects])

  const proofLimit = useProofLimit()
  const [sectorIndex, setSectorIndex] = useState(0)
  const [skillIndex, setSkillIndex] = useState(0)
  const [showAllProjects, setShowAllProjects] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([])

  const safeSectorIndex = Math.min(sectorIndex, Math.max(0, sectors.length - 1))
  const activeSector = sectors[safeSectorIndex] ?? null
  const safeSkillIndex = activeSector ? Math.min(skillIndex, Math.max(0, activeSector.skills.length - 1)) : 0
  const activeSkill = activeSector?.skills[safeSkillIndex] ?? null

  const linkedProjects = useMemo(() => {
    if (!activeSkill) return []
    return projectsForSkill(activeSkill, projects)
      .map((slug) => projectBySlug.get(slug))
      .filter((p): p is Project => p !== undefined)
  }, [activeSkill, projects, projectBySlug])

  function selectSector(index: number) {
    const sec = sectors[index]
    if (!sec) return
    setSectorIndex(index)
    setSkillIndex(0)
    setShowAllProjects(false)
    setPulseKey((k) => k + 1)
    setAnnouncement(
      `${sec.plain} (${sec.sector}): ${sec.skills.length} ${sec.skills.length === 1 ? 'skill' : 'skills'} used across ${sec.projectSlugs.length} ${sec.projectSlugs.length === 1 ? 'project' : 'projects'}.`,
    )
  }

  function selectSkill(index: number) {
    if (!activeSector) return
    const skill = activeSector.skills[index]
    if (!skill) return
    const slugs = projectsForSkill(skill, projects)
    const names = slugs.map((slug) => projectBySlug.get(slug)?.title ?? slug)
    setSkillIndex(index)
    setShowAllProjects(false)
    setPulseKey((k) => k + 1)
    setAnnouncement(
      names.length
        ? `${skill.name}: used in ${names.length} ${names.length === 1 ? 'project' : 'projects'} — ${names.join(', ')}.`
        : `${skill.name}: not linked to a listed project yet.`,
    )
  }

  function onChipKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    if (!activeSector) return
    const count = activeSector.skills.length
    if (count === 0) return
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % count
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + count) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return
    event.preventDefault()
    chipRefs.current[next]?.focus()
  }

  return (
    <div className={styles.layout} data-loadout>
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-loadout-announce>
        {announcement}
      </p>

      <ImplantChip
        sectors={sectors}
        selectedIndex={safeSectorIndex}
        pulseKey={pulseKey}
        onSelect={selectSector}
      />

      {activeSector ? (
        <div className={styles.holo} data-loadout-readout>
          <span className={styles.ticks} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>

          <div key={`${safeSectorIndex}-${safeSkillIndex}`} className={styles.holoBody}>
            {pulseKey > 0 ? <span className={styles.scanSweep} aria-hidden="true" /> : null}

            <div className={styles.panelHead}>
              <div>
                <h3 className={styles.heading}>{activeSector.plain}</h3>
                <p className={styles.blurb}>{activeSector.blurb}</p>
              </div>
              <span className={styles.slotTag}>{activeSector.sector}</span>
            </div>

            <div className={styles.chipsWrap}>
              <p className={styles.chipsLabel}>Pick a skill to see where I used it</p>
              <ul className={styles.chips} role="group" aria-label={`${activeSector.plain} skills`} data-loadout-skills>
                {activeSector.skills.map((skill, index) => {
                  const pressed = index === safeSkillIndex
                  return (
                    <li key={skill.name}>
                      <button
                        ref={(el) => {
                          chipRefs.current[index] = el
                        }}
                        type="button"
                        className={styles.chip}
                        aria-pressed={pressed}
                        data-skill={skill.name}
                        onClick={() => selectSkill(index)}
                        onKeyDown={(event) => onChipKeyDown(index, event)}
                      >
                        {skill.name}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {activeSkill ? (
              <ProjectBus
                skill={activeSkill}
                projects={linkedProjects}
                limit={proofLimit}
                showAll={showAllProjects}
                onToggleShowAll={() => setShowAllProjects((v) => !v)}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
