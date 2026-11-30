import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { stats } from '../../content/derived'
import { profile } from '../../content/profile'
import { useManilaTime } from '../../lib/useManilaTime'
import { Shard } from '../Gate/Shard'
import { reconstruct } from './reconstruct'
import { usePointerTilt } from './usePointerTilt'
import styles from './IdentityCard.module.css'

interface IdentityCardProps {
  /**
   * `gate`: centered stack in the entry gate. `hero`: the Cyberpunk hero at the top of the page.
   * `rail`: the Shard Reader rail's card, where the gate's dive lands (no tilt, a static port with the shard seated).
   */
  variant: 'gate' | 'hero' | 'rail'
  /** The name: the page's h1 in the hero, plain text in the gate and the rail. */
  name: ReactNode
  /** Id for the role line (the gate dialog's aria-describedby). */
  roleId?: string
  /** Swing in and build the scanlines once (the gate's arrival). */
  materialize?: boolean
  /** When the arrival's text reconstruction starts, in ms after `materialize` turns on. */
  textDelay?: number
  /** Extra content under the name block (the hero's headline and buttons). */
  children?: ReactNode
}

/**
 * Clive's holographic identity card for the Cyberpunk design (stored as
 * `classic`): the cut-out photo as a cyan hologram with scanlines, a
 * wireframe frame and floor light, then name, role, and availability.
 * Shared by the entry gate, the hero, and the reader rail, so the gate's card
 * can re-form into the rail card (shard reader spec SR2, 5.2). Renders only in
 * Cyberpunk; Pixel never uses it.
 */
export function IdentityCard({ variant, name, roleId, materialize = false, textDelay = 500, children }: IdentityCardProps) {
  const tiltRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)
  usePointerTilt(tiltRef)

  // Arrival: the name, role, and status reconstruct in scan bands as the portrait swings in (spec §8.4).
  // A layout effect, so the lines are held hidden before the first paint.
  useLayoutEffect(() => {
    const block = nameRef.current
    if (!materialize || !block) return
    const controller = new AbortController()
    const lines = [...block.children].slice(0, 3) as HTMLElement[]
    void reconstruct(lines, { signal: controller.signal, delay: textDelay, host: block.closest('dialog') ?? undefined })
    // The gate's dive settles the arrival at once (a Dive pressed mid-arrival never moves half-built lines).
    const card = block.parentElement
    const settle = () => controller.abort()
    card?.addEventListener('identity:settle', settle)
    return () => {
      card?.removeEventListener('identity:settle', settle)
      controller.abort()
    }
  }, [materialize, textDelay])
  const photo = profile.hologram
  if (!photo) return null

  return (
    <div
      className={styles.card}
      data-variant={variant}
      data-materialize={materialize ? '' : undefined}
      // The gate's dive lands here (Gate.tsx looks for this attribute).
      data-dock-target={variant === 'rail' ? '' : undefined}
    >
      <div className={styles.portrait} data-identity-portrait>
        {/* No ref in the rail, so the tilt hook never runs there. */}
        <div ref={variant === 'rail' ? undefined : tiltRef} className={styles.tilt}>
          <div className={styles.swing}>
            <span className={styles.glow} data-holo="glow" aria-hidden="true" />
            <span className={styles.frame} data-holo="frame" aria-hidden="true" />
            {/* The frame powered up: the gate's dive lights it bottom to top (spec §8.2). */}
            <span className={styles.frameLit} data-holo="frame-lit" aria-hidden="true" />
            <img
              data-holo="photo"
              className={styles.photo}
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              decoding="async"
            />
            <span className={styles.scanlines} data-holo="scan" aria-hidden="true" />
            {variant === 'gate' && (
              // The shard port jutting out of the card's left side: a machined block with a slit cut to the shard,
              // folded flush at rest and extended when the dive starts (spec §9.5, §9.6). The element itself is a
              // point at the slit's center; the dive measures it and flies the shard inside its world.
              <span className={styles.sidePort} data-gate-socket data-state="idle" aria-hidden="true">
                <span className={styles.portMount} />
                <span className={styles.portGuides} data-gate-guides />
                <span className={styles.portWorld} data-gate-world>
                  <span className={styles.portHousing} data-gate-housing>
                    <span className={`${styles.hFace} ${styles.hTop}`} />
                    <span className={`${styles.hFace} ${styles.hBottom}`} />
                    <span className={styles.throat} />
                    <span className={styles.throatRoof} />
                    <span className={styles.throatFloor} />
                    <span className={styles.portEnd}>
                      <span className={`${styles.endPiece} ${styles.endTop}`} />
                      <span className={`${styles.endPiece} ${styles.endBottom}`} />
                      <span className={`${styles.endPiece} ${styles.endLeft}`} />
                      <span className={`${styles.endPiece} ${styles.endRight}`} />
                      <span className={styles.portSlot} data-gate-slot />
                      <span className={styles.portKey} />
                    </span>
                    <span className={`${styles.hFace} ${styles.hFront}`}>
                      <span className={styles.portLight} data-gate-light />
                    </span>
                  </span>
                </span>
                <span className={styles.portReadout} data-gate-readout aria-hidden="true" />
              </span>
            )}
            {variant === 'rail' && <RailPort />}
          </div>
        </div>
        <span className={styles.floor} data-holo="floor" aria-hidden="true" />
      </div>
      <div ref={nameRef} className={styles.nameBlock} data-identity-name>
        {name}
        <p id={roleId} className={styles.role} data-identity-part="role">
          {variant === 'rail' ? keepHyphenated(profile.title) : profile.title}
        </p>
        <p className={styles.status} data-identity-part="status">
          <span className={styles.statusDot} aria-hidden="true" />
          Open to internships
        </p>
        {children}
      </div>
      {/* Outside the name block: the dive treats every child of it as a line. */}
      {variant === 'rail' && <RailFacts />}
    </div>
  )
}

