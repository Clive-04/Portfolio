/** The "How it works" pipeline timing (Cyberpunk FUI v6 spec 7.4): a packet crosses each segment, then the next node lights. */
export const SEGMENT_MS = 400
export const LIT_MS = 120
export const GAP_MS = 100

export interface PipelineBeat {
  node: number
  /** When the node lights, from the start of the run. */
  at: number
  litMs: number
}

/** Node 0 lights at once; the packet leaves each node after its glow and arrives at the next when that one lights. */
export function pipelineSchedule(steps: number): PipelineBeat[] {
  return Array.from({ length: steps }, (_, node) => ({ node, at: node * (LIT_MS + GAP_MS + SEGMENT_MS), litMs: LIT_MS }))
}
