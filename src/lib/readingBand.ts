/**
 * The reading band (shard reader spec 5.4): a thin strip from 45% to 50% of
 * the viewport height, the same band the rail's section sync uses. The gig
 * row crossing it is the one being read, so the projection viewport shows it.
 * Pure, so Node's test runner can check it (readingBand.test.ts).
 */

/** The band as an IntersectionObserver root margin. */
export const READING_BAND = '-45% 0px -50% 0px'

export interface BandEntry {
  id: string
  /** The row's top and bottom edges, relative to the viewport (getBoundingClientRect). */
  top: number
  bottom: number
}

/** The id of the row with the most of the band, or null when no row crosses it. */
export function pickReading(entries: BandEntry[], viewportH: number): string | null {
  const bandTop = viewportH * 0.45
  const bandBottom = viewportH * 0.5
  let reading: string | null = null
  let most = 0
  for (const entry of entries) {
    const overlap = Math.min(entry.bottom, bandBottom) - Math.max(entry.top, bandTop)
    if (overlap > most) {
      reading = entry.id
      most = overlap
    }
  }
  return reading
}
