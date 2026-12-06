import { useImperativeHandle, useRef, type Ref } from 'react'
import { projects } from '../../content/projects'
import type { Project } from '../../content/types'
import styles from './HoloArchive.module.css'

export interface PageEmitterHandle {
  /** The emitter core's box, where the conduits end. */
  getRect(): DOMRect
  /** One bright pulse, as a packet lands. Does nothing when `still` is set. */
  flare(still: boolean): void
}

interface PageEmitterProps {
  ref?: Ref<PageEmitterHandle>
  /** The project shown in the emitter deck preview (defaults to the first project at rest). */
  primed: { project: Project; index: number }
  /** True when a shard is actively hovered, focused, or open. */
  active?: boolean
  /** Clicking the preview card opens the hologram viewer for the shown project. */
  onInspect?: () => void
}

const liveSites = projects.filter((project) => project.links.live).length

/**
 * The dormant floor emitter on the page (shard reader spec V6f): rings, a core,
 * static readouts, and a flickering ghost preview of the primed shard. It is
 * decoration: the shards beside it carry every name, so all of it is hidden
 * from assistive technology.
 */
export function PageEmitter({ ref, primed, active = false, onInspect }: PageEmitterProps) {
  const coreRef = useRef<HTMLElement>(null)

  useImperativeHandle(ref, () => ({
    getRect: () => coreRef.current?.getBoundingClientRect() ?? new DOMRect(),
    flare(still) {
      if (still) return
      coreRef.current?.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(2.6)', backgroundColor: '#fff', boxShadow: '0 0 30px 12px #00f0ff', offset: 0.4 },
          { transform: 'scale(1)' },
        ],
        { duration: 360, easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)' },
      )
    },
  }))

  const shot = primed.project.screenshots[0]
  const code = String(primed.index + 1).padStart(2, '0')
  const chips = primed.project.stack.slice(0, 6)

  return (
    <div className={styles.dock} data-emitter data-cp-chamfer="frame" data-primed={active ? '' : undefined}>
      <div className={styles.dockTop} aria-hidden="true">
        <span className={styles.readout}>
          <b>{projects.length}</b> cartridges · <b>{liveSites}</b> live {liveSites === 1 ? 'app' : 'apps'}
        </span>
        <span className={styles.readout}>
          <i className={styles.dot} />
          Optical emitter: {active ? 'primed' : 'ready'}
        </span>
      </div>
      <div className={styles.preview} data-preview>
        <div
          key={primed.project.slug}
          className={styles.previewFlicker}
          data-cp-chamfer="frame"
          onClick={onInspect}
          aria-hidden="true"
        >
          <div className={styles.previewMedia}>
            <span className={styles.previewLabel}>GIG {code} // PREVIEW</span>
            {shot && <img src={shot.src} alt="" width={shot.width} height={shot.height} decoding="async" />}
          </div>
          <div className={styles.previewMeta}>
            <div>
              <strong className={styles.previewTitle}>{primed.project.title}</strong>
              <span className={styles.previewSub}>{primed.project.summary}</span>
            </div>
            <span className={styles.inspectTag} data-cp-chamfer>
              Inspect ↗ <span className={styles.inspectCode}>HOLO</span>
            </span>
          </div>
        </div>
      </div>
      <div className={styles.emitterStage} aria-hidden="true">
        <div className={styles.emitter}>
          <i className={`${styles.ring} ${styles.ringFar}`} />
          <i className={`${styles.ring} ${styles.ringNear}`} />
          <i className={styles.base} />
          <i ref={coreRef} className={styles.core} data-emitter-core />
        </div>
      </div>
      <div className={styles.previewChips} aria-hidden="true">
        {chips.map((tech) => (
          <span key={tech.name} className={styles.previewChip}>
            {tech.name}
          </span>
        ))}
      </div>
    </div>
  )
}
