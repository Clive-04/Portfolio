import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { profile } from '../../content/profile'
import { cpHooks } from '../../lib/cpHooks'
import { canDock, getSessionStorage, markGateSeen, readGateSeen, shouldShowGate } from '../../lib/gate'
import { settleWithin } from '../../lib/settle'
import { holdPlace } from '../../lib/switchPlace'
import { usePreferences } from '../../lib/usePreferences'
import { IdentityCard } from '../IdentityCard/IdentityCard'
import { runDive } from './dive'
import styles from './Gate.module.css'
import { Shard } from './Shard'

type CloseReason = 'dive' | 'skip' | 'pixel'
type Phase = 'closed' | 'open' | 'diving' | 'closing'

/** The fade the gate uses to leave (matches `.dialog[data-phase="closing"]` in Gate.module.css). */
const FADE_MS = 200
/** The longest the gate waits for the photo and display font before arriving anyway (spec §9, A1). */
const READY_MAX_MS = 2500
/** The card's text reconstructs once the portrait has landed (spec §9, A2). */
const TEXT_DELAY_MS = 1300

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
  /** False while the gate boots: the photo and display font are still loading, so nothing arrives over an empty frame. */
  const [ready, setReady] = useState(false)
  const readyRef = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const diveRef = useRef<HTMLButtonElement>(null)
  /** Where focus goes back to on close: the control that opened the gate, if any. */
  const returnTo = useRef<HTMLElement | null>(null)
  const previousDesign = useRef(design)
  const fadeTimer = useRef(0)
  const skipRef = useRef<HTMLButtonElement>(null)
  const shardRef = useRef<HTMLSpanElement>(null)
  /** Stops a dive in progress (Skip, Esc, Switch to Pixel, or unmount). */
  const diveAbort = useRef<AbortController | null>(null)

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

  // Boot: hold the arrival until the photo is decoded and the display font is loaded, at most READY_MAX_MS.
  useEffect(() => {
    if (phase === 'closed') {
      readyRef.current = false
      setReady(false)
      return
    }
    if (phase !== 'open' || readyRef.current) return
    let live = true
    const img = dialogRef.current?.querySelector<HTMLImageElement>('[data-identity-portrait] img')
    const waits: Promise<unknown>[] = []
    if (img) waits.push(img.decode())
    if (document.fonts?.load) waits.push(document.fonts.load('800 1em "Chakra Petch UI"'))
    void settleWithin(waits, READY_MAX_MS).then(() => {
      if (!live) return
      readyRef.current = true
      setReady(true)
    })
    return () => {
      live = false
    }
  }, [phase])

  useEffect(
    () => () => {
      window.clearTimeout(fadeTimer.current)
      diveAbort.current?.abort()
    },
    [],
  )

  /** `restoreFocus` is false when switching to Pixel: that page replaces this one, and restorePlace focuses its design button. */
  const finish = useCallback((restoreFocus = true) => {
    dialogRef.current?.close()
    delete root().dataset.gate
    setPhase('closed')
    const target = returnTo.current
    returnTo.current = null
    if (!restoreFocus) return
    if (target?.isConnected) target.focus({ preventScroll: true })
    else document.getElementById('main')?.focus({ preventScroll: true })
  }, [])

  /** Neural insertion and handoff onto the hero card (or a release in place when not at the top, or below 64rem), per spec §8.2 and v2 §5.1. */
  const dive = useCallback(() => {
    // A ref, not `phase`: two clicks in one tick both see phase "open" before React re-renders.
    if (diveAbort.current) return
    const dialog = dialogRef.current
    const portrait = dialog?.querySelector<HTMLImageElement>('[data-identity-portrait] img')
    const nameFrom = dialog?.querySelector<HTMLElement>('[data-identity-name]')
    const socket = dialog?.querySelector<HTMLElement>('[data-gate-socket]')
    if (!dialog || !portrait || !nameFrom) return finish()
    const controller = new AbortController()
    diveAbort.current = controller
    // The Dive button is now disabled, so keep focus inside the gate on the control that can still stop it.
    skipRef.current?.focus({ preventScroll: true })
    void runDive({
      portrait,
      // The hero card (its own attribute, so the gate dialog's copies never match).
      dockPortrait: document.querySelector<HTMLElement>('[data-dock-target] [data-identity-portrait]'),
      nameFrom,
      nameTo: document.querySelector<HTMLElement>('[data-dock-target] [data-identity-name]'),
      // Dock only at the top of the page and from 64rem (a media query, not a measured width, so the line holds at any zoom); a deep link or restored scroll releases in place.
      canDock: canDock(!!window.matchMedia?.('(min-width: 64rem)').matches, window.scrollY),
      shard: shardRef.current && socket ? { el: shardRef.current, socket } : null,
      // Reduced motion, Windows High Contrast (an opaque sheet the particles can't show through), and a Dive
      // pressed while the gate is still booting (nothing has arrived to dissolve) get the plain fade.
      reducedMotion: !readyRef.current || !!window.matchMedia?.('(prefers-reduced-motion: reduce), (forced-colors: active)').matches,
      signal: controller.signal,
      // Synchronous, so the gate is gone in the same frame its last visible pieces are removed.
      close: () => flushSync(finish),
    }).finally(() => {
      if (diveAbort.current === controller) diveAbort.current = null
    })
  }, [finish])

  const closeGate = useCallback(
    (reason: CloseReason) => {
      if (phase === 'diving' && reason !== 'dive') {
        // Skip, Esc, or Switch to Pixel mid-dive: stop the animation and close at once.
        diveAbort.current?.abort()
        if (reason === 'pixel') holdPlace(null, true)
        finish(reason !== 'pixel')
        if (reason === 'pixel') setDesign('pixel')
        return
      }
      if (phase !== 'open') return
      markGateSeen(getSessionStorage())
      if (reason === 'dive') {
        setPhase('diving')
        dive()
        return
      }
      if (reason === 'pixel') {
        // Pixel's tokens replace Cyberpunk's at once, so there is nothing to fade: close now.
        holdPlace(null, true)
        finish(false)
        setDesign('pixel')
        return
      }
      setPhase('closing')
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      fadeTimer.current = window.setTimeout(finish, reduced ? 0 : FADE_MS)
    },
    [phase, finish, setDesign, dive],
  )

  if (phase === 'closed') return null

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-phase={phase}
      data-booting={ready ? undefined : ''}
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
      {/* The gate's backdrop; the dive opens it from the card outward to reveal the page (spec §8.2). */}
      <div className={styles.veil} data-gate-veil aria-hidden="true" />
      <div className={styles.inner}>
        <header className={styles.header}>
          <p className={styles.tag} aria-hidden="true">
            {CYBER_PROFILE_TAG}
          </p>
          <button type="button" className={styles.ghost} onClick={() => closeGate('pixel')} {...cpHooks(design, 'control')}>
            Switch to Pixel
          </button>
        </header>

        {/* Shown only while booting; decorative (the dialog is labelled by the name). */}
        <p className={styles.boot} data-gate-boot aria-hidden="true">
          Establishing link…
        </p>
        <div className={styles.stage} data-gate-stage>
          <IdentityCard
            variant="gate"
            materialize={ready}
            textDelay={TEXT_DELAY_MS}
            roleId="gate-role"
            name={
              <p id="gate-name" className={styles.name}>
                {profile.name}
              </p>
            }
          />
        </div>

        <div className={styles.actions} data-gate-controls>
          <button
            ref={diveRef}
            type="button"
            className={styles.dive}
            disabled={phase !== 'open'}
            onClick={() => closeGate('dive')}
            // Brackets only (interactions spec I11): no layers, press-drop, magnet, or decode,
            // since the dive measures the port inside this button.
            {...cpHooks(design, 'dive')}
          >
            {/* The shard rides in the button's port until the dive ejects it (spec §9.4). */}
            <span className={styles.port} data-gate-port aria-hidden="true">
              <Shard ref={shardRef} className={styles.portShard} />
            </span>
            Dive into the net
          </button>
          <button ref={skipRef} type="button" className={styles.skip} onClick={() => closeGate('skip')} {...cpHooks(design, 'control')}>
            Skip intro
          </button>
        </div>
      </div>
    </dialog>
  )
}
