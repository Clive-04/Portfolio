import { useId, type Ref } from 'react'
import styles from './CyberShard.module.css'

/**
 * Cyberpunk 2077–inspired 3D Biochip / Neural Data Shard (`34 x 92 x 7px` in
 * `preserve-3d` space): chamfered titanium armor grip cap with thumb ridges and
 * extractor notches, crimson/yellow hazard chevron collar (`CLV-04 // BIOCHIP`),
 * smoked obsidian PCB window with gold micro-traces and glowing silicon die core,
 * 6 beveled gold contact teeth with a 45° keying chamfer, glowing cyan fiber-optic
 * side walls, and a detailed anodized rear armor face visible during 3D turns.
 */
export function CyberShard({ className, ref }: { className?: string; ref?: Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} className={`${styles.shard} ${className ?? ''}`} data-gate-shard="" aria-hidden="true">
      <span className={`${styles.face} ${styles.front}`}>
        <ShardFrontArt />
        <span className={styles.sheen} data-shard-sheen />
      </span>
      <span className={`${styles.face} ${styles.back}`}>
        <ShardBackArt />
      </span>
      <span className={`${styles.face} ${styles.edgeLeft}`} />
      <span className={`${styles.face} ${styles.edgeRight}`} />
      <span className={`${styles.face} ${styles.top}`} />
      <span className={`${styles.face} ${styles.bottom}`} />
    </span>
  )
}

