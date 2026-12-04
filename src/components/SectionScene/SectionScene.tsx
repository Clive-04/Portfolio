import { Children, cloneElement, useEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { scenes } from '../../content/scenes'
import type { SectionId } from '../../content/sections'
import styles from './SectionScene.module.css'

/** The photo drifts at most this far (px) from the pointer. */
const PARALLAX_MAX = 8
/** Every one must match for the drift to run; each is watched for changes. */
const QUERIES = ['(pointer: fine)', '(hover: hover)', '(prefers-reduced-motion: no-preference)']

interface SectionSceneProps {
  id: SectionId
  /** Load the photo at once (the hero's) instead of lazily. */
  eager?: boolean
  /** Its place in the stack of windows (1 = the hero), set by SectionStack from its position. */
  order?: number
  /** The `data-scene` name when it differs from `id` (the hero shares Identity's photo). */
  name?: string
  children: ReactNode
}

/**
 * A Cyberpunk section backdrop (shard reader v2 spec 5.2): a graded photo behind
 * the content, with CSS scanlines, fog and a dark scrim on top. All of it is
 * decorative (`aria-hidden`); the pointer drifts the photo by at most 8 px, never
 * for touch and never under reduced motion. Each scene is one window of the section stack
 * (spec V13): it sticks while the next rises over it.
 */
export function SectionScene({ id, eager = false, order = 0, name = id, children }: SectionSceneProps) {
  const scene = scenes[id]
  const root = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const box = root.current
    const img = photo.current
    if (!box || !img) return
    const media = QUERIES.map((q) => window.matchMedia(q))
    let enabled = media.every((m) => m.matches)
    let frame = 0
    let pending = { x: 0, y: 0 }

    function apply() {
      frame = 0
      img!.style.setProperty('--scene-x', `${pending.x.toFixed(2)}px`)
      img!.style.setProperty('--scene-y', `${pending.y.toFixed(2)}px`)
    }
    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      img!.style.removeProperty('--scene-x')
      img!.style.removeProperty('--scene-y')
    }
    function onPointerMove(event: PointerEvent) {
      if (!enabled || event.pointerType === 'touch') return
      const q = box!.getBoundingClientRect()
      // Only the scene under the pointer drifts.
      if (event.clientY < q.top || event.clientY > q.bottom) return
      pending = {
        x: (0.5 - event.clientX / window.innerWidth) * 2 * PARALLAX_MAX,
        y: (0.5 - event.clientY / window.innerHeight) * 2 * PARALLAX_MAX,
      }
      if (!frame) frame = requestAnimationFrame(apply)
    }
    function onMediaChange() {
      enabled = media.every((m) => m.matches)
      if (!enabled) reset()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    for (const m of media) m.addEventListener('change', onMediaChange)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      for (const m of media) m.removeEventListener('change', onMediaChange)
      reset()
    }
  }, [])

  return (
    <div ref={root} className={styles.scene} data-scene={name} data-window={order}>
      <div className={styles.backdrop} aria-hidden="true" data-scene-backdrop data-side={scene.side} style={{ '--scene-scrim': scene.scrim, '--scene-light': scene.light } as CSSProperties}>
        <img
          ref={photo}
          className={styles.photo}
          src={scene.src}
          alt={scene.alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
        <span className={styles.scrim} />
        <span className={styles.fog} />
        <span className={styles.scan} />
      </div>
      {children}
      {/* The stack's recede veil and the arrival edge glow (cyberpunk-stack.css). */}
      <span data-stack-veil aria-hidden="true" />
      <span data-stack-edge aria-hidden="true" />
    </div>
  )
}

/**
 * The page's windows, in order: each scene gets its place from its position here, so adding a section needs
 * only a new scene, never a number (the CSS and timelines follow the position too: lib/sectionStack.ts).
 */
export function SectionStack({ children }: { children: ReactElement<SectionSceneProps>[] }) {
  return Children.map(children, (scene, i) => cloneElement(scene, { order: i + 1 }))
}
