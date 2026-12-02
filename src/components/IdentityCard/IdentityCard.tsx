import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { profile } from '../../content/profile'
import { reconstruct } from './reconstruct'
import { usePointerTilt } from './usePointerTilt'
import styles from './IdentityCard.module.css'

interface IdentityCardProps {
  /**
   * `gate`: centered stack in the entry gate. `hero`: the Cyberpunk hero at the top of the page.
   */
  variant: 'gate' | 'hero'
  /** The name: the page's h1 in the hero, plain text in the gate. */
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
      // The gate's dive lands on the hero card (Gate.tsx looks for this attribute).
      data-dock-target={variant === 'hero' ? '' : undefined}
    >
      <div className={styles.portrait} data-identity-portrait>
        <div ref={tiltRef} className={styles.tilt}>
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
          </div>
        </div>
        <span className={styles.floor} data-holo="floor" aria-hidden="true" />
      </div>
      <div ref={nameRef} className={styles.nameBlock} data-identity-name>
        {name}
        <p id={roleId} className={styles.role} data-identity-part="role">
          {profile.title}
        </p>
        <p className={styles.status} data-identity-part="status">
          <span className={styles.statusDot} aria-hidden="true" />
          Open to internships
        </p>
        {children}
      </div>
    </div>
  )
}
