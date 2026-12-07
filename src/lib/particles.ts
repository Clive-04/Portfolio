/**
 * Point sampling for the gate's dissolve: Clive's photo breaks into points
 * taken from its real opaque pixels (spec 5.3). Pure, so it can be tested.
 */

/** How many points to draw: about one per 400 px² of viewport, at most 1500, halved on low-core devices. */
export function particleBudget(viewportArea: number, cores: number | undefined): number {
  const budget = Math.min(1500, Math.round(viewportArea / 400))
  return cores !== undefined && cores <= 4 ? Math.round(budget / 2) : budget
}

/** A small, fast seeded random generator (mulberry32), so a given seed always gives the same points. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Picks up to `budget` pixel positions whose alpha is at least 128.
 * `alpha` holds one value per pixel, row by row (width × height).
 */
export function samplePoints(
  alpha: ArrayLike<number>,
  width: number,
  height: number,
  budget: number,
  seed: number,
): Array<{ x: number; y: number }> {
  const opaque: number[] = []
  for (let i = 0; i < width * height; i++) if (alpha[i] >= 128) opaque.push(i)
  if (opaque.length === 0 || budget <= 0) return []
  // Partial Fisher–Yates shuffle: the first `count` entries become a uniform random sample.
  const random = seededRandom(seed)
  const count = Math.min(budget, opaque.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (opaque.length - i))
    ;[opaque[i], opaque[j]] = [opaque[j], opaque[i]]
  }
  return opaque.slice(0, count).map((index) => ({ x: index % width, y: Math.floor(index / width) }))
}
