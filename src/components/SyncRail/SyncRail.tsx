import { useEffect, useRef } from 'react'
import { sections } from '../../content/sections'
import { currentNode, nodeStates, scrollProgress, syncLabel } from '../../lib/syncNodes'
import { usePreferences } from '../../lib/usePreferences'
import styles from './SyncRail.module.css'

interface SyncRailProps {
  /** The section the shared header's observer last saw in the middle of the screen. */
  activeId: string | null
  /** True while the reader is on the hero (no node is current then). */
  atTop: boolean
}

const sectionIds = sections.map((section) => section.id)

/**
 * The Cyberpunk navigation (design stored as `classic`): a thin line with one
 * diamond per section on the right edge. Hovering or focusing a diamond shows
 * its hologram label ("GIG ARCHIVE / Projects"); the line fills as the page
 * scrolls. Wide screens with a fine pointer only; phones use the header menu.
 * Renders nothing in the pixel design.
 *
 * Spec: docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md, 5.3.
 */
export function SyncRail({ activeId, atTop }: SyncRailProps) {
  const isCyberpunk = usePreferences().design === 'classic'
  const railRef = useRef<HTMLElement>(null)
  const readoutRef = useRef<HTMLParagraphElement>(null)

  // Scroll progress is written straight to the DOM (a CSS variable and the
  // readout text), so scrolling never re-renders React.
  useEffect(() => {
    if (!isCyberpunk) return
    let frame = 0
    function update() {
      frame = 0
      const progress = scrollProgress(window.scrollY, document.documentElement.scrollHeight, window.innerHeight)
      railRef.current?.style.setProperty('--sync', String(progress))
      if (readoutRef.current) readoutRef.current.textContent = syncLabel(progress)
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [isCyberpunk])

  if (!isCyberpunk) return null

  const current = currentNode(activeId, atTop)
  const states = nodeStates(sectionIds, current)

  return (
    <nav ref={railRef} className={styles.rail} aria-label="Sections" data-sync-rail>
      <ol role="list" className={styles.list}>
        {sections.map((section, index) => (
          <li key={section.id} className={styles.item}>
            <a
              className={styles.link}
              href={`#${section.id}`}
              data-node={section.id}
              data-state={states[index]}
              aria-current={section.id === current ? 'location' : undefined}
            >
              <span className={styles.dot} aria-hidden="true" />
              {/* A sibling of the diamond (not inside it), so it never inherits the diamond's rotation. */}
              <span className={styles.holo} data-holo>
                <span className={styles.cyber}>{section.cyber}</span>
                <span className="visually-hidden"> (</span>
                <span className={styles.plain}>{section.label}</span>
                <span className="visually-hidden">)</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p ref={readoutRef} className={styles.readout} aria-hidden="true" data-sync>
        {syncLabel(0)}
      </p>
    </nav>
  )
}
