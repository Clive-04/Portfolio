/**
 * Cyberpunk-design vocabulary (the design stored as `classic`). Shown only in
 * Cyberpunk mode, always next to the plain word it stands for
 * (docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md, D1/D9/D12).
 * Section names live with the sections themselves, in sections.ts.
 */
import type { ProjectStatus } from './types.ts'

/** Decorative telemetry in the status strip. */
export const CYBER_PROFILE_TAG = 'CLV-04 // NETRUNNER PROFILE'

/**
 * The reader hero's two actions (interactions spec I7). Each shows its plain
 * words beside it ("View projects", the résumé label or "Contact me").
 */
export const cyberHeroActions = {
  projects: 'Access completed gigs',
  resume: 'Extract personnel shard',
}

/** Themed status words, shown as "Contract closed · Completed". */
export const cyberStatus: Record<ProjectStatus, string> = {
  completed: 'Contract closed',
  'in-progress': 'Gig active',
  planned: 'Queued by fixer',
}

/** "NODE 01" for the first section (0-based position). */
export function nodeCode(position: number): string {
  return `NODE ${String(position + 1).padStart(2, '0')}`
}
