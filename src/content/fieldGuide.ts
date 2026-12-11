/**
 * Pixel Field Guide copy that states no fact: area names, route captions,
 * Lumikit's lines, and each quest's game labels. Facts stay in projects.ts,
 * profile.ts, skills.ts and certifications.ts.
 */
export const FIELD_SECTIONS = [
  { id: 'route', label: 'Opening route' },
  { id: 'trainer', label: 'Trainer profile', route: 'Route 1, camp at midnight' },
  { id: 'skills', label: 'Skills', route: 'Route 2, training woods at first light' },
  { id: 'creds', label: 'Credentials', route: 'Route 3, crystal cave, morning' },
  { id: 'quests', label: 'Quests', route: 'Route 4, lantern town, afternoon' },
  { id: 'notes', label: 'Field notes', route: 'Route 5, map table at sunset' },
  { id: 'evolution', label: 'Evolution route', route: 'Route 6, mountain pass at dusk' },
  { id: 'encounter', label: 'Final encounter' },
] as const

export type AreaId = (typeof FIELD_SECTIONS)[number]['id']

export const routeCaption = (id: AreaId): string | undefined => (FIELD_SECTIONS.find((s) => s.id === id) as { route?: string } | undefined)?.route

/** What Lumikit says on reaching an area; tapping it cycles through the rest. */
export const guideLines: Partial<Record<AreaId, string[]>> = {
  trainer: ['This is Clive. Flip his card for the full details.', 'He builds interfaces first, then the APIs behind them.'],
  skills: ['Open a pocket, then pick an item.', 'Hollow emblems mean AI-assisted work.'],
  creds: ['Tap a stamp to turn to its page.', 'Every page links to the badge’s proof.'],
  quests: ['Pick a cartridge, then insert it!', 'CareerTrack was a solo quest, start to finish.'],
  notes: ['Clive’s notes from the road, lessons included.'],
  evolution: ['The route so far. One checkpoint is still open.', 'I’m walking it with you!'],
}

/** Decorative game labels per project slug (no facts). */
export const questLabels: Record<string, { region: string; color: string; foe: string }> = {
  careertrack: { region: 'Signal Tower', color: '#73e6e8', foe: 'Scattered job search' },
  'pasa-buy': { region: 'Market Row', color: '#ff8a3d', foe: 'Uncoordinated errands' },
  pedalya: { region: 'Gear Works', color: '#b7f36b', foe: 'Phone-only bookings' },
  smartfeather: { region: 'Feather Fields', color: '#a78bfa', foe: 'Blind spots on the farm' },
}

/** Scroll position as a whole 0–100 percentage; a page with no room to scroll counts as fully explored. */
export function explored(scrollY: number, max: number): number {
  if (max <= 0) return 100
  return Math.round(Math.min(1, Math.max(0, scrollY / max)) * 100)
}

const LEGACY: Record<string, AreaId> = { about: 'trainer', resume: 'trainer', projects: 'quests', certifications: 'creds', contact: 'encounter' }

/** Links shared before the Field Guide named other sections; returns the new hash, or null if it needs none. */
export function legacyHash(hash: string): string | null {
  const id = LEGACY[hash.replace(/^#/, '')]
  return id ? `#${id}` : null
}

/** Pocket colors for the skills satchel, in skillGroups order. */
export const POCKET_COLORS = ['#73e6e8', '#ff8a3d', '#a78bfa', '#b7f36b', '#f4f7f5', '#a8b8c8']

/** Two-letter emblem for a skill: initials of its first two words, else its first two letters. */
export function abbr(name: string): string {
  const words = name.replace(/[·&]/g, ' ').split(/\s+/).filter(Boolean)
  const two = words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)
  return two.replace(/^./, (c) => c.toUpperCase())
}

/** Short stamp labels for the credentials passport, keyed by credential name (display only). */
export const credShort: Record<string, string> = {
  'Cisco Certified Support Technician (CCST) Networking': 'CCST Networking',
  'IT Specialist – Python': 'ITS Python',
  'IT Specialist – Databases': 'ITS Databases',
  'PMI Project Management Ready': 'PM Ready',
  'Microsoft Certified: Azure Data Fundamentals': 'Azure Data',
  'CyberOps Associate': 'CyberOps',
  'DevNet Associate': 'DevNet',
  'CCNA: Enterprise Networking, Security, and Automation': 'CCNA ENSA',
  'CCNA: Switching, Routing, and Wireless Essentials': 'CCNA SRWE',
  'CCNA: Introduction to Networks': 'CCNA ITN',
}