/** Keeps each hyphenated word on one line (the narrow rail would break "front-end" at its hyphen). */
function keepHyphenated(text: string) {
  return text.split(/(\S*-\S*)/).map((part, index) =>
    index % 2 ? (
      <span key={index} className={styles.nowrap}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/**
 * The rail card's port: the gate's side port, extended and locked, with the
 * shard seated in it as the dive leaves it. Static and decorative, with none
 * of the gate's hooks, so the dive never finds it.
 */
function RailPort() {
  return (
    <span className={styles.sidePort} data-rail-port data-state="locked" aria-hidden="true">
      <span className={styles.portMount} />
      <span className={styles.portWorld}>
        <span className={styles.portHousing}>
          <span className={`${styles.hFace} ${styles.hTop}`} />
          <span className={`${styles.hFace} ${styles.hBottom}`} />
          <span className={styles.throat} />
          <span className={styles.throatRoof} />
          <span className={styles.throatFloor} />
          <span className={styles.portEnd}>
            <span className={`${styles.endPiece} ${styles.endTop}`} />
            <span className={`${styles.endPiece} ${styles.endBottom}`} />
            <span className={`${styles.endPiece} ${styles.endLeft}`} />
            <span className={`${styles.endPiece} ${styles.endRight}`} />
            <span className={styles.portSlot} />
            <span className={styles.portKey} />
          </span>
          <span className={`${styles.hFace} ${styles.hFront}`}>
            <span className={styles.portLight} />
          </span>
        </span>
        <Shard className={styles.seatedShard} gateHook={false} />
      </span>
    </span>
  )
}

/** Location, local time, and the key numbers, under the rail card's name block. */
function RailFacts() {
  const time = useManilaTime()
  return (
    <div className={styles.facts} data-rail-facts>
      <p className={styles.location}>
        Manila · <span className={styles.time}>{time || '—'}</span> local time
      </p>
      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
