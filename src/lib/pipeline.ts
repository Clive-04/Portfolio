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

export interface PipelineHop {
  /** Index of the cable connecting stage `cable` and stage `cable + 1`. */
  cable: number
  /** Millisecond offset when this cable begins charging or retracting. */
  startAt: number
  /** Duration of the cable sweep animation in milliseconds. */
  durationMs: number
  /** Millisecond offset when this hop finishes and lights/settles its target stage. */
  arriveAt: number
  /** Stage index reached at `arriveAt` (forward: `cable + 1`, backward: `cable`). */
  stage: number
}

export interface PipelineTransitionPlan {
  direction: 'forward' | 'backward' | 'same'
  originMs: number
  hops: PipelineHop[]
  /** When the destination stage ignites and the description text updates. */
  arriveAt: number
  /** When transient pulse attributes can be cleared. */
  finishAt: number
}

/**
 * Computes the sequenced card -> cable -> next-card timing plan between two
 * pipeline stages. Single-step forward runs a full deliberate sweep (300 ms
 * to arrival); multi-step jumps relay faster through intermediate nodes;
 * backward jumps retract downstream cables right-to-left before re-igniting.
 */
export function pipelineTransition(from: number, to: number): PipelineTransitionPlan {
  if (from === to) {
    return { direction: 'same', originMs: 0, hops: [], arriveAt: 0, finishAt: 260 }
  }

  if (to > from) {
    const distance = to - from
    const single = distance === 1
    const originMs = single ? 80 : 65
    const durationMs = single ? 220 : 145
    const staggerMs = single ? 0 : 140
    const hops: PipelineHop[] = []
    for (let i = 0; i < distance; i++) {
      const cable = from + i
      const startAt = originMs + i * staggerMs
      const arriveAt = startAt + durationMs
      hops.push({ cable, startAt, durationMs, arriveAt, stage: cable + 1 })
    }
    const arriveAt = hops[hops.length - 1].arriveAt
    return { direction: 'forward', originMs, hops, arriveAt, finishAt: arriveAt + 260 }
  }

  // Backward: retract cables right-to-left from `from - 1` down to `to`.
  const distance = from - to
  const durationMs = 175
  const staggerMs = distance > 1 ? 50 : 0
  const hops: PipelineHop[] = []
  for (let i = 0; i < distance; i++) {
    const cable = from - 1 - i
    const startAt = i * staggerMs
    const arriveAt = startAt + durationMs
    hops.push({ cable, startAt, durationMs, arriveAt, stage: cable })
  }
  const arriveAt = hops[hops.length - 1].arriveAt
  return { direction: 'backward', originMs: 0, hops, arriveAt, finishAt: arriveAt + 260 }
}
