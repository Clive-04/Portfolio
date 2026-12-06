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
  /** The shard being hovered or focused: its ghost preview shows and the emitter primes. */
  primed?: { project: Project; index: number }
}

const liveSites = projects.filter((project) => project.links.live).length

/**
 * The dormant floor emitter on the page (shard reader spec V6f): rings, a core,
 * static readouts, and a flickering ghost preview of the primed shard. It is
 * decoration: the shards beside it carry every name, so all of it is hidden
 * from assistive technology.
 */
export function PageEmitter({ ref, primed }: PageEmitterProps) {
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

  const shot = primed?.project.screenshots[0]
  const code = primed ? String(primed.index + 1).padStart(2, '0') : ''

  return (
    <div className={styles.dock} data-emitter data-cp-chamfer="frame" data-primed={primed ? '' : undefined} aria-hidden="true">
      <span className={`${styles.readout} ${styles.readoutTl}`}>
        <b>{projects.length}</b> cartridges · <b>{liveSites}</b> live {liveSites === 1 ? 'app' : 'apps'}
      </span>
      <span className={`${styles.readout} ${styles.readoutTr}`}>
        <i className={styles.dot} />
        Optical emitter: {primed ? 'primed' : 'standby'}
      </span>
      <div className={styles.preview} data-preview aria-hidden="true">
        {primed && (
          <div key={primed.project.slug} className={styles.previewFlicker} data-cp-chamfer="frame">
            <span className={styles.previewLabel}>
              GIG {code} // PREVIEW
            </span>
            {shot && <img src={shot.src} alt="" width={shot.width} height={shot.height} decoding="async" />}
            <div className={styles.previewMeta}>
              <strong className={styles.previewTitle}>{primed.project.title}</strong>
              <span className={styles.previewSub}>{primed.project.summary}</span>
            </div>
          </div>
        )}
      </div>
      <div className={styles.emitter}>
        <i className={`${styles.ring} ${styles.ringFar}`} />
        <i className={`${styles.ring} ${styles.ringNear}`} />
        <i className={styles.base} />
        <i ref={coreRef} className={styles.core} data-emitter-core />
      </div>
      <span className={`${styles.readout} ${styles.readoutHint}`}>Pick a gig shard (a project) to open it.</span>
      <span className={`${styles.readout} ${styles.readoutBr}`}>EMT · {projects.length} ports</span>
    </div>
  )
}
