import { useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import type { Project, Skill } from '../../content/types'
import styles from './Loadout.module.css'

interface WiringBoardProps {
  label: string
  skills: Skill[]
  /** The category's projects (right column). */
  projects: Project[]
  /** Per skill, its project slugs in projects.ts order. */
  skillSlugs: string[][]
  /** Picked skill index, or -1 when a project is picked. */
  selSkill: number
  selProject: string | null
  skillsRef: Ref<HTMLUListElement>
  onSkill: (index: number) => void
  onProject: (slug: string) => void
}

/** One circuit trace: out of a skill port, 90° bends (small radius) along that skill's own vertical lane, into a project port. */
function trace(x1: number, y1: number, x2: number, y2: number, lane: number, lanes: number): string {
  const step = Math.max(2, Math.min(8, (x2 - x1 - 20) / lanes))
  // shortcut: past ~26 skills the lanes would crowd the project ports, so they clamp there; split the column if that ever happens.
  const mx = Math.min(x1 + 10 + lane * step, x2 - 6)
  const dy = y2 - y1
  if (Math.abs(dy) < 1) return `M${x1} ${y1}H${x2}`
  const r = Math.min(5, Math.abs(dy) / 2)
  const d = Math.sign(dy)
  return `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + r * d}V${y2 - r * d}Q${mx} ${y2} ${mx + r} ${y2}H${x2}`
}

/**
 * The wiring board (spec V19): skills left, the category's projects right, one faint trace per real link.
 * The pick lights its traces and ends; traces are drawn from the buttons' own rects and redrawn on resize.
 */
export function WiringBoard({ label, skills, projects, skillSlugs, selSkill, selProject, skillsRef, onSkill, onProject }: WiringBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [paths, setPaths] = useState<string[]>([])

  const links = useMemo(
    () =>
      skillSlugs.flatMap((slugs, s) =>
        slugs.flatMap((slug) => {
          const p = projects.findIndex((project) => project.slug === slug)
          return p < 0 ? [] : [{ s, p }]
        }),
      ),
    [skillSlugs, projects],
  )
  const isLit = (l: { s: number; p: number }) => (selSkill >= 0 ? l.s === selSkill : projects[l.p]?.slug === selProject)
  const litSkills = new Set(links.filter(isLit).map((l) => l.s))
  const litProjects = new Set(links.filter(isLit).map((l) => l.p))

  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return
    const draw = () => {
      const box = board.getBoundingClientRect()
      const left = board.querySelectorAll<HTMLElement>('[data-skill]')
      const right = board.querySelectorAll<HTMLElement>('[data-project]')
      const next = links.map(({ s, p }) => {
        const a = left[s]?.getBoundingClientRect()
        const b = right[p]?.getBoundingClientRect()
        if (!a || !b) return ''
        // The ports stick out 3 px past each button's edge.
        return trace(a.right - box.left + 3, a.top + a.height / 2 - box.top, b.left - box.left - 3, b.top + b.height / 2 - box.top, s, skills.length)
      })
      // Same geometry: keep the old array, so the board does not re-render.
      setPaths((prev) => (prev.join('|') === next.join('|') ? prev : next))
    }
    draw()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(draw)
    observer.observe(board)
    // The columns too: a font swap can move the buttons without resizing the board.
    for (const list of board.querySelectorAll('ul')) observer.observe(list)
    return () => observer.disconnect()
  }, [links, skills.length])

  // Lit traces last, so they sit on top of the faint ones; a new pick remounts them, which replays the draw-in.
  const order = links.map((_, i) => i).sort((a, b) => Number(isLit(links[a])) - Number(isLit(links[b])))
  const pickKey = selSkill >= 0 ? `s${selSkill}` : `p${selProject}`

  return (
    <div ref={boardRef} className={styles.board} data-loadout-board>
      <span className={styles.colHead} aria-hidden="true">Skill</span>
      <span className={`${styles.colHead} ${styles.colHeadR}`} aria-hidden="true">Project</span>

      <svg className={styles.wires} aria-hidden="true" focusable="false">
        {order.map((i) => {
          if (!paths[i]) return null
          const lit = isLit(links[i])
          return lit ? (
            <g key={`${pickKey}-${i}`}>
              <path d={paths[i]} pathLength={1} className={styles.trace} data-lit="" />
              <path d={paths[i]} pathLength={1} className={styles.spark} />
            </g>
          ) : (
            <path key={i} d={paths[i]} pathLength={1} className={styles.trace} />
          )
        })}
      </svg>

      <ul ref={skillsRef} className={`${styles.col} ${styles.colSkills}`} aria-label={`${label} skills`} data-loadout-skills>
        {skills.map((skill, i) => {
          const count = skillSlugs[i].length
          const state = i === selSkill ? 'sel' : litSkills.has(i) ? 'lit' : selSkill < 0 ? 'dim' : undefined
          return (
            <li key={skill.name}>
              <button
                type="button"
                className={`${styles.node} ${styles.nodeSkill}`}
                data-skill={skill.name}
                data-sound="peek"
                data-state={state}
                aria-pressed={i === selSkill}
                aria-label={`${skill.name}, ${count} ${count === 1 ? 'project' : 'projects'}`}
                onClick={() => onSkill(i)}
              >
                <span>{skill.name}</span>
                <span className={styles.nodeCount} aria-hidden="true">{count}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <ul className={`${styles.col} ${styles.colProjects}`} aria-label={`${label} projects`} data-loadout-projects>
        {projects.map((project, p) => {
          const count = links.filter((l) => l.p === p).length
          const state = project.slug === selProject ? 'sel' : litProjects.has(p) ? 'lit' : 'dim'
          return (
            <li key={project.slug}>
              <button
                type="button"
                className={`${styles.node} ${styles.nodeProject}`}
                data-project={project.slug}
                data-sound="peek"
                data-state={state}
                aria-pressed={project.slug === selProject}
                aria-label={`${project.title}, ${count} ${count === 1 ? 'skill' : 'skills'}`}
                onClick={() => onProject(project.slug)}
              >
                <span>{project.title}</span>
                <span className={styles.nodeCount} aria-hidden="true">{count} {count === 1 ? 'skill' : 'skills'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
