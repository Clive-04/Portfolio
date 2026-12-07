import type { PixelIconName } from '../components/PixelIcon/bitmaps.ts'
import { certifications } from './certifications.ts'
import { profile } from './profile.ts'
import { projects } from './projects.ts'
import { skillGroups } from './skills.ts'

export const published = certifications.filter((item) => item.published)
export const examCertifications = published.filter((item) => item.kind === 'certification')
export const courseBadges = published.filter((item) => item.kind === 'course-badge')

// Counts shown in the About tiles come from the content files, so they stay accurate.
const liveCount = projects.filter((project) => project.links.live).length
export const stats: { value: number; label: string; icon: PixelIconName }[] = [
  { value: projects.length, label: projects.length === 1 ? 'Project' : 'Projects', icon: 'monitor' },
  { value: published.length, label: published.length === 1 ? 'Credential' : 'Credentials', icon: 'emblem' },
  { value: liveCount, label: liveCount === 1 ? 'Live app' : 'Live apps', icon: 'globe' },
]

// Assembled at render time so the full address is never a single string in the page source.
export const email = profile.email ? `${profile.email.user}@${profile.email.domain}` : undefined

// The ticker shows each technology once, in the order the skills list them.
export const marqueeItems = [...new Set(skillGroups.flatMap((group) => group.skills.map((skill) => skill.name)))]
