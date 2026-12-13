import type { Ref } from 'react'
import type { Project, Skill } from '../../content/types'
import styles from './Loadout.module.css'

interface SkillRowsProps {
  label: string
  skills: Skill[]
  skillSlugs: string[][]
  projectBySlug: Map<string, Project>
  selSkill: number
  skillsRef: Ref<HTMLUListElement>
  onSkill: (index: number) => void
  onOpenGig: (slug: string) => void
}

/** Phone layout of the board (spec V19): no traces; one row per skill, and the picked row opens its project tags. */
export function SkillRows({ label, skills, skillSlugs, projectBySlug, selSkill, skillsRef, onSkill, onOpenGig }: SkillRowsProps) {
  return (
    <ul ref={skillsRef} className={styles.rows} aria-label={`${label} skills`} data-loadout-skills>
      {skills.map((skill, i) => {
        const slugs = skillSlugs[i]
        const picked = i === selSkill
        return (
          <li key={skill.name}>
            <button
              type="button"
              className={styles.row}
              data-skill={skill.name}
              data-sound="peek"
              aria-pressed={picked}
              aria-label={`${skill.name}, ${slugs.length} ${slugs.length === 1 ? 'project' : 'projects'}`}
              onClick={() => onSkill(i)}
            >
              <span>{skill.name}</span>
              <span className={styles.nodeCount} aria-hidden="true">{slugs.length}</span>
            </button>
            {picked && slugs.length > 0 ? (
              <ul className={styles.tags} aria-label={`Projects that use ${skill.name}`}>
                {slugs.map((slug) => {
                  const title = projectBySlug.get(slug)?.title ?? slug
                  return (
                    <li key={slug}>
                      <button type="button" className={styles.tag} data-open-gig={slug} aria-label={`${title}, open gig`} onClick={() => onOpenGig(slug)}>
                        {title} <span aria-hidden="true">›</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
