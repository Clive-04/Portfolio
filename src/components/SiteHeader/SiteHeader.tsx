import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { CYBER_PROFILE_TAG, nodeCode } from '../../content/cyberpunk'
import { sections, type SectionId } from '../../content/sections'
import { currentNode } from '../../lib/syncNodes'
import { useSectionSync } from '../../lib/useSectionSync'
import { usePreferences } from '../../lib/usePreferences'
import { DisplayControls } from '../DisplayControls/DisplayControls'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import type { PixelIconName } from '../PixelIcon/bitmaps'
import styles from './SiteHeader.module.css'

/** "Clive Owen S. Benito" → "CB": first and last name initials. */
function initials(name: string) {
  const parts = name.split(' ').filter((part) => !part.endsWith('.'))
  return `${parts[0]?.[0] ?? ''}${parts.at(-1)?.[0] ?? ''}`
}

const sectionIds = sections.map((section) => section.id)

/** The last section is shown as a call-to-action button instead of a plain link. */
const navLinks = sections.slice(0, -1)
const ctaSection = sections[sections.length - 1]

/** Pixel design only: the icon beside each navigation link. */
const sectionIcons: Record<SectionId, PixelIconName> = {
  about: 'person',
  projects: 'monitor',
  skills: 'bag',
  resume: 'disk',
  certifications: 'emblem',
  contact: 'envelope',
}

interface SiteHeaderProps {
  name: string
}

/**
 * The site header. The pixel design shows it as a fixed sidebar on wide
 * screens; the Cyberpunk design (stored as `classic`) shows it as a status
 * strip that scrolls away with the page. On narrow screens both use the same
 * accessible menu button.
 */
export function SiteHeader({ name }: SiteHeaderProps) {
  const isCyberpunk = usePreferences().design === 'classic'
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const menuId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)

  // Close the mobile menu with Escape and return focus to the toggle button.
  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  // Header elevation: a small flag that flips once, a few pixels down the page.
  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      setScrolled(window.scrollY > 8)
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Reading-progress line and current section. The progress bar is updated
  // directly (no React state) so scrolling never re-renders the page.
  // Cyberpunk only reads `atTop`: no section is "current" while the reader is on the hero (spec D11).
  const { activeId, atTop } = useSectionSync(sectionIds, (progress) => {
    progressRef.current?.style.setProperty('--progress', String(progress))
  })

  // Pixel keeps its existing behavior; Cyberpunk clears the current section on the hero (spec D11).
  const currentId = isCyberpunk ? currentNode(activeId, atTop) : activeId

  /** Cyberpunk menu row: "NODE 02 / GIG ARCHIVE / Projects". The node code is decorative. */
  function nodeRow(position: number, cyber: string, label: string) {
    return (
      <>
        <span className={styles.nodeCode} aria-hidden="true">
          {nodeCode(position)}
        </span>
        <span className={styles.nodeCyber}>{cyber}</span>{' '}
        <span className={styles.nodePlain}>{label}</span>
      </>
    )
  }

  return (
    <header className={styles.header} data-scrolled={scrolled}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <div className={styles.inner}>
        <a className={styles.brand} href="#top">
          <span className={styles.mark} aria-hidden="true">
            {initials(name)}
            {/* Pixel companion slot: shown only after it teleports here (html[data-companion="sidebar"]). */}
            <span className={styles.companionSlot} data-companion-slot />
          </span>
          <span className={styles.brandName}>{name}</span>
        </a>
        {/* Cyberpunk only: decorative telemetry in the status strip. */}
        {isCyberpunk ? (
          <span className={styles.tag} aria-hidden="true">
            {CYBER_PROFILE_TAG}
          </span>
        ) : null}

        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className={styles.toggleIcon} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {menuOpen ? 'Close' : 'Menu'}
        </button>

        {/* Everything the menu button shows and hides on narrow screens. */}
        <div id={menuId} className={styles.panel} data-open={menuOpen}>
          {/* Pixel design only: a small "World map" caption. The nav keeps its "Main" label. */}
          <p className={styles.mapLabel} aria-hidden="true">
            World map
          </p>
          <nav aria-label="Main">
            <ul role="list" className={styles.list}>
              {navLinks.map((section, index) => (
                <li key={section.id} style={{ '--i': index } as CSSProperties}>
                  <a
                    className={styles.link}
                    data-cp-chamfer={isCyberpunk ? '' : undefined}
                    href={`#${section.id}`}
                    data-icon={sectionIcons[section.id]}
                    aria-current={currentId === section.id ? 'location' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    {isCyberpunk ? (
                      nodeRow(index, section.cyber, section.label)
                    ) : (
                      <>
                        <PixelIcon name={sectionIcons[section.id]} size={32} className={styles.linkIcon} />
                        {section.label}
                      </>
                    )}
                  </a>
                </li>
              ))}
              <li style={{ '--i': navLinks.length } as CSSProperties}>
                <a
                  className={styles.cta}
                  data-cp-chamfer={isCyberpunk ? '' : undefined}
                  href={`#${ctaSection.id}`}
                  data-icon={sectionIcons[ctaSection.id]}
                  aria-current={currentId === ctaSection.id ? 'location' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {isCyberpunk ? (
                    nodeRow(navLinks.length, ctaSection.cyber, ctaSection.label)
                  ) : (
                    <>
                      <PixelIcon name={sectionIcons[ctaSection.id]} size={32} className={styles.linkIcon} />
                      {ctaSection.label}
                      <span className={styles.ctaArrow} aria-hidden="true">
                        →
                      </span>
                    </>
                  )}
                </a>
              </li>
            </ul>
          </nav>
          <DisplayControls />
        </div>
      </div>
      <span ref={progressRef} className={styles.progress} aria-hidden="true" />
    </header>
  )
}
