/**
 * Page sections in order. The navigation and the page both read this list.
 *
 * `cyber` is the Cyberpunk-design name (the design stored as `classic`). It
 * leads the heading and navigation in Cyberpunk only, with `label` always
 * shown beside it (docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md).
 *
 * `motif` is the approved pixel-design vocabulary, shown as a small label
 * above the standard heading in the pixel design only. Headings stay plain
 * ("Skills"), so recruiters and screen readers never have to decode it.
 */
export const sections = [
  { id: 'about', label: 'About', cyber: 'Identity shard', motif: 'Adventurer card' },
  { id: 'projects', label: 'Projects', cyber: 'Gig archive' },
  { id: 'skills', label: 'Skills', cyber: 'Cyberware loadout', motif: 'Inventory' },
  { id: 'resume', label: 'Résumé', cyber: 'Personnel shard', motif: 'Save file' },
  { id: 'certifications', label: 'Certifications', cyber: 'Verified credentials', motif: 'Emblem case' },
  { id: 'contact', label: 'Contact', cyber: 'Secure comms' },
] as const

export type SectionId = (typeof sections)[number]['id']

/** The motif label for a section, if it has one. */
export function sectionMotif(id: SectionId): string | undefined {
  const section = sections.find((item) => item.id === id)
  return section && 'motif' in section ? section.motif : undefined
}

/** The Cyberpunk name for a section, e.g. "Gig archive" for projects. */
export function sectionCyber(id: SectionId): string {
  return sections.find((item) => item.id === id)?.cyber ?? ''
}
