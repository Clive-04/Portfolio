import { useRef, type KeyboardEvent } from 'react'
import type { LoadoutSector } from '../../lib/loadoutLinks'
import styles from './Loadout.module.css'

interface ImplantChipProps {
  sectors: LoadoutSector[]
  /** Active category index when browsing by category, or null when viewing a project. */
  selectedIndex: number | null
  /** Active project title when filtering by project, or null. */
  activeProjectTitle: string | null
  /** Map of sector index -> matching skill count when a project filter is active. */
  hitCounts: Map<number, number>
  /** Monotonic counter incremented on selection changes to trigger one-shot lock pulse. */
  pulseKey: number
  onSelect: (index: number) => void
}

const CX = 195
const CY = 195
const RADIUS = 144

/**
 * Concept C v2: Glowing Orbital Cyber-Core.
 * Six category nodes orbit a central holographic telemetry core. Selecting a
 * category rotates the outer lock ring to align with that node and fires a
 * one-shot lock pulse (no perpetual motion; instant under reduced motion).
 */
export function ImplantChip({
  sectors,
  selectedIndex,
  activeProjectTitle,
  hitCounts,
  pulseKey,
  onSelect,
}: ImplantChipProps) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const count = Math.max(1, sectors.length)

  const points = sectors.map((_, i) => {
    const angleDeg = -90 + (i * 360) / count
    const rad = (angleDeg * Math.PI) / 180
    return {
      x: CX + RADIUS * Math.cos(rad),
      y: CY + RADIUS * Math.sin(rad),
      angleDeg,
    }
  })

  // Rotate the outer lock ring to point at the active category (or 0deg in project mode).
  const lockAngle = selectedIndex !== null && points[selectedIndex] ? points[selectedIndex].angleDeg + 90 : 0

  const activeSector = selectedIndex !== null ? sectors[selectedIndex] : null
  const totalProjectSkills = [...hitCounts.values()].reduce((sum, n) => sum + n, 0)
  const centerTop = activeProjectTitle
    ? activeProjectTitle
    : activeSector
      ? activeSector.plain
      : 'LOADOUT'
  const centerSub = activeProjectTitle
    ? `${totalProjectSkills} ${totalProjectSkills === 1 ? 'SKILL' : 'SKILLS'} · ${hitCounts.size} ${hitCounts.size === 1 ? 'AREA' : 'AREAS'}`
    : activeSector
      ? `${activeSector.skills.length} ${activeSector.skills.length === 1 ? 'SKILL' : 'SKILLS'}`
      : ''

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
        <svg className={styles.coreSvg} viewBox="0 0 390 390" aria-hidden="true">
          {/* Outer dashed ring + target-lock arc that smoothly rotates to the active node */}
          <g className={styles.lockRing} style={{ transform: `rotate(${lockAngle}deg)` }}>
            <circle cx={CX} cy={CY} r={RADIUS} className={styles.ringOuter} />
            <path d="M 162 49 A 148 148 0 0 1 228 49" className={styles.lockArc} />
          </g>

          <circle cx={CX} cy={CY} r="94" className={styles.ringMid} />

          {/* Circuit spokes from center core to each orbital node */}
          {points.map((pt, i) => {
            const lit = activeProjectTitle ? (hitCounts.get(i) ?? 0) > 0 : selectedIndex === i
            return (
              <line
                key={sectors[i].sector}
                x1={CX}
                y1={CY}
                x2={pt.x}
                y2={pt.y}
                className={styles.spoke}
                data-on={lit ? 'true' : undefined}
              />
            )
          })}

          {/* One-shot lock pulse ring on selection change (never loops) */}
          {pulseKey > 0 ? <circle key={pulseKey} cx={CX} cy={CY} r="58" className={styles.lockPulse} /> : null}

          <circle cx={CX} cy={CY} r="58" className={styles.ringInner} />
          <text x={CX} y={CY - 3} className={styles.centerTop}>
            {centerTop.length > 14 ? `${centerTop.slice(0, 13)}…` : centerTop}
          </text>
          <text x={CX} y={CY + 14} className={styles.centerSub}>
            {centerSub}
          </text>
        </svg>

        <div className={styles.orbLayer} role="group" aria-label="Skill categories">
          {sectors.map((item, index) => {
            const pt = points[index]
            const left = `${((pt.x / 390) * 100).toFixed(1)}%`
            const top = `${((pt.y / 390) * 100).toFixed(1)}%`
            const hits = hitCounts.get(index) ?? 0
            const pressed = !activeProjectTitle && selectedIndex === index
            const lit = activeProjectTitle ? hits > 0 : selectedIndex === index
            const dim = Boolean(activeProjectTitle) && hits === 0

            return (
              <button
                key={item.sector}
                ref={(el) => {
                  btnRefs.current[index] = el
                }}
                type="button"
                className={styles.orb}
                style={{ left, top }}
                aria-pressed={pressed}
                data-sector={item.code}
                data-lit={lit ? 'true' : undefined}
                data-dim={dim ? 'true' : undefined}
                onClick={() => onSelect(index)}
                onKeyDown={(event) => onKeyDown(index, event)}
              >
                <span className={styles.orbPlain}>{item.plain}</span>{' '}
                <span className={styles.orbSlot}>{item.sector}</span>{' '}
                <span className={styles.orbMeta}>
                  {activeProjectTitle
                    ? hits > 0
                      ? `${hits} of ${item.skills.length} used`
                      : 'Not used'
                    : `${item.skills.length} ${item.skills.length === 1 ? 'skill' : 'skills'}`}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
