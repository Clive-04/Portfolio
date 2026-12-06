import { useEffect, useRef, useState } from 'react'
import { CYBER_PROFILE_TAG } from '../../content/cyberpunk'
import { cpHooks } from '../../lib/cpHooks'
import { decodeFrame } from '../../lib/decode'
import { jumpTo } from '../../lib/sectionStack'
import { GLITCH_CUT_EVENT, requestGlitchCut } from '../../lib/useGlitchDeck'
import { usePreferences } from '../../lib/usePreferences'
import { Shard } from '../Gate/Shard'
import { HERO_DIVE_MS, heroDivePlan, type HeroDiveStage } from './heroDive'
import styles from './HeroIntro.module.css'

interface HeroIntroProps {
  name: string
  /** Set by SectionStack from its position in the page (1 = Window 0 hero). */
  order?: number
}

const STILL = '(prefers-reduced-motion: reduce), (forced-colors: active)'
const SOCKET_OPEN_TEXT = 'SOCKET // OPEN'
const SOCKET_LOCKED_TEXT = 'SYNC_OK // NODE_01'

/**
 * Cyberpunk Hero Intro (`#top`, Window 0 before Node 01 Identity):
 * Minimalist fixed-viewport bay showing ONLY Clive's display name and the
 * "Dive into the net" CTA (with the 3D Shard in its recessed port)—zero photo.
 * Clicking "Dive into the net" morphs the name into a Neural Socket housing,
 * flies & rotates the 3D Shard so its brass contacts plug straight into the
 * socket slit, locks it with sparks and an expanding shockwave, and glitch-cuts
 * into Node 01 (`#about`).
 */
