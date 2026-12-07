import type { Project, Skill, SkillGroup } from '../content/types.ts'

/**
 * SR10 implant slot metadata in canonical SR10 order.
 * Keyed by SkillGroup.title from src/content/skills.ts so adding a new group
 * falls back cleanly without breaking the existing six slots.
 */
const SR10_SLOTS: Record<string, { sector: string; code: string; order: number }> = {
  Frontend: { sector: 'Optical interface', code: 'FE', order: 0 },
  Backend: { sector: 'Neural architecture', code: 'BE', order: 1 },
  Databases: { sector: 'Memory core', code: 'DB', order: 2 },
  'Testing & quality': { sector: 'Diagnostics suite', code: 'QA', order: 3 },
  'UI/UX & responsive': { sector: 'Visual cortex', code: 'UX', order: 4 },
  'Tools & AI': { sector: 'Utility implants', code: 'AI', order: 5 },
}

export interface LoadoutSector {
  /** Themed SR10 slot name (falls back to group.title for unknown groups). */
  sector: string
  /** Plain skill-group title (kept visible beside the themed name, D1). */
  plain: string
  /** Two-letter die silkscreen code (e.g. "FE"). */
  code: string
  /** One-line capability description from skills.ts. */
  blurb: string
  skills: Skill[]
  /** Deduplicated project slugs wired to this sector, in projects.ts order. */
  projectSlugs: string[]
}

export interface ProjectSectorLink {
  sector: LoadoutSector
  skills: Skill[]
}

function fallbackCode(title: string): string {
  const letters = title
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return letters.padEnd(2, title.replace(/[^A-Za-z0-9]/g, '').slice(1, 2).toUpperCase() || 'X')
}

/**
 * Maps skill groups and projects into SR10-ordered implant sectors with their
 * wired project slugs. Skills inside each sector are ordered by linked-project
 * count (stable), so the first chip is the best-evidenced one. Pure and content-driven.
 */
export function loadoutLinks(groups: SkillGroup[], projects: Project[]): LoadoutSector[] {
  const projectOrder = projects.map((p) => p.slug)

  return groups
    .map((group, index) => {
      const meta = SR10_SLOTS[group.title]
      const referenced = new Set(group.skills.flatMap((skill) => skill.projects))
      const projectSlugs = projectOrder.filter((slug) => referenced.has(slug))
      return {
        order: meta ? meta.order : 100 + index,
        entry: {
          sector: meta ? meta.sector : group.title,
          plain: group.title,
          code: meta ? meta.code : fallbackCode(group.title),
          blurb: group.blurb,
          skills: [...group.skills].sort(
            (a, b) => projectsForSkill(b, projects).length - projectsForSkill(a, projects).length,
          ),
          projectSlugs,
        },
      }
    })
    .sort((a, b) => a.order - b.order)
    .map((item) => item.entry)
}

/** Returns the project slugs wired to a single skill, in projects.ts order. */
export function projectsForSkill(skill: Skill, projects: Project[]): string[] {
  const set = new Set(skill.projects)
  return projects.filter((p) => set.has(p.slug)).map((p) => p.slug)
}

/** Returns every sector wired to `slug` along with the matching skills in that sector. */
export function sectorsForProject(sectors: LoadoutSector[], slug: string): ProjectSectorLink[] {
  const out: ProjectSectorLink[] = []
  for (const sector of sectors) {
    const skills = sector.skills.filter((skill) => skill.projects.includes(slug))
    if (skills.length > 0) out.push({ sector, skills })
  }
  return out
}
