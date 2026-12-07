import type { Project } from './types.ts'

export type PageId = 'img' | 'what' | 'how' | 'did' | 'proof'

export interface CaseStudyPage {
  id: PageId
  label: string
}

const ORDER: CaseStudyPage[] = [
  { id: 'img', label: 'Preview' },
  { id: 'what', label: 'What it is' },
  { id: 'how', label: 'How it works' },
  { id: 'did', label: 'What I did' },
  { id: 'proof', label: 'Proof & limits' },
]

/** A page whose data is empty is left out, so the viewer never shows an empty panel. */
const has: Partial<Record<PageId, (p: Project) => boolean>> = {
  img: (p) => p.screenshots.length > 0,
  how: (p) => !!p.flow?.length || p.stack.length > 0,
  did: (p) => !!p.ownership?.owned.length || p.role.trim() !== '',
  proof: (p) => p.validation.length > 0 || p.limitations.length > 0,
}

/** The hologram viewer's pages for one project, built from its fields. */
export function caseStudyPages(p: Project): CaseStudyPage[] {
  return ORDER.filter((page) => has[page.id]?.(p) ?? true)
}

/** The page's fixed number in the index, 01 to 05. */
export function pageNumber(id: PageId): string {
  return String(ORDER.findIndex((page) => page.id === id) + 1).padStart(2, '0')
}
