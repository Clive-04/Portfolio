import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { projects } from '../../content/projects'
import { neighbour } from '../../pages/shared'
import { pickReading, READING_BAND } from '../../lib/readingBand'
import { GigRow } from './GigRow'
import { ProjectionViewport } from './ProjectionViewport'
import styles from './GigArchive.module.css'

/** The viewport exists only from 64rem (spec 5.3, 5.5), so narrower screens never download its image. */
const WIDE = '(min-width: 64rem)'

// Module-level, so React keeps one matchMedia subscription instead of resubscribing on every render.
function subscribeWide(onChange: () => void) {
  const list = window.matchMedia(WIDE)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

const isWide = () => window.matchMedia(WIDE).matches

function useWide() {
  return useSyncExternalStore(subscribeWide, isWide, () => false)
}

/**
 * Cyberpunk's Gig archive (shard reader spec SR4): full-width project rows
 * beside one sticky projection viewport that shows the gig being read. Every
 * row carries its own image and opens the shared case-study dialog, so nothing
 * lives only in the viewport.
 */
export function GigArchive() {
  const wide = useWide()
  const listRef = useRef<HTMLOListElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const [reading, setReading] = useState(projects[0].slug)

  // A second observer on the rows, with the rail's reading band (spec 5.4).
  useEffect(() => {
    const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-gig]') ?? [])]
    if (!wide || rows.length === 0 || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      () => {
        const entries = rows.map((row) => {
          const box = row.getBoundingClientRect()
          return { id: row.dataset.gig ?? '', top: box.top, bottom: box.bottom }
        })
        const id = pickReading(entries, window.innerHeight)
        // Between rows, or above the first, the last gig read stays projected.
        if (id) setReading(id)
      },
      { rootMargin: READING_BAND },
    )
    rows.forEach((row) => observer.observe(row))
    return () => observer.disconnect()
  }, [wide])

  const projected = projects.find((project) => project.slug === reading) ?? projects[0]

  return (
    <div className={styles.archive}>
      <ol ref={listRef} role="list" className={styles.rows}>
        {projects.map((project, index) => (
          <GigRow
            key={project.slug}
            project={project}
            index={index}
            total={projects.length}
            previous={neighbour(index - 1)}
            next={neighbour(index + 1)}
            reading={wide && project.slug === reading}
            viewportRef={viewportRef}
          />
        ))}
      </ol>
      {wide && <ProjectionViewport ref={viewportRef} project={projected} index={projects.indexOf(projected)} />}
    </div>
  )
}
