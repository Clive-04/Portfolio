import type { Project } from './types.ts'

export type PageId = 'img' | 'overview' | 'problem' | 'built' | 'features' | 'stack' | 'proof' | 'limits'

export interface CaseStudyPage {
  id: PageId
  label: string
}

/** V6c order: the screenshot, then the story read top to bottom. */
const ORDER: CaseStudyPage[] = [
  { id: 'img', label: 'Screenshot' },
  { id: 'overview', label: 'Overview' },
  { id: 'problem', label: 'Problem' },
  { id: 'built', label: 'What I built' },
  { id: 'features', label: 'Key features' },
  { id: 'stack', label: 'Tech stack' },
  { id: 'proof', label: 'Proof' },
  { id: 'limits', label: 'Limits' },
]

/** A page whose field is empty is left out, so the viewer never shows an empty panel. */
const has: Partial<Record<PageId, (p: Project) => boolean>> = {
  img: (p) => p.screenshots.length > 0,
  features: (p) => p.features.length > 0,
  stack: (p) => p.stack.length > 0,
  proof: (p) => p.validation.length > 0,
  limits: (p) => p.limitations.length > 0,
}

/** The hologram viewer's pages for one project (shard reader spec V6c), built from its fields. */
export function caseStudyPages(p: Project): CaseStudyPage[] {
  return ORDER.filter((page) => has[page.id]?.(p) ?? true)
}

/** The page's fixed number in the index: IMG for the screenshot, 01–07 for the story (V6c). */
export function pageNumber(id: PageId): string {
  const at = ORDER.findIndex((page) => page.id === id)
  return at === 0 ? 'IMG' : String(at).padStart(2, '0')
}
