import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { nodeCode } from '../../content/cyberpunk'
import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { sections } from '../../content/sections'
import { currentNode, nodeStates, syncLabel } from '../../lib/syncNodes'
import { CYBER_LANDSCAPE, CYBER_PHONE, useMedia } from '../../lib/useMedia'
import { useSectionGlitch } from '../../lib/useSectionGlitch'
import { useSectionSync } from '../../lib/useSectionSync'
import { DisplayControls } from '../DisplayControls/DisplayControls'
import { Icon } from '../Icon/Icon'
import styles from './NodeLine.module.css'

const sectionIds = sections.map((section) => section.id)
const { resume } = profile.links
const LOCK_MS = 440

/**
 * The Cyberpunk page's banner (shard reader v2 spec 5.1, V1, V2): a node line on
 * the right edge with six section nodes, a progress fill, the Résumé and Email
 * actions docked under it, the sync readout, and the display controls.
 * Under 56rem, or when the screen is under 30rem tall (also what 400% zoom
 * becomes), it is a top bar whose "Nodes" button drops the same panel down.
 * On a phone the bar names the current section and the sync instead of Clive, whose name moves into the menu.
 * Cyberpunk only; Pixel keeps SiteHeader.
 */
export function NodeLine() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const barRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  const readoutRef = useRef<HTMLParagraphElement>(null)
  const progressRef = useRef(0)
  const phone = useMedia(`${CYBER_PHONE}, ${CYBER_LANDSCAPE}`)

  // Progress goes straight to the DOM (a CSS variable and the readout text), so scrolling never re-renders.
  const { activeId, atTop } = useSectionSync(sectionIds, (progress) => {
    progressRef.current = progress
    rootRef.current?.style.setProperty('--cp-progress', String(progress))
    if (readoutRef.current) readoutRef.current.textContent = syncLabel(progress)
  })
  // The hook sets the glitch attributes itself; the tracker reacts here: the active node locks, the readout jitters (spec 7.3).
  useSectionGlitch(activeId, atTop, (id) => {
    const node = rootRef.current?.querySelector<HTMLElement>(`[data-node="${id}"][aria-current]`)
    if (node) {
      node.removeAttribute('data-lock')
      node.setAttribute('data-lock', '')
      window.setTimeout(() => node.removeAttribute('data-lock'), LOCK_MS)
    }
    // Written to the DOM, never state; the next scroll write replaces the text.
    const readout = readoutRef.current
    if (!readout) return
    const pct = Math.round(progressRef.current * 100)
    for (let i = 0; i < 3; i++) {
      window.setTimeout(() => {
        readout.textContent = syncLabel(Math.min(Math.max(pct + (i % 2 ? -1 : 1), 0), 100) / 100)
      }, i * 60)
    }
    window.setTimeout(() => {
      readout.textContent = syncLabel(progressRef.current)
    }, 180)
  })
  const current = currentNode(activeId, atTop)
  const states = nodeStates(sectionIds, current)
  const at = sections.findIndex((section) => section.id === current)

  // Escape closes the Nodes menu and returns focus to its button; a press outside the bar and panel
  // (the scrim included) closes it too.
  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        openerRef.current?.focus()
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

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    openerRef.current = event.currentTarget
    setMenuOpen((open) => !open)
  }

  // Focus moving out of the banner (Tab past the last control) closes the menu, so it never hides the focused element.
  function onBlur(event: FocusEvent<HTMLElement>) {
    const next = event.relatedTarget
    if (menuOpen && next instanceof Node && !event.currentTarget.contains(next)) setMenuOpen(false)
  }

  return (
    <header ref={rootRef} className={styles.root} onBlur={onBlur}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>

      {/* The top bar (under 56rem or 30rem tall): the name and the Nodes button. */}
      <div ref={barRef} className={styles.bar}>
        {phone ? (
          <button type="button" className={styles.where} aria-expanded={menuOpen} aria-controls={menuId} data-where onClick={toggle}>
            <span className={styles.whereName}>{sections[at]?.label ?? profile.name}</span>
            <span className="visually-hidden">, sections menu</span>
            <span className={styles.whereSync} aria-hidden="true">
              {at >= 0 && `${nodeCode(at)} `}
              <span ref={readoutRef} data-sync>
                {syncLabel(0)}
              </span>
            </span>
          </button>
        ) : (
          <a className={styles.name} href="#top">
            {profile.name}
          </a>
        )}
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={toggle}
        >
          {menuOpen ? 'Close' : 'Nodes'}
        </button>
      </div>

      {/* In the top bar: dims the page behind the open menu; a press on it closes the menu. */}
      {menuOpen && <div className={styles.scrim} data-scrim aria-hidden="true" />}

      <div ref={panelRef} id={menuId} className={styles.panel} data-open={menuOpen}>
        {phone && (
          <a className={styles.name} href="#top" onClick={() => setMenuOpen(false)}>
            {profile.name}
          </a>
        )}
        <div className={styles.line} data-node-line>
          <nav aria-label="Sections" className={styles.nav}>
            <span className={styles.track} aria-hidden="true" />
            <span className={styles.fill} data-fill aria-hidden="true" />
            <ol role="list" className={styles.nodes}>
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    className={styles.node}
                    data-cp-chamfer
                    href={`#${section.id}`}
                    data-node={section.id}
                    data-state={states[index]}
                    aria-current={section.id === current ? 'location' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className={styles.label} data-label>
                      <span className={styles.code} aria-hidden="true">
                        {nodeCode(index)}
                      </span>
                      <span className={styles.cyber}>{section.cyber}</span>
                      <span className="visually-hidden"> (</span>
                      <span className={styles.plain}>{section.label}</span>
                      <span className="visually-hidden">)</span>
                    </span>
                    <span className={styles.dot} aria-hidden="true">
                      <i />
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* V2: one click away from anywhere. The words show on hover and focus, and always in the top bar. */}
          <div className={styles.quick}>
            <a
              className={styles.action}
              href={resume.href || '#resume'}
              download={Boolean(resume.href) || undefined}
              data-quick="resume"
            >
              <Icon name="down" />
              <span className={styles.tip} data-label>
                Résumé
              </span>
            </a>
            {email && (
              <a className={`${styles.action} ${styles.mail}`} href={`mailto:${email}`} data-quick="email">
                <Icon name="mail" />
                <span className={styles.tip} data-label>
                  Email
                </span>
              </a>
            )}
          </div>

          {/* On a phone the bar carries the sync. */}
          {!phone && (
            <div className={styles.sync} aria-hidden="true">
              <p ref={readoutRef} className={styles.readout} data-sync>
                {syncLabel(0)}
              </p>
              <span className={styles.meter} />
              <span className={styles.pips}>
                {states.map((state, index) => (
                  <i key={sectionIds[index]} data-state={state} />
                ))}
              </span>
            </div>
          )}
        </div>

        <div className={styles.controls}>
          <DisplayControls />
        </div>
      </div>
    </header>
  )
}
