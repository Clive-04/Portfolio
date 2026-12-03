/**
 * The hologram viewer's one continuous motion (shard reader spec V6g), as plain data the viewer
 * plays with the Web Animations API. Times are ms from the click that opens the viewer. Every
 * step overlaps the next, so the motion never stops between them. Reference mockup:
 * content-archive-holo-v7.html (OPEN and CLOSE timelines).
 */

export type TimelineStep = 'packet' | 'flare' | 'glide' | 'veil' | 'cone' | 'panels' | 'bars'

export interface TimelineSpan {
  step: TimelineStep
  start: number
  end: number
}

/** The shared curves, the same as the `--cp-ease-*` tokens where one exists. */
export const EASE = {
  /** --cp-ease-glide */
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  in: 'cubic-bezier(0.55, 0, 0.85, 0.35)',
  /** --cp-ease-snap */
  rise: 'cubic-bezier(0.2, 0.9, 0.1, 1)',
} as const

// packet runs down the trace -> the emitter flares as it lands -> the emitter glides from the page to
// the stage while the veil (blur and dim) fades in -> the light cone rises -> the panels lift out of
// the cone, far ones first -> the HUD bars fade in.
const OPEN: readonly TimelineSpan[] = [
  { step: 'packet', start: 0, end: 260 },
  { step: 'flare', start: 240, end: 660 },
  { step: 'glide', start: 260, end: 700 },
  { step: 'veil', start: 200, end: 900 },
  { step: 'cone', start: 480, end: 900 },
  { step: 'panels', start: 640, end: 1320 },
  { step: 'bars', start: 760, end: 1060 },
]

/** The open, step by step. Under reduced motion every step is instant. */
export function openTimeline(reduced: boolean): TimelineSpan[] {
  return OPEN.map((s) => (reduced ? { step: s.step, start: 0, end: 0 } : { ...s }))
}

/** When the last step ends. */
export function timelineEnd(spans: readonly TimelineSpan[]): number {
  return Math.max(0, ...spans.map((s) => s.end))
}

/** The close: the open played backwards, last step first. */
export function closeTimeline(reduced: boolean): TimelineSpan[] {
  const open = openTimeline(reduced)
  const total = timelineEnd(open)
  return open.map((s) => ({ step: s.step, start: total - s.end, end: total - s.start })).reverse()
}

/** One step of a timeline. */
export function spanOf(spans: readonly TimelineSpan[], step: TimelineStep): TimelineSpan {
  return spans.find((s) => s.step === step) ?? { step, start: 0, end: 0 }
}
