import { useEffect, useMemo, useRef, useState } from 'react'
import type { Project, SkillGroup } from '../../content/types'
import { loadoutLinks, projectsForSkill } from '../../lib/loadoutLinks'
import { jumpTo } from '../../lib/sectionStack'
import { useEntrance } from '../../lib/useEntrance'
import { ImplantChip } from './ImplantChip'
import { SkillRows } from './SkillRows'
import { WiringBoard } from './WiringBoard'
import styles from './Loadout.module.css'

const PHONE_QUERY = '(max-width: 45rem)'

interface LoadoutProps {
  groups: SkillGroup[]
  projects: Project[]
}

/** What the board has picked: a skill (by index) or a project (by slug). */
type Pick = { skill: number } | { project: string }

function usePhone() {
  const [phone, setPhone] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(PHONE_QUERY).matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(PHONE_QUERY)
    const onChange = () => setPhone(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return phone
}

/** "Open gig": brings the archive to the top and focuses that project's shard in the rack (the viewer stays closed). */
function openGig(slug: string) {
  // Instant: the focus fix-up that follows would cut a smooth scroll short.
  const stacked = jumpTo('projects', { focus: false, instant: true })
  document.querySelector<HTMLElement>(`#projects [data-shard="${CSS.escape(slug)}"]`)?.focus({ preventScroll: stacked })
}

/**
 * Cyberpunk Loadout (spec V7, V19): the glowing Orbital Cyber-Core (plain-English categories) beside a wiring
 * board. A category shows its skills and projects joined by circuit traces; picking a skill or a project lights
 * its links, and a proof strip shows the project with an "Open gig" jump to the archive.
 */
export function Loadout({ groups, projects }: LoadoutProps) {
  const sectors = useMemo(() => loadoutLinks(groups, projects), [groups, projects])
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects])

  const phone = usePhone()
  const [sectorIndex, setSectorIndex] = useState(0)
  const [pick, setPick] = useState<Pick>({ skill: 0 })
  const [tab, setTab] = useState(0)
  const [pulseKey, setPulseKey] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  // A live region skips a repeated string, so a repeat gets a trailing no-break space and is read again.
  const announce = (text: string) => setAnnouncement((prev) => (prev === text ? `${text}\u00a0` : text))
  const chipsRef = useRef<HTMLUListElement | null>(null)
  const focusChipsRef = useRef(false)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const layoutRef = useRef<HTMLDivElement>(null)
  const phase = useEntrance(layoutRef)
  // In the one-window layout (spec V14) the panel scrolls inside; while it does, it is a Tab stop.
  const [scrolls, setScrolls] = useState(false)
  // ...and while more of it lies below the edge, a bottom fade says so.
  const [more, setMore] = useState(false)

  const safeSectorIndex = Math.min(sectorIndex, Math.max(0, sectors.length - 1))
  const activeSector = sectors[safeSectorIndex] ?? null
  const skills = useMemo(() => activeSector?.skills ?? [], [activeSector])
  const skillSlugs = useMemo(() => skills.map((skill) => projectsForSkill(skill, projects)), [skills, projects])
  const columnProjects = useMemo(
    () => (activeSector?.projectSlugs ?? []).map((slug) => projectBySlug.get(slug)).filter((p): p is Project => p !== undefined),
    [activeSector, projectBySlug],
  )

  const selSkill = 'skill' in pick ? Math.min(pick.skill, skills.length - 1) : -1
  const selProject = 'project' in pick ? pick.project : null
  const activeSkill = skills[selSkill] ?? null
  const linked = selSkill >= 0 ? skillSlugs[selSkill] : []
  const proofSlug = selProject ?? linked[Math.min(tab, linked.length - 1)]
  const proof = proofSlug ? projectBySlug.get(proofSlug) : undefined

  // After a keyboard-selected category, move focus to its first skill (the new Tab stop).
  useEffect(() => {
    if (!focusChipsRef.current) return
    focusChipsRef.current = false
    chipsRef.current?.querySelector('button')?.focus()
  }, [pulseKey])

  const pickKey = selProject ?? `${selSkill}-${tab}`
  useEffect(() => {
    const body = bodyRef.current
    if (!body || typeof ResizeObserver === 'undefined') return
    const check = () => {
      setScrolls(body.scrollHeight > body.clientHeight + 1)
      setMore(body.scrollTop + body.clientHeight < body.scrollHeight - 1)
    }
    const observer = new ResizeObserver(check)
    observer.observe(body)
    for (const child of body.children) observer.observe(child)
    body.addEventListener('scroll', check, { passive: true })
    return () => {
      observer.disconnect()
      body.removeEventListener('scroll', check)
    }
  }, [safeSectorIndex, pickKey, phone])

  function selectSector(index: number, viaKeyboard = false) {
    const sec = sectors[index]
    if (!sec) return
    focusChipsRef.current = viaKeyboard
    setSectorIndex(index)
    setPick({ skill: 0 })
    setTab(0)
    setPulseKey((k) => k + 1)
    announce(
      `${sec.plain} (${sec.sector}): ${sec.skills.length} ${sec.skills.length === 1 ? 'skill' : 'skills'} used across ${sec.projectSlugs.length} ${sec.projectSlugs.length === 1 ? 'project' : 'projects'}.`,
    )
  }

  function selectSkill(index: number) {
    const skill = skills[index]
    if (!skill) return
    const names = skillSlugs[index].map((slug) => projectBySlug.get(slug)?.title ?? slug)
    setPick({ skill: index })
    setTab(0)
    setPulseKey((k) => k + 1)
    announce(
      names.length
        ? `${skill.name}: used in ${names.length} ${names.length === 1 ? 'project' : 'projects'}: ${names.join(', ')}.`
        : `${skill.name}: not linked to a listed project yet.`,
    )
  }

  function selectProject(slug: string) {
    const names = skills.filter((_, i) => skillSlugs[i].includes(slug)).map((skill) => skill.name)
    setPick({ project: slug })
    announce(
      `${projectBySlug.get(slug)?.title ?? slug}: uses ${names.length} ${names.length === 1 ? 'skill' : 'skills'}: ${names.join(', ')}.`,
    )
  }

  function selectTab(index: number) {
    setTab(index)
    announce(`Showing ${projectBySlug.get(linked[index])?.title ?? ''}.`)
  }

  return (
    <div ref={layoutRef} className={styles.layout} data-loadout data-phase={phase}>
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

          <div
            key={safeSectorIndex}
            ref={bodyRef}
            className={styles.holoBody}
            data-stack-scroll
            data-more={more ? '' : undefined}
            tabIndex={scrolls ? 0 : undefined}
            role={scrolls ? 'group' : undefined}
            aria-label={scrolls ? `${activeSector.plain} details` : undefined}
          >
            {pulseKey > 0 ? <span className={styles.scanSweep} aria-hidden="true" /> : null}

            <div className={styles.panelHead}>
              <div>
                <h3 className={styles.heading}>{activeSector.plain}</h3>
                <p className={styles.blurb}>{activeSector.blurb}</p>
              </div>
              <span className={styles.slotTag}>{activeSector.sector}</span>
            </div>

            <p className={styles.chipsLabel}>
              {phone ? 'Pick a skill to see where I used it' : 'Pick a skill or a project to see how they connect'}
            </p>

            {phone ? (
              <SkillRows
                label={activeSector.plain}
                skills={skills}
                skillSlugs={skillSlugs}
                projectBySlug={projectBySlug}
                // A project picked on desktop has no phone row; show the first skill instead.
                selSkill={Math.max(selSkill, 0)}
                skillsRef={chipsRef}
                onSkill={selectSkill}
                onOpenGig={openGig}
              />
            ) : (
              <>
                <WiringBoard
                  label={activeSector.plain}
                  skills={skills}
                  projects={columnProjects}
                  skillSlugs={skillSlugs}
                  selSkill={selSkill}
                  selProject={selProject}
                  skillsRef={chipsRef}
                  onSkill={selectSkill}
                  onProject={selectProject}
                />

                <div className={styles.proof} data-loadout-proof>
                  {proof ? (
                    <>
                      <p className={styles.proofLabel}>
                        {activeSkill ? `${activeSkill.name} · used in ${linked.length}` : 'Project'}
                      </p>
                      <div className={styles.proofMain}>
                        <p className={styles.proofTitle}>{proof.title}</p>
                        <p className={styles.proofMeta}>
                          {proof.teamLabel}
                          {activeSkill?.assisted?.includes(proof.slug) ? (
                            <span className={styles.aiTag}>
                              AI-assisted
                            </span>
                          ) : null}
                        </p>
                        <p className={styles.proofSummary}>{proof.summary}</p>
                      </div>
                      <button
                        type="button"
                        className={styles.gig}
                        data-open-gig={proof.slug}
                        aria-label={`Open gig, ${proof.title}`}
                        onClick={() => openGig(proof.slug)}
                      >
                        Open gig <span aria-hidden="true">›</span>
                      </button>
                      {activeSkill && linked.length > 1 ? (
                        <div className={styles.tabs} role="group" aria-label={`Projects that use ${activeSkill.name}`}>
                          {linked.map((slug, i) => (
                            <button
                              key={slug}
                              type="button"
                              className={styles.tab}
                              aria-pressed={slug === proof.slug}
                              onClick={() => selectTab(i)}
                            >
                              {projectBySlug.get(slug)?.title ?? slug}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className={styles.empty}>Not linked to a listed project yet.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
