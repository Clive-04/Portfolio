import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import type { LoadoutSector } from '../../lib/loadoutLinks'
import styles from './Loadout.module.css'

interface ImplantChipProps {
  sectors: LoadoutSector[]
  /** Index of the active skill category. */
  selectedIndex: number
  /** Monotonic counter incremented on selection changes. */
  pulseKey: number
  /** `viaKeyboard` is true when the click came from Enter or Space. */
  onSelect: (index: number, viaKeyboard: boolean) => void
}

/**
 * Cyberpunk Loadout sector selector (v6 mockup layout): a vertical stack of chamfered
 * category buttons with skill counts, yellow active state, and Arrow/Home/End navigation.
 */
export function ImplantChip({ sectors, selectedIndex, onSelect }: ImplantChipProps) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const hintId = useId()

  function onKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    if (sectors.length === 0) return
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % sectors.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + sectors.length) % sectors.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = sectors.length - 1
    if (next === null) return
    event.preventDefault()
    btnRefs.current[next]?.focus()
  }

  return (
    <div className={styles.coreWrap} data-loadout-die data-cp-chamfer="frame">
      <p id={hintId} className="visually-hidden">
        Choosing a category shows its skills and the projects they were used in.
      </p>
      <div className={styles.sectorList} role="group" aria-label="Skill categories" aria-describedby={hintId}>
        {sectors.map((item, index) => {
          const pressed = index === selectedIndex
          return (
            <button
              key={item.sector}
              ref={(el) => {
                btnRefs.current[index] = el
              }}
              type="button"
              className={styles.orb}
              style={{ '--i': index } as CSSProperties}
              aria-pressed={pressed}
              data-sector={item.code}
              data-sound="category"
              data-cp-chamfer="frame"
              onClick={(event) => onSelect(index, event.detail === 0)}
              onKeyDown={(event) => onKeyDown(index, event)}
            >
              <span>{item.plain}</span>
              <span className={styles.sectorCount} aria-hidden="true">
                {item.skills.length}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
