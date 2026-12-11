import type { Project, ProjectStatus } from '../../content/types.ts'

/** The quest named by `?quest=<slug>`, if it is a real project; otherwise null (the board shows). */
export function questFromSearch(search: string, slugs: readonly string[]): string | null {
  const slug = new URLSearchParams(search).get('quest')
  return slug && slugs.includes(slug) ? slug : null
}

export function questHref(slug: string | null): string {
  return slug ? `?quest=${encodeURIComponent(slug)}` : '#quests'
}

const STATUS: Record<ProjectStatus, string> = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned' }
export const statusLabel = (s: ProjectStatus) => STATUS[s]

/** How far the "Cleared" meter fills, from the project's status. */
export const cleared = (s: ProjectStatus) => ({ completed: 100, 'in-progress': 70, planned: 0 })[s]

export type CampId = 'problem' | 'process' | 'build' | 'result' | 'lessons'
const CAMPS: { id: CampId; title: string; has: (p: Project) => boolean }[] = [
  { id: 'problem', title: 'Problem', has: (p) => p.problem.trim() !== '' },
  { id: 'process', title: 'Process', has: (p) => !!p.flow?.length },
  { id: 'build', title: 'Build', has: (p) => !!p.ownership?.owned.length },
  { id: 'result', title: 'Result', has: (p) => p.validation.length > 0 },
  { id: 'lessons', title: 'Lessons', has: (p) => p.limitations.length > 0 },
]

/** The lantern-trail camps for a project, leaving out any with nothing to show. */
export function trailSections(p: Project): { id: CampId; title: string }[] {
  return CAMPS.filter((c) => c.has(p)).map(({ id, title }) => ({ id, title }))
}