function ShardFrontArt() {
  const id = useId()
  return (
    <svg className={styles.art} viewBox="0 0 34 92" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id={`${id}ti`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c5a66" />
          <stop offset="0.4" stopColor="#232c34" />
          <stop offset="1" stopColor="#10151a" />
        </linearGradient>
        <linearGradient id={`${id}obs`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f252d" />
          <stop offset="0.55" stopColor="#071217" />
          <stop offset="1" stopColor="#030709" />
        </linearGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1ab" />
          <stop offset="0.35" stopColor="#ecc03b" />
          <stop offset="1" stopColor="#8a5e0d" />
        </linearGradient>
        <pattern id={`${id}haz`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <rect width="6" height="6" fill="#0c1014" />
          <rect width="3" height="6" fill="#ff304f" />
          <rect x="3" width="1.2" height="6" fill="#f5e900" />
        </pattern>
      </defs>

      {/* Chamfered tactical armor grip cap (y = 0..22) */}
      <path d="M4 0 H27 L34 7 V22 H0 V4 Z" fill={`url(#${id}ti)`} stroke="#5f707d" strokeWidth="0.6" />
      <path d="M4.5 1 H26.5 L33 7.5" fill="none" stroke="#9eb0bd" strokeWidth="0.6" opacity="0.65" />
      {/* Side extractor notches */}
      <rect x="0" y="9" width="2" height="6" fill="#06080a" />
      <rect x="32" y="10" width="2" height="5" fill="#06080a" />
      {/* 3 machined thumb-grip ridges */}
      <g stroke="#080c0f" strokeWidth="1.5">
        <line x1="6" y1="6.5" x2="26" y2="6.5" />
        <line x1="6" y1="10.5" x2="28" y2="10.5" />
        <line x1="6" y1="14.5" x2="28" y2="14.5" />
      </g>
      <g stroke="#6c7e8c" strokeWidth="0.5" opacity="0.7">
        <line x1="6" y1="7.4" x2="26" y2="7.4" />
        <line x1="6" y1="11.4" x2="28" y2="11.4" />
        <line x1="6" y1="15.4" x2="28" y2="15.4" />
      </g>
      {/* Shoulder LED pip + crimson structural tick */}
      <rect x="3" y="18.2" width="4.5" height="2" fill="#00f0ff" />
      <rect x="24" y="18.2" width="7" height="1.6" fill="#ff304f" />

      {/* Hazard chevron collar + CLV-04 serial band (y = 22..32) */}
      <rect x="0" y="22" width="34" height="10" fill="#12181e" stroke="#36434d" strokeWidth="0.5" />
      <rect x="1" y="23" width="9.5" height="8" fill={`url(#${id}haz)`} />
      <rect x="11.5" y="23" width="21.5" height="8" fill="#090d11" />
      <text x="13" y="26.6" fill="#f5e900" fontSize="2.8" fontFamily="monospace" fontWeight="700" letterSpacing="0.3">CLV-04</text>
      <text x="13" y="30" fill="#8ea1ae" fontSize="2.2" fontFamily="monospace" letterSpacing="0.2">BIOCHIP</text>

      {/* Smoked obsidian crystal PCB body with 45deg bottom-right key bevel (y = 32..92) */}
      <path d="M1.5 32 H32.5 V84 L25.5 92 H1.5 Z" fill={`url(#${id}obs)`} stroke="#00f0ff" strokeOpacity="0.65" strokeWidth="0.6" />
      <path d="M3.2 33 V88 M30.8 33 V83" stroke="#00f0ff" strokeWidth="0.45" opacity="0.35" />

      {/* Background gold micro-traces */}
      <g fill="none" stroke="#c79b2c" strokeWidth="0.55" opacity="0.55">
        <path d="M6.5 35 V44 L10.5 48 M27.5 35 V44 L23.5 48" />
        <path d="M6.5 76 V66 L10.5 62 M27.5 76 V66 L23.5 62" />
        <path d="M12.5 76 V64 M17 76 V65 M21.5 76 V64" />
      </g>

      {/* Central silicon die housing + glowing cyan neural core (targeted by WAAPI [data-shard-core]) */}
      <path d="M11 45 L13 43 H21 L23 45 V61 L21 63 H13 L11 61 Z" fill="#0a1218" stroke="#455866" strokeWidth="0.7" />
      <g data-shard-core style={{ fill: 'none', stroke: 'var(--cp-data)', opacity: 0.45 }}>
        <path d="M13.5 46.5 H20.5 V59.5 H13.5 Z" strokeWidth="0.7" />
        <rect x="15.3" y="49" width="3.4" height="8" fill="var(--cp-data)" fillOpacity="0.35" strokeWidth="0.6" />
        <path d="M17 35 V43 M17 63 V74 M7 53 H11 M23 53 H27" strokeWidth="0.85" />
        <path d="M9.5 39 L13 43 M24.5 39 L21 43 M9.5 67 L13 63 M24.5 67 L21 63" strokeWidth="0.65" />
        <circle cx="17" cy="53" r="1.2" fill="#f5e900" stroke="none" />
      </g>

      {/* Specular glass edge highlight */}
      <path d="M4.2 35 V74" stroke="#e8f1f2" strokeWidth="0.7" opacity="0.35" />

      {/* 6 beveled gold contact teeth on insertion blade (y = 77..91) */}
      <g data-shard-contacts fill={`url(#${id}gold)`}>
        <path d="M3.5 77 H6.5 V90.5 L5.8 91.5 H4.2 L3.5 90.5 Z" />
        <path d="M8 77 H11 V90.5 L10.3 91.5 H8.7 L8 90.5 Z" />
        <path d="M12.5 77 H15.5 V90.5 L14.8 91.5 H13.2 L12.5 90.5 Z" />
        <path d="M17 77 H20 V90.5 L19.3 91.5 H17.7 L17 90.5 Z" />
        <path d="M21.5 77 H24.5 V90.5 L23.8 91.5 H22.2 L21.5 90.5 Z" />
        <path d="M26 77 H29 V86.5 L26 89.8 Z" />
      </g>
      {/* Micro solder-via dots above pins */}
      <g fill="#f5e900" opacity="0.75">
        <circle cx="5" cy="75.2" r="0.6" />
        <circle cx="9.5" cy="75.2" r="0.6" />
        <circle cx="14" cy="75.2" r="0.6" />
        <circle cx="18.5" cy="75.2" r="0.6" />
        <circle cx="23" cy="75.2" r="0.6" />
        <circle cx="27.5" cy="75.2" r="0.6" />
      </g>
    </svg>
  )
}

function ShardBackArt() {
  const id = useId()
  return (
    <svg className={styles.art} viewBox="0 0 34 92" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#263038" />
          <stop offset="0.35" stopColor="#12181e" />
          <stop offset="1" stopColor="#060a0d" />
        </linearGradient>
      </defs>
      <path d="M7 0 H30 L34 4 V22 H0 V7 Z" fill="#1c242b" stroke="#3c4b56" strokeWidth="0.6" />
      <circle cx="17" cy="11" r="2.2" fill="#0d1216" stroke="#5c6c78" strokeWidth="0.6" />
      <rect x="0" y="22" width="34" height="10" fill="#11161b" />
      <rect x="2" y="25" width="30" height="2.2" fill="#ff304f" opacity="0.7" />
      <path d="M1.5 32 H32.5 V92 H8.5 L1.5 84 Z" fill={`url(#${id}bg)`} stroke="#00f0ff" strokeOpacity="0.4" strokeWidth="0.5" />
      <rect x="7" y="42" width="20" height="22" fill="#0c151b" stroke="#2c3a44" strokeWidth="0.6" />
      <rect x="15" y="46" width="4" height="14" fill="#00f0ff" opacity="0.28" />
      <g fill="#7c6326" opacity="0.7">
        <rect x="5" y="36" width="3" height="1.6" />
        <rect x="26" y="36" width="3" height="1.6" />
        <rect x="5" y="68" width="4" height="1.8" />
        <rect x="25" y="68" width="4" height="1.8" />
      </g>
      <g fill="#b98e27" opacity="0.88">
        <rect x="5" y="78" width="3" height="10" />
        <rect x="9.5" y="78" width="3" height="13" />
        <rect x="14" y="78" width="3" height="13" />
        <rect x="18.5" y="78" width="3" height="13" />
        <rect x="23" y="78" width="3" height="13" />
        <rect x="27.5" y="78" width="3" height="13" />
      </g>
    </svg>
  )
}
