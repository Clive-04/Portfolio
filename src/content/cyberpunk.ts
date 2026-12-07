/**
 * Cyberpunk-design vocabulary (the design stored as `classic`). Shown only in
 * Cyberpunk mode, always next to the plain word it stands for
 * (docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md, D1/D9/D12).
 * Section names live with the sections themselves, in sections.ts.
 */
import type { ProjectStatus } from './types.ts'

/** Decorative telemetry in the status strip. */
export const CYBER_PROFILE_TAG = 'CLV-04 // NETRUNNER PROFILE'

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

/** Three crisp Identity directives (spec 7.8: <= 7 words each). */
export const IDENTITY_DIRECTIVES = [
  'Interfaces first, then APIs and databases.',
  'Frontend specialist growing into full-stack.',
  'Small documented steps: confirm, build, test.',
] as const

/** One-line Personnel timeline legend (spec 7.8: <= 12 words). */
export function personnelLegend(count: number): string {
  return `${count} dated ${count === 1 ? 'credential' : 'credentials'} marked on the timeline.`
}
