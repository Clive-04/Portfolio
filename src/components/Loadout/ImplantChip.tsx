import { useRef, type KeyboardEvent } from 'react'
import type { LoadoutSector } from '../../lib/loadoutLinks'
import styles from './Loadout.module.css'

interface ImplantChipProps {
  sectors: LoadoutSector[]
  /** Index of the currently selected category (or null when viewing all / a project). */
  selectedIndex: number | null
  /** Map of sector index -> matching skill count when a project filter is active. */
  hitCounts: Map<number, number>
  onSelect: (index: number) => void
}

/** Coordinates on the 260×340 cyber-rig SVG for each SR10 anatomical implant zone. */
const ZONE_POINTS: Record<string, { x: number; y: number; side: 'left' | 'right' }> = {
  UX: { x: 130, y: 54, side: 'left' }, // Visual cortex — visor / crown
  AI: { x: 186, y: 98, side: 'right' }, // Utility implants — neural shoulder rig
  FE: { x: 64, y: 152, side: 'left' }, // Optical interface — interface arm / HUD
  BE: { x: 130, y: 162, side: 'right' }, // Neural architecture — spinal core
  DB: { x: 130, y: 118, side: 'left' }, // Memory core — subdermal chest vault
  QA: { x: 174, y: 222, side: 'right' }, // Diagnostics suite — torso diagnostics node
}

/**
 * Concept A: Interactive SVG Cyberware Rig Schematic.
 * Maps the six skill categories onto anatomical cyber-rig zones beside the
 * always-visible skill bays. Selecting a zone highlights that bay; filtering by
 * a project lights every wired zone on the rig.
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
    <aside className={styles.rigPanel} aria-label="Cyberware rig schematic" data-loadout-die>
      <div className={styles.rigFrame}>
        <p className={styles.rigHeader} aria-hidden="true">
          <span>CYBERWARE RIG</span>
          <span className={styles.rigSub}>6 IMPLANT ZONES</span>
        </p>

        {/* Original geometric SVG cyber-torso schematic (no external assets, no WebGL). */}
        <svg
          className={styles.rigSvg}
          viewBox="0 0 260 300"
          role="img"
          aria-label="Stylized cybernetic torso diagram showing six skill implant zones"
        >
          {/* Subtle calibration grid */}
          <g className={styles.rigGrid} aria-hidden="true">
            <line x1="130" y1="12" x2="130" y2="288" />
            <line x1="20" y1="118" x2="240" y2="118" />
            <line x1="20" y1="188" x2="240" y2="188" />
            <circle cx="130" cy="148" r="96" />
          </g>

          {/* Torso + head + shoulders wireframe */}
          <g className={styles.rigBody} aria-hidden="true">
            {/* Head + visor */}
            <path d="M108 32 L120 20 L140 20 L152 32 L152 66 L140 80 L120 80 L108 66 Z" />
            <path d="M112 50 L148 50 L144 58 L116 58 Z" className={styles.rigVisor} />
            {/* Neck + collar */}
            <path d="M120 80 L118 94 L142 94 L140 80" />
            {/* Shoulders & arms */}
            <path d="M118 94 L76 102 L54 148 L48 214 L68 214 L78 158 L92 126" />
            <path d="M142 94 L184 102 L206 148 L212 214 L192 214 L182 158 L168 126" />
            {/* Ribcage + torso core */}
            <path d="M92 104 L168 104 L162 240 L144 274 L116 274 L98 240 Z" />
            {/* Central spinal bus */}
            <line x1="130" y1="94" x2="130" y2="268" className={styles.rigSpine} />
            <path d="M104 134 L124 134 M136 134 L156 134 M106 162 L124 162 M136 162 L154 162 M108 190 L124 190 M136 190 L152 190" />
          </g>

          {/* Interactive implant nodes for each sector */}
          {sectors.map((item, index) => {
            const pt = ZONE_POINTS[item.code] ?? { x: 130, y: 150, side: 'right' }
            const active = selectedIndex === index
            const hits = hitCounts.get(index)
            const lit = active || (hits !== undefined && hits > 0)
            const labelX = pt.side === 'left' ? 18 : 242
            const anchor = pt.side === 'left' ? 'start' : 'end'
            return (
              <g
                key={item.sector}
                className={styles.rigNode}
                data-node-active={active ? 'true' : undefined}
                data-node-lit={lit ? 'true' : undefined}
                onClick={() => onSelect(index)}
              >
                <polyline
                  points={`${pt.x},${pt.y} ${pt.side === 'left' ? pt.x - 16 : pt.x + 16},${pt.y} ${labelX},${pt.y}`}
                  className={styles.rigTrace}
                />
                <circle cx={pt.x} cy={pt.y} r={lit ? 11 : 8} className={styles.rigReticle} />
                <circle cx={pt.x} cy={pt.y} r="4.5" className={styles.rigCore} />
                <text x={labelX} y={pt.y - 6} textAnchor={anchor} className={styles.rigTag}>
                  {item.plain}
                </text>
              </g>
            )
          })}
        </svg>

        {/* Accessible zone selector buttons (keyboard + touch friendly) */}
        <div className={styles.zoneList} role="group" aria-label="Skill categories">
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
                className={styles.zoneBtn}
                aria-pressed={pressed}
                data-sector={item.code}
                data-lit={lit ? 'true' : undefined}
                onClick={() => onSelect(index)}
                onKeyDown={(event) => onKeyDown(index, event)}
              >
                <span className={styles.zonePlain}>{item.plain}</span>{' '}
                <span className={styles.zoneSub}>{item.sector}</span>{' '}
                <span className={styles.zoneMeta}>
                  {lit ? `${hits}/${item.skills.length} used` : `${item.skills.length} ${item.skills.length === 1 ? 'skill' : 'skills'}`}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </aside>
  )
}
