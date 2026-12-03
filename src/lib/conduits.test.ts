import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { routeConduits, type Point } from './conduits.ts'

type Segment = [Point, Point]

/** Reads an "M x y H x V y L x y" path into its corner points. */
function parse(d: string): Point[] {
  const points: Point[] = []
  const tokens = d.trim().split(/\s+/)
  let x = 0
  let y = 0
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++]
    if (cmd === 'H') x = Number(tokens[i++])
    else if (cmd === 'V') y = Number(tokens[i++])
    else {
      x = Number(tokens[i++])
      y = Number(tokens[i++])
    }
    points.push({ x, y })
  }
  return points
}

const segments = (points: Point[]): Segment[] => points.slice(1).map((p, i) => [points[i], p])

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

/** True when the segments cross at a point inside both (touching at an end does not count). */
function crosses([a, b]: Segment, [c, d]: Segment): boolean {
  const d1 = cross(a, b, c)
  const d2 = cross(a, b, d)
  const d3 = cross(c, d, a)
  const d4 = cross(c, d, b)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** Collinear overlap: two parallel segments that share a stretch also count as touching traces. */
function overlaps([a, b]: Segment, [c, d]: Segment): boolean {
  if (cross(a, b, c) !== 0 || cross(a, b, d) !== 0) return false
  const axis = a.x === b.x ? 'y' : 'x'
  const [lo1, hi1] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])]
  const [lo2, hi2] = [Math.min(c[axis], d[axis]), Math.max(c[axis], d[axis])]
  return Math.min(hi1, hi2) - Math.max(lo1, lo2) > 0.01
}

const column = (n: number, gap: number, x = 330): Point[] => Array.from({ length: n }, (_, i) => ({ x, y: 40 + i * gap }))
// Ports that sit at different x (a stepped rack) still keep their own lanes.
const stepped = (n: number, gap: number): Point[] => Array.from({ length: n }, (_, i) => ({ x: 330 + (i % 3) * 5, y: 40 + i * gap }))

const scenarios: [string, Point[], Point][] = [
  ['4 ports', column(4, 72), { x: 600, y: 150 }],
  ['10 ports', column(10, 66), { x: 600, y: 360 }],
  ['7 ports', column(7, 66), { x: 600, y: 250 }],
  ['1 port', column(1, 70), { x: 600, y: 60 }],
  ['all ports above the emitter', column(6, 60), { x: 600, y: 700 }],
  ['all ports below the emitter', column(6, 60), { x: 600, y: -300 }],
  ['ports at different x', stepped(8, 62), { x: 640, y: 280 }],
  ['a tight fan (lane step clamps to its minimum)', column(10, 62, 330), { x: 470, y: 330 }],
]

for (const [name, from, emitter] of scenarios) {
  const count = from.length
  describe(`routeConduits with ${name}`, () => {
    const paths = routeConduits(from, emitter)
    const polylines = paths.map(parse)

    it('draws one path per port', () => {
      assert.equal(paths.length, count)
    })
    it('starts each path at its port and ends it at the emitter', () => {
      polylines.forEach((line, i) => {
        assert.deepEqual(line[0], from[i])
        assert.deepEqual(line.at(-1), emitter)
      })
    })
    it('crosses no other path', () => {
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          for (const a of segments(polylines[i])) {
            for (const b of segments(polylines[j])) {
              assert.ok(!crosses(a, b), `paths ${i} and ${j} cross`)
              assert.ok(!overlaps(a, b), `paths ${i} and ${j} overlap`)
            }
          }
        }
      }
    })
  })
}

describe('routeConduits lane spacing', () => {
  // Ports above and below the emitter use separate lane sets, so look at the spread of all lanes.
  const spread = (emitterX: number) => {
    const xs = routeConduits(column(10, 62), { x: emitterX, y: 330 }).map((d) => parse(d)[3].x)
    return Math.max(...xs) - Math.min(...xs)
  }
  const ranks = 4 // five ports per side, so four steps between its lanes
  it('keeps the lanes 4 apart when the fan is tight', () => {
    assert.ok(Math.abs(spread(470) - ranks * 4) < 0.2, String(spread(470)))
  })
  it('spaces the lanes 16 apart when there is room', () => {
    assert.ok(Math.abs(spread(1000) - ranks * 16) < 0.2, String(spread(1000)))
  })
})
