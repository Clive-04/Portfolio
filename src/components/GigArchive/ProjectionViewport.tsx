import { useEffect, useState, type CSSProperties, type Ref } from 'react'
import { cyberStatus } from '../../content/cyberpunk'
import type { Project } from '../../content/types'
import styles from './GigArchive.module.css'

interface ProjectionViewportProps {
  /** The gig being read. */
  project: Project
  /** Its position in the archive, for the "GIG 03" readout. */
  index: number
  ref?: Ref<HTMLDivElement>
}

interface Shown {
  project: Project
  index: number
  /** The image it replaced, drawn under the scan while the new one resolves. */
  previous?: string
  /** Counts swaps; the effect layers remount on each one, so their animations play once. */
  swap: number
}

/**
 * The sticky projection viewport (shard reader spec SR4, 5.5): it shows the
 * screenshot of the gig being read. Decorative only (the rows and the dialog
 * carry the real images and alt text). The next image is decoded before the
 * swap, then a scan line repaints the frame and a 200 ms chromatic resolve
 * settles it. Reduced motion swaps instantly; forced colors draw no layers.
 */
export function ProjectionViewport({ project, index, ref }: ProjectionViewportProps) {
  const [shown, setShown] = useState<Shown>({ project, index, swap: 0 })
  const shot = shown.project.screenshots[0]

  useEffect(() => {
    if (project.slug === shown.project.slug) return
    let current = true
    const next = project.screenshots[0]
    const swap = () => {
      if (current) setShown((was) => ({ project, index, previous: was.project.screenshots[0]?.src, swap: was.swap + 1 }))
    }
    if (!next) {
      swap()
      return
    }
    // Decode first, so the swap never flashes an empty frame. A failed decode still swaps.
    const loader = new Image()
    loader.src = next.src
    loader.decode().then(swap, swap)
    return () => {
      current = false
    }
  }, [project, index, shown.project.slug])

  const status = shown.project.status
  const layer = (url?: string) => ({ '--projection-src': url ? `url("${url}")` : 'none' }) as CSSProperties

  return (
    <div ref={ref} className={styles.viewport} aria-hidden="true" data-projection={shown.project.slug}>
      <p className={styles.viewportBar}>
        <span>PROJECTION // GIG {String(shown.index + 1).padStart(2, '0')}</span>
        <span className={styles.viewportStatus}>{cyberStatus[status]}</span>
      </p>
      <div className={styles.screen}>
        {shot ? (
          <img src={shot.src} alt="" width={shot.width} height={shot.height} />
        ) : (
          <div className={styles.placeholder}>
            <span>{shown.project.title}</span>
          </div>
        )}
        {shown.swap > 0 && (
          <>
            {/* The old frame covers the new one, and the scan wipes it away from the top. */}
            <div key={`old-${shown.swap}`} className={styles.previous} style={layer(shown.previous)} data-projection-layer />
            <div key={`red-${shown.swap}`} className={`${styles.ghost} ${styles.ghostRed}`} style={layer(shot?.src)} data-projection-layer />
            <div key={`cyan-${shown.swap}`} className={`${styles.ghost} ${styles.ghostCyan}`} style={layer(shot?.src)} data-projection-layer />
            <div key={`scan-${shown.swap}`} className={styles.scan} data-projection-layer />
          </>
        )}
      </div>
      <p className={styles.viewportBar}>
        <span className={styles.viewportTitle}>{shown.project.title}</span>
        {/* "ACQUIRING…" while a swap runs, then "FEED LOCKED" (CSS-timed, so reduced motion shows the lock at once). */}
        <span key={shown.swap} className={styles.lock} data-swap={shown.swap > 0 || undefined}>
          <span className={styles.acquiring}>ACQUIRING…</span>
          <span className={styles.locked}>FEED LOCKED</span>
        </span>
      </p>
    </div>
  )
}
