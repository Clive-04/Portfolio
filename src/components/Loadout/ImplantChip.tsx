import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import type { LoadoutSector } from '../../lib/loadoutLinks'
import styles from './Loadout.module.css'

interface ImplantChipProps {
  sectors: LoadoutSector[]
  /** Index of the active skill category. */
  selectedIndex: number
  /** Monotonic counter incremented on selection changes to trigger one-shot lock pulse. */
  pulseKey: number
  /** `viaKeyboard` is true when the click came from Enter or Space. */
  onSelect: (index: number, viaKeyboard: boolean) => void
}

const CX = 210
const CY = 210
const RADIUS = 152

/**
 * Clean, roomy Orbital Cyber-Core: six plain-English category nodes orbiting a
 * glowing holographic telemetry center. Selecting a node smoothly rotates the
 * target-lock arc and fires a one-shot pulse (zero perpetual motion).
 */
export function ImplantChip({ sectors, selectedIndex, pulseKey, onSelect }: ImplantChipProps) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const count = Math.max(1, sectors.length)
  const hintId = useId()

  const points = sectors.map((_, i) => {
    const angleDeg = -90 + (i * 360) / count
    const rad = (angleDeg * Math.PI) / 180
    return {
      x: CX + RADIUS * Math.cos(rad),
      y: CY + RADIUS * Math.sin(rad),
      angleDeg,
    }
  })

  const active = sectors[selectedIndex] ?? sectors[0]
  const lockAngle = points[selectedIndex] ? points[selectedIndex].angleDeg + 90 : 0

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
    <div className={styles.coreWrap} data-loadout-die>
      <div className={styles.coreStage}>
        <svg className={styles.coreSvg} viewBox="0 0 420 420" aria-hidden="true">
          <g className={styles.lockRing} style={{ transform: `rotate(${lockAngle}deg)` }}>
            <circle cx={CX} cy={CY} r={RADIUS} className={styles.ringOuter} />
            <path d="M 176 54 A 156 156 0 0 1 244 54" className={styles.lockArc} />
          </g>

          <circle cx={CX} cy={CY} r="96" className={styles.ringMid} />

          {points.map((pt, i) => (
            <line
              key={sectors[i].sector}
              x1={CX}
              y1={CY}
              x2={pt.x}
              y2={pt.y}
              className={styles.spoke}
              data-on={i === selectedIndex ? 'true' : undefined}
            />
          ))}

          {pulseKey > 0 ? <circle key={pulseKey} cx={CX} cy={CY} r="58" className={styles.lockPulse} /> : null}

          <circle cx={CX} cy={CY} r="58" className={styles.ringInner} />
          <text x={CX} y={CY + 6} className={styles.centerTop}>
            {active ? active.projectSlugs.length : ''}
          </text>
          <text x={CX} y={CY + 26} className={styles.centerSub}>
            {active ? (active.projectSlugs.length === 1 ? 'PROJECT' : 'PROJECTS') : ''}
          </text>
        </svg>

        <p id={hintId} className="visually-hidden">
          Choosing a category shows its skills and the projects they were used in.
        </p>
        <div className={styles.orbLayer} role="group" aria-label="Skill categories" aria-describedby={hintId}>
          {sectors.map((item, index) => {
            const pt = points[index]
            const left = `${((pt.x / 420) * 100).toFixed(1)}%`
            const top = `${((pt.y / 420) * 100).toFixed(1)}%`
            const pressed = index === selectedIndex
            return (
              <button
                key={item.sector}
                ref={(el) => {
                  btnRefs.current[index] = el
                }}
                type="button"
                className={styles.orb}
                style={{ left, top, '--i': index } as CSSProperties}
                aria-pressed={pressed}
                data-sector={item.code}
                onClick={(event) => onSelect(index, event.detail === 0)}
                onKeyDown={(event) => onKeyDown(index, event)}
              >
                {item.plain}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
