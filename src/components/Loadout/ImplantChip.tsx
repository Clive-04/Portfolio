import { useRef, type KeyboardEvent } from 'react'
import type { LoadoutSector } from '../../lib/loadoutLinks'
import styles from './Loadout.module.css'

interface ImplantChipProps {
  sectors: LoadoutSector[]
  /** Index of the currently selected sector (or null when a project is selected). */
  selectedIndex: number | null
  /** Map of sector index -> matching skill count when a project is selected. */
  hitCounts: Map<number, number>
  onSelect: (index: number) => void
}

/**
 * The 2×3 implant die: six SR10 sectors, each showing its silkscreen code,
 * themed name, plain label (D1), and skill count. When a project pin is active,
 * wired sectors light up with their match count (e.g. "3 / 7").
 */
export function ImplantChip({ sectors, selectedIndex, hitCounts, onSelect }: ImplantChipProps) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    const count = sectors.length
    if (count === 0) return
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % count
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + count) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return
    event.preventDefault()
    btnRefs.current[next]?.focus()
  }

  return (
    <div className={styles.dieCol}>
      <p className={styles.dieLabel} aria-hidden="true">
        CLV-04 // LOADOUT
      </p>
      <div className={styles.die} role="group" aria-label="Skill sectors" data-loadout-die>
        {sectors.map((item, index) => {
          const pressed = selectedIndex === index
          const hits = hitCounts.get(index)
          const lit = hits !== undefined && hits > 0
          return (
            <button
              key={item.sector}
              ref={(el) => {
                btnRefs.current[index] = el
              }}
              type="button"
              className={styles.sector}
              aria-pressed={pressed}
              data-sector={item.code}
              data-lit={lit ? 'true' : undefined}
              onClick={() => onSelect(index)}
              onKeyDown={(event) => onKeyDown(index, event)}
            >
              <span className={styles.sectorCode}>{item.code}</span>
              <span className={styles.sectorName}>{item.sector}</span>
              <span className={styles.sectorPlain}>{item.plain}</span>
              <span className={styles.sectorCount}>
                {item.skills.length} {item.skills.length === 1 ? 'skill' : 'skills'}
              </span>
              <span className={styles.sectorHit} aria-hidden={lit ? undefined : 'true'}>
                {lit ? `${hits} / ${item.skills.length}` : ''}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
