import { useId, type Ref } from 'react'
import styles from './Shard.module.css'

/**
 * The identity shard as a real 3D object (spec §9, S1 and §9.4, N2): a thin
 * slab made of six CSS 3D faces, so its thickness shows whenever it turns.
 * The front is the detailed glass art; the back is darker smoked glass; the
 * long edges are bright glass; the top is the carbon grip cap; the bottom
 * edge carries the brass contacts. An original design in the spirit of the
 * data shards read in Night City, not a copy of any of them. Decorative only;
 * dive.ts animates it. `gateHook` is false for the rail card's static copy,
 * which the gate's dive must never find.
 */
export function Shard({ className, ref, gateHook = true }: { className?: string; ref?: Ref<HTMLSpanElement>; gateHook?: boolean }) {
  return (
    <span ref={ref} className={`${styles.shard} ${className ?? ''}`} data-gate-shard={gateHook ? '' : undefined} aria-hidden="true">
      <span className={`${styles.face} ${styles.front}`}>
        <ShardArt />
        {/* A specular sheen that slides across the glass as the shard turns. */}
        <span className={styles.sheen} data-shard-sheen />
      </span>
      <span className={`${styles.face} ${styles.back}`} />
      <span className={`${styles.face} ${styles.edgeLeft}`} />
      <span className={`${styles.face} ${styles.edgeRight}`} />
      <span className={`${styles.face} ${styles.top}`} />
      <span className={`${styles.face} ${styles.bottom}`} />
    </span>
  )
}

/** The front face: carbon cap, smoked glass, a layered data core, brass contacts. */
function ShardArt() {
  // Per copy, so a hidden copy (display: none) never holds the gradients another copy points at.
  const id = useId()
  return (
    <svg className={styles.art} viewBox="0 0 28 72" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13262c" />
          <stop offset="1" stopColor="#060b0e" />
        </linearGradient>
        <linearGradient id={`${id}cap`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a454d" />
          <stop offset="0.35" stopColor="#20282e" />
          <stop offset="1" stopColor="#151b1f" />
        </linearGradient>
        <linearGradient id={`${id}brass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1d36b" />
          <stop offset="1" stopColor="#8c6b16" />
        </linearGradient>
      </defs>
      {/* Grip cap with a chamfer highlight, three ridges, and the yellow index stripe. */}
      <rect x="0" y="0" width="28" height="18" rx="1.5" fill={`url(#${id}cap)`} />
      <path d="M1.5 1.2H26.5" style={{ stroke: '#5b6871', strokeWidth: 0.7 }} />
      <path d="M5 4.5H23M5 7.5H23M5 10.5H23" style={{ stroke: '#0e1316', strokeWidth: 1 }} />
      <rect x="0" y="13" width="28" height="3" style={{ fill: 'var(--cp-action)' }} />
      {/* Smoked glass body; the cut bottom-right corner is the key. */}
      <path d="M3 18H25V64L19 72H3Z" fill={`url(#${id}glass)`} />
      <path d="M3 18H25V64L19 72H3Z" style={{ fill: 'var(--cp-data)', fillOpacity: 0.1, stroke: 'rgb(0 240 255 / 0.7)', strokeWidth: 0.5 }} />
      {/* Data core, in two layers so it reads as sitting inside the glass. Dim until read. */}
      <g data-shard-core style={{ fill: 'none', stroke: 'var(--cp-data)', opacity: 0.45 }}>
        <path d="M9 23V44L14 49V58" style={{ strokeWidth: 0.8 }} />
        <path d="M19 25V38L15 42" style={{ strokeWidth: 0.8 }} />
        <rect x="11" y="28" width="6" height="8" style={{ strokeWidth: 0.8 }} />
        <path d="M7 30H21M7 52H18" style={{ strokeWidth: 0.4, opacity: 0.6 }} />
      </g>
      {/* Glass edge highlight. */}
      <path d="M4.6 20V62" style={{ stroke: '#e8f1f2', strokeWidth: 0.7, opacity: 0.4 }} />
      {/* Brass contacts on the insertion edge. */}
      <g data-shard-contacts fill={`url(#${id}brass)`}>
        <rect x="5" y="63" width="2.4" height="8" />
        <rect x="9" y="63" width="2.4" height="8" />
        <rect x="13" y="63" width="2.4" height="8" />
        <rect x="17" y="63" width="2.4" height="6" />
      </g>
    </svg>
  )
}