export function HeroIntro({ name, order = 1 }: HeroIntroProps) {
  const { design } = usePreferences()
  const [stage, setStage] = useState<HeroDiveStage>('idle')
  const [readout, setReadout] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const stageRef = useRef<HTMLDivElement>(null)
  const portRef = useRef<HTMLSpanElement>(null)
  const slitRef = useRef<HTMLDivElement>(null)
  const flightRef = useRef<HTMLSpanElement>(null)
  const timersRef = useRef<number[]>([])
  const rafRef = useRef(0)
  const animsRef = useRef<Animation[]>([])
  const activeRunRef = useRef(false)
  const ownCutRef = useRef(false)

  const clearRun = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    animsRef.current.forEach((a) => a.cancel())
    animsRef.current = []
    activeRunRef.current = false
  }

  const resetHero = () => {
    clearRun()
    setStage('idle')
    setReadout('')
    setStatusNote('')
  }

  const schedule = (ms: number, fn: () => void) => {
    timersRef.current.push(window.setTimeout(fn, ms))
  }

  const decodeReadout = (targetText: string, ms: number) => {
    cancelAnimationFrame(rafRef.current)
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setReadout(decodeFrame(targetText, t))
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
      else setReadout(targetText)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => clearRun(), [])

  // Cancel any in-progress dive immediately if the visitor navigates away or scrolls past `#top`.
  useEffect(() => {
    function abortIfRunning() {
      if (!activeRunRef.current || ownCutRef.current) return
      resetHero()
    }
    function onScroll() {
      if (!activeRunRef.current || ownCutRef.current) return
      if (window.scrollY > window.innerHeight * 0.25) resetHero()
    }
    function onAnchorClick(event: MouseEvent) {
      if (!activeRunRef.current || ownCutRef.current) return
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
      if (link) resetHero()
    }
    window.addEventListener('hashchange', abortIfRunning)
    window.addEventListener('popstate', abortIfRunning)
    window.addEventListener(GLITCH_CUT_EVENT, abortIfRunning)
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('click', onAnchorClick, true)
    return () => {
      window.removeEventListener('hashchange', abortIfRunning)
      window.removeEventListener('popstate', abortIfRunning)
      window.removeEventListener(GLITCH_CUT_EVENT, abortIfRunning)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('click', onAnchorClick, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function transitionToNode01(reduced: boolean) {
    // Guard against hijacking if the visitor already scrolled away from `#top`.
    if (window.scrollY > window.innerHeight * 0.35) {
      resetHero()
      return
    }
    setStatusNote('Connected to Node 01: Identity.')
    ownCutRef.current = true
    const handled = !reduced && requestGlitchCut('about', true)
    ownCutRef.current = false
    if (handled) {
      // Reset hero cleanly once the glitch curtain has swapped to Node 01.
      schedule(460, resetHero)
      return
    }
    if (!jumpTo('about', { focus: true, instant: true })) {
      const target = document.getElementById('about')
      if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      }
    }
    resetHero()
  }

  function launchShardFlight() {
    const host = stageRef.current
    const port = portRef.current
    const slit = slitRef.current
    const flight = flightRef.current
    if (!host || !port || !slit || !flight) return

    const hostRect = host.getBoundingClientRect()
    const fromRect = port.getBoundingClientRect()
    const toRect = slit.getBoundingClientRect()

    const fromX = fromRect.left + fromRect.width / 2 - hostRect.left
    const fromY = fromRect.top + fromRect.height / 2 - hostRect.top
    const toX = toRect.left + toRect.width / 2 - hostRect.left
    const toY = toRect.top + toRect.height / 2 - hostRect.top

    // Shard starts horizontal in the button (`rotateZ(-90deg)`) and quarter-turns to `-180deg`
    // so its brass contact fingers point straight UP into the Neural Socket's brass pins.
    const pose = (x: number, y: number, rz: number, rx = 0, scale = 1) =>
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px) translate(-50%, -50%) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${scale})`

    const approachY = toY + 42
    const midX = (fromX + toX) / 2
    const midY = (fromY + approachY) / 2 - 12

    // Beat A: Eject from button port, quarter-turn contacts-up, and align beneath the socket slit.
    const fly = flight.animate(
      [
        { transform: pose(fromX, fromY, -90, 0, 1), opacity: 1 },
        { transform: pose(fromX, fromY - 14, -110, -22, 1.12), opacity: 1, offset: 0.25 },
        { transform: pose(midX, midY, -155, -16, 1.08), opacity: 1, offset: 0.62 },
        { transform: pose(toX, approachY, -180, 0, 1), opacity: 1 },
      ],
      { duration: HERO_DIVE_MS.flight, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
    )
    animsRef.current.push(fly)

    const sheen = flight.querySelector<HTMLElement>('[data-shard-sheen]')
    if (sheen) {
      const glint = sheen.animate(
        [{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }],
        { duration: HERO_DIVE_MS.flight, easing: 'ease-in-out' },
      )
      animsRef.current.push(glint)
    }

    // Beat B: Mechanical two-step upward insertion into the socket slit (detent -> click recoil).
    const seat = flight.animate(
      [
        { transform: pose(toX, approachY, -180, 0, 1), opacity: 1 },
        { transform: pose(toX, toY + 18, -180, 0, 1), opacity: 1, offset: 0.45 },
        { transform: pose(toX, toY + 18, -180, 0, 1), opacity: 1, offset: 0.62 },
        { transform: pose(toX, toY + 2, -180, 0, 0.98), opacity: 1, offset: 0.88 },
        { transform: pose(toX, toY + 5, -180, 0, 0.98), opacity: 1 },
      ],
      {
        duration: HERO_DIVE_MS.seat,
        delay: HERO_DIVE_MS.flight,
        easing: 'cubic-bezier(0.1, 0.75, 0.2, 1)',
        fill: 'forwards',
      },
    )
    animsRef.current.push(seat)
  }

  function handleDive() {
    if (activeRunRef.current) return
    clearRun()
    activeRunRef.current = true
    const reduced = window.matchMedia(STILL).matches
    const plan = heroDivePlan(reduced)

    setStatusNote(reduced ? 'Linking Node 01: Identity.' : 'Transforming identity header into neural socket and connecting shard.')

    for (const beat of plan) {
      schedule(beat.at, () => {
        setStage(beat.stage)
        if (beat.stage === 'open') {
          decodeReadout(SOCKET_OPEN_TEXT, 140)
        } else if (beat.stage === 'flight') {
          launchShardFlight()
        } else if (beat.stage === 'locked') {
          if (reduced) setReadout(SOCKET_LOCKED_TEXT)
          else decodeReadout(SOCKET_LOCKED_TEXT, 180)
        } else if (beat.stage === 'cut') {
          transitionToNode01(reduced)
        }
      })
    }
  }

  const diving = stage !== 'idle'
  const showSocket = stage === 'socket' || stage === 'open' || stage === 'flight' || stage === 'seat' || stage === 'locked' || stage === 'cut'
  const shardFlying = stage === 'flight' || stage === 'seat' || stage === 'locked' || stage === 'cut'

  return (
    <section
      id="top"
      className={styles.hero}
      data-scene="top"
      data-window={order}
      data-hero-stage={stage}
      aria-label="Intro"
    >
      <div className={styles.gridBackdrop} aria-hidden="true">
        <span className={`${styles.reticle} ${styles.tl}`} />
        <span className={`${styles.reticle} ${styles.tr}`} />
        <span className={`${styles.reticle} ${styles.bl}`} />
        <span className={`${styles.reticle} ${styles.br}`} />
      </div>

      <div ref={stageRef} className={styles.stage}>
        <p className={styles.tag} aria-hidden="true">
          {CYBER_PROFILE_TAG}
        </p>

        {/* Focal Morph Bay: Clive's Name transforms in place into the Neural Socket Housing */}
        <div className={styles.morphBay} data-morph-bay>
          <div className={styles.nameWrap} data-hidden={showSocket ? '' : undefined}>
            <span className={styles.busTrace} aria-hidden="true" />
            <div className={styles.nameBox}>
              <h1 className={styles.name}>
                <span className={styles.nameMain}>{name}</span>
              </h1>
              <span className={styles.nameTop} aria-hidden="true">{name}</span>
              <span className={styles.nameBot} aria-hidden="true">{name}</span>
            </div>
            <span className={styles.busTrace} aria-hidden="true" />
          </div>

          <div
            className={styles.socketWrap}
            data-visible={showSocket ? '' : undefined}
            data-socket-state={stage}
            aria-hidden="true"
          >
            {/* Unclipped relative host so sparks, shockwave, and front shroud cap layer cleanly around the flying shard */}
            <div className={styles.socketStage}>
              <div className={styles.socketHousing}>
                <span className={styles.socketPin} />
                <span className={styles.socketPin} />
                <span className={styles.socketPin} />
                <span className={styles.socketPin} />

                <span className={styles.guideLeft}>›</span>
                <div ref={slitRef} className={styles.slit} data-hero-slit>
                  <span className={styles.slitGlow} />
                  <span className={styles.slitPins} />
                </div>
                <span className={styles.guideRight}>‹</span>
              </div>

              <span className={styles.shroudCap} data-locked={stage === 'locked' || stage === 'cut' ? '' : undefined} />

              {stage === 'locked' || stage === 'cut' ? (
                <>
                  <span className={styles.sparks}>
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className={styles.shockwave} />
                </>
              ) : null}
            </div>

            <p className={styles.socketReadout}>
              {readout || '\u00a0'}
            </p>
          </div>
        </div>

        {/* Dedicated 3D Shard Flight Layer (z-index: 4, behind .shroudCap at z-index: 6) */}
        <span
          ref={flightRef}
          className={styles.flightShard}
          data-flying={shardFlying ? '' : undefined}
          data-locked={stage === 'locked' || stage === 'cut' ? '' : undefined}
          aria-hidden="true"
        >
          <Shard />
        </span>

        {/* Dive Action Bay */}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.diveBtn}
            aria-disabled={diving || undefined}
            data-port-empty={shardFlying ? '' : undefined}
            onClick={handleDive}
            {...cpHooks(design, 'dive')}
          >
            <span className={styles.divePlate} aria-hidden="true" />
            <span ref={portRef} className={styles.port} data-hero-port aria-hidden="true">
              <Shard className={styles.portShard} />
            </span>
            <span className={styles.diveLabel}>
              {shardFlying ? 'Linking node 01…' : 'Dive into the net'}
            </span>
          </button>

          <p className={styles.whisper} aria-hidden="true">
            {shardFlying ? 'PORT_00 // EMPTY' : 'PORT_00 // READY'}
          </p>
        </div>

        <p className="visually-hidden" aria-live="polite">
          {statusNote}
        </p>
      </div>

      {/* SectionStack recede veil */}
      <span data-stack-veil aria-hidden="true" />
    </section>
  )
}
