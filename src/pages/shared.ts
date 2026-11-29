import { projects } from '../content/projects'

/** Helpers both pages use the same way (the shared components are in SharedParts.tsx). */

// Pixel companion: where he may stand in Contact, best first (beside the Email button; else beside the last button).
export const contactAnchor = (place: string) => ({ 'data-companion-anchor': 'contact', 'data-companion-place': place, 'data-companion-act': '' })

/** The project at `i` as a case study's Previous/Next link, if there is one. */
export const neighbour = (i: number) => (projects[i] ? { slug: projects[i].slug, title: projects[i].title } : undefined)
