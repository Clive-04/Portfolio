/**
 * Circuit-trace routing for the shard rack (shard reader spec V6f): one SVG
 * path from each shard's port to the page emitter. Each path leaves its port
 * going right, turns onto its own vertical lane, then runs to a row of its own
 * beside the emitter and slants in. Pure, so Node can check that no two
 * paths cross (conduits.test.ts).
 *
 * Ports are expected top to bottom. Ports above the emitter's row run down
 * and ports below it run up. In each group the port farthest from the emitter
 * takes the lane farthest right, so the lanes nest like a staircase and
 * never cross.
 */

export interface Point {
  x: number
  y: number
}

/** Space left of the emitter where the traces fan out, and the room kept clear of the ports. */
const FAN = 80
const LEAD = 30
const MAX_LANE_STEP = 16
const MIN_LANE_STEP = 4
const ROW_STEP = 7
const CHAMFER = 10

const fixed = (n: number) => n.toFixed(1)

export function routeConduits(ports: Point[], emitter: Point, gutterRight?: number): string[] {
  const count = ports.length
  const rows = ports.map((_, i) => emitter.y + (i - (count - 1) / 2) * ROW_STEP)
  const down = ports.map((port, i) => rows[i] >= port.y)

  // Lane rank inside each direction group: the farthest port from the emitter gets the outermost lane.
  const ranks = ports.map((_, i) => {
    let rank = 0
    for (let j = 0; j < count; j++) {
      if (down[j] !== down[i]) continue
      if (down[i] ? j > i : j < i) rank++
    }
    return rank
  })

  const rightmost = ports.reduce((max, port) => Math.max(max, port.x), 0)
  const lead = gutterRight !== undefined ? 12 : LEAD
  const maxRight = gutterRight !== undefined ? Math.max(rightmost + lead + 12, gutterRight) : emitter.x - FAN - 10
  const room = maxRight - lead - rightmost
  const maxRank = Math.max(1, ...ranks)
  const step = Math.min(MAX_LANE_STEP, Math.max(MIN_LANE_STEP, room / (gutterRight !== undefined ? maxRank : Math.max(1, count - 1))))

  return ports.map((port, i) => {
    const lane = port.x + lead + ranks[i] * step
    const ty = rows[i]
    const sign = Math.sign(ty - port.y) || 1
    const c = Math.min(CHAMFER, Math.abs(ty - port.y) / 2)
    return [
      `M ${fixed(port.x)} ${fixed(port.y)}`,
      `H ${fixed(lane - c)}`,
      `L ${fixed(lane)} ${fixed(port.y + sign * c)}`,
      `V ${fixed(ty - sign * c)}`,
      `L ${fixed(lane + c)} ${fixed(ty)}`,
      `H ${fixed(emitter.x - FAN)}`,
      `L ${fixed(emitter.x)} ${fixed(emitter.y)}`,
    ].join(' ')
  })
}
