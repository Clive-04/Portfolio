import { useEffect, useId, useRef, useState, type FocusEvent } from 'react'
import { nodeCode } from '../../content/cyberpunk'
import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { sections } from '../../content/sections'
import { currentNode, nodeStates, syncLabel } from '../../lib/syncNodes'
import { useSectionSync } from '../../lib/useSectionSync'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { DisplayControls } from '../DisplayControls/DisplayControls'
import { IdentityCard } from '../IdentityCard/IdentityCard'
import styles from './ReaderRail.module.css'

const sectionIds = sections.map((section) => section.id)
const { resume } = profile.links

/**
 * The Cyberpunk page's banner (the Shard Reader rail, spec
 * docs/superpowers/specs/2026-11-29-cyberpunk-shard-reader-design.md, SR2, SR3, 5.3).
 *
 * From 56rem it is a sticky column beside the page: the identity card, the Résumé
 * and Email actions, the section nodes, the sync readout, and the display
 * controls. Below 56rem it is a sticky strip whose "Nodes" button shows the
 * same panel. Cyberpunk only; Pixel keeps SiteHeader.
 */
export function ReaderRail() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLElement>(null)
  const readoutRef = useRef<HTMLParagraphElement>(null)

  // Progress goes straight to the DOM (a CSS variable and the readout text), so scrolling never re-renders.
  const { activeId, atTop } = useSectionSync(sectionIds, (progress) => {
    railRef.current?.style.setProperty('--sync', String(progress))
    if (readoutRef.current) readoutRef.current.textContent = syncLabel(progress)
  })
  const current = currentNode(activeId, atTop)
  const states = nodeStates(sectionIds, current)

  // Escape closes the Nodes menu and returns focus to its button; a press outside the bar and panel
  // (the scrim included) closes it too.
  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (!barRef.current?.contains(target) && !panelRef.current?.contains(target)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  // Focus moving out of the banner (Tab past the last control) closes the menu, so it never hides the focused element.
  function onBlur(event: FocusEvent<HTMLElement>) {
    const next = event.relatedTarget
    if (menuOpen && next instanceof Node && !event.currentTarget.contains(next)) setMenuOpen(false)
  }

  return (
    <header ref={railRef} className={styles.rail} onBlur={onBlur}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <div ref={barRef} className={styles.bar}>
        <a className={styles.name} href="#top">
          {profile.name}
        </a>
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'Close' : 'Nodes'}
        </button>
      </div>

      {/* The rail card: where the gate's dive lands from 64rem (spec 5.2, SR9). */}
      <div className={styles.card} data-rail-card>
        <IdentityCard variant="rail" name={<p className={styles.cardName}>{profile.name}</p>} />
      </div>

      {/* Below 56rem: dims the page behind the open menu; a press on it closes the menu. */}
      {menuOpen && <div className={styles.scrim} data-scrim aria-hidden="true" />}

      <div ref={panelRef} id={menuId} className={styles.panel} data-open={menuOpen}>
        <div className={styles.actions}>
          <ButtonLink href={resume.href || '#resume'} variant="secondary" size="sm" icon="down" download={Boolean(resume.href)}>
            Résumé
          </ButtonLink>
          {email && (
            <ButtonLink href={`mailto:${email}`} size="sm" icon="mail">
              Email
            </ButtonLink>
          )}
        </div>

        <nav aria-label="Sections">
          <ol role="list" className={styles.nodes}>
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  className={styles.node}
                  href={`#${section.id}`}
                  data-node={section.id}
                  data-state={states[index]}
                  aria-current={section.id === current ? 'location' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className={styles.nodeCode} aria-hidden="true">
                    {nodeCode(index)}
                  </span>
                  <span className={styles.nodeCyber}>{section.cyber}</span>
                  <span className="visually-hidden"> (</span>
                  <span className={styles.nodePlain}>{section.label}</span>
                  <span className="visually-hidden">)</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className={styles.sync} aria-hidden="true">
          <p ref={readoutRef} className={styles.readout} data-sync>
            {syncLabel(0)}
          </p>
          <span className={styles.meter} />
        </div>

        <DisplayControls />
      </div>
    </header>
  )
}
