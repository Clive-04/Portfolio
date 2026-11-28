import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { profile } from '../../content/profile'
import { getSessionStorage, markGateSeen, readGateSeen, shouldShowGate } from '../../lib/gate'
import { usePreferences } from '../../lib/usePreferences'
import { IdentityCard } from '../IdentityCard/IdentityCard'
import styles from './Gate.module.css'

type CloseReason = 'dive' | 'skip' | 'pixel'
type Phase = 'closed' | 'open' | 'closing'

/** The fade the gate uses to leave (matches `.dialog[data-phase="closing"]` in Gate.module.css). */
const FADE_MS = 200

const root = () => document.documentElement

function gateAllowed(): boolean {
  return shouldShowGate({ design: 'classic', seen: readGateSeen(getSessionStorage()), hash: window.location.hash })
}

/**
 * The Cyberpunk entry gate (design stored as `classic`): a full-screen modal
 * showing Clive's holographic profile, with "Dive into the net" and
 * "Skip intro". It opens once per browser session, on a Cyberpunk page load
 * or right after switching from Pixel. Pixel never renders any of it.
 * Spec: docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md, 5.1–5.5.
 */
export function Gate() {
  const { design, setDesign } = usePreferences()
  const [phase, setPhase] = useState<Phase>('closed')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const diveRef = useRef<HTMLButtonElement>(null)
  /** Where focus goes back to on close: the control that opened the gate, if any. */
  const returnTo = useRef<HTMLElement | null>(null)
  const previousDesign = useRef(design)
  const fadeTimer = useRef(0)

  // Page load: theme-init.js already covered the page (data-gate="pending").
  useEffect(() => {
    if (root().dataset.gate !== 'pending') return
    if (design === 'classic' && gateAllowed()) {
      returnTo.current = null
      setPhase('open')
    } else {
      delete root().dataset.gate
    }
    // Runs once, for the load only; switches are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Switching Pixel → Cyberpunk opens the gate if it has not been seen this session.
  useEffect(() => {
    const before = previousDesign.current
    previousDesign.current = design
    if (before === design || design !== 'classic' || !gateAllowed()) return
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPhase('open')
  }, [design])

  // Show the dialog once it is in the DOM, then put focus on "Dive into the net".
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (phase !== 'open' || !dialog || dialog.open) return
    dialog.showModal()
    root().dataset.gate = 'open'
    diveRef.current?.focus()
  }, [phase])

  useEffect(() => () => window.clearTimeout(fadeTimer.current), [])

  const finish = useCallback(() => {
    dialogRef.current?.close()
    delete root().dataset.gate
    setPhase('closed')
    const target = returnTo.current
    returnTo.current = null
    if (target?.isConnected) target.focus({ preventScroll: true })
    else document.getElementById('main')?.focus({ preventScroll: true })
  }, [])

  const closeGate = useCallback(
    (reason: CloseReason) => {
      if (phase !== 'open') return
      markGateSeen(getSessionStorage())
      if (reason === 'pixel') {
        // Pixel's tokens replace Cyberpunk's at once, so there is nothing to fade: close now.
        finish()
        setDesign('pixel')
        return
      }
      setPhase('closing')
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      fadeTimer.current = window.setTimeout(finish, reduced ? 0 : FADE_MS)
    },
    [phase, finish, setDesign],
  )

  if (phase === 'closed') return null

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-phase={phase}
      aria-labelledby="gate-name"
      aria-describedby="gate-role"
      onClose={() => {
        // A close we did not start (for example the browser's own close request): clean up the same way.
        if (root().dataset.gate !== 'open') return
        markGateSeen(getSessionStorage())
        finish()
      }}
      onCancel={(event) => {
        // Esc means "skip": close through the same path so the gate is marked seen and focus is restored.
        event.preventDefault()
        closeGate('skip')
      }}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <p className={styles.tag} aria-hidden="true">
            {CYBER_PROFILE_TAG}
          </p>
          <button type="button" className={styles.ghost} onClick={() => closeGate('pixel')}>
            Switch to Pixel
          </button>
        </header>

        <div className={styles.stage}>
          <IdentityCard
            variant="gate"
            materialize
            roleId="gate-role"
            name={
              <p id="gate-name" className={styles.name}>
                {profile.name}
              </p>
            }
          />
          <span className={styles.socket} data-gate-socket aria-hidden="true" />
        </div>

        <div className={styles.actions}>
          <button ref={diveRef} type="button" className={styles.dive} onClick={() => closeGate('dive')}>
            <span className={styles.diamond} aria-hidden="true" />
            Dive into the net
          </button>
          <button type="button" className={styles.skip} onClick={() => closeGate('skip')}>
            Skip intro
          </button>
        </div>
      </div>
    </dialog>
  )
}
