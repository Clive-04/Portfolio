import { useEffect, useId, useRef, useState } from 'react'
import { sections, type SectionId } from '../../content/sections'
import { useSectionSync } from '../../lib/useSectionSync'
import { DisplayControls } from '../DisplayControls/DisplayControls'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import type { PixelIconName } from '../PixelIcon/bitmaps'
import styles from './PixelHud.module.css'

/** "Clive Owen S. Benito" → "CB": first and last name initials. */
function initials(name: string) {
  const parts = name.split(' ').filter((part) => !part.endsWith('.'))
  return `${parts[0]?.[0] ?? ''}${parts.at(-1)?.[0] ?? ''}`
}

const sectionIds = sections.map((section) => section.id)

const sectionIcons: Record<SectionId, PixelIconName> = {
  about: 'person',
  projects: 'monitor',
  skills: 'bag',
  resume: 'disk',
  certifications: 'emblem',
  contact: 'envelope',
}

/**
 * The Pixel design's top HUD: a brand plate and a collapsed icon plate that
 * expands on hover or keyboard focus (CSS only). On phones the plate holds a
 * Menu button instead; `aria-expanded` exists only there, because the
 * companion hides while any `header [aria-expanded="true"]` is present.
 */
export function PixelHud({ name }: { name: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const { activeId } = useSectionSync(sectionIds)

  // Esc closes the phone menu and returns focus to its button; a tap outside closes it too.
  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!headerRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  return (
    <header ref={headerRef} className={styles.header}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <div className={styles.bar}>
        <a className={styles.brand} href="#top">
          <span className={styles.mark} aria-hidden="true">
            {initials(name)}
            {/* Companion slot: shown only after he docks here (html[data-companion="sidebar"]). */}
            <span className={styles.companionSlot} data-companion-slot />
          </span>
          <span className={styles.brandName}>{name}</span>
        </a>

        <div id={menuId} className={styles.panel} data-open={menuOpen}>
          <nav aria-label="Main" className={styles.nav}>
            <ul role="list" className={styles.list}>
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    className={styles.link}
                    href={`#${section.id}`}
                    data-icon={sectionIcons[section.id]}
                    aria-current={activeId === section.id ? 'location' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <PixelIcon name={sectionIcons[section.id]} size={32} className={styles.icon} />
                    <span className={styles.label}>{section.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className={styles.controls}>
            <DisplayControls />
          </div>
        </div>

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
          <span className={styles.label}>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>
      </div>
    </header>
  )
}
