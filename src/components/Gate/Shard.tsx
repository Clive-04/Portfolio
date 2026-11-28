import type { Ref } from 'react'

/**
 * The identity shard: an original angular data chip (yellow body, red
 * contacts) that slides from "Dive into the net" into the gate's socket.
 * Decorative only; dive.ts positions and animates it.
 */
export function Shard({ className, ref }: { className?: string; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className={className} data-gate-shard viewBox="0 0 40 16" width="40" height="16" aria-hidden="true" focusable="false">
      {/* Chip body with one cut corner and a notch, so it reads as a keyed connector. */}
      <path d="M0 0H32L40 8V16H6L0 10Z" style={{ fill: 'var(--cp-action)' }} />
      <path d="M8 4H28L31 7H8Z" style={{ fill: 'var(--cp-on-action)' }} opacity="0.55" />
      {/* Contacts along the bottom edge. */}
      <g data-shard-contacts style={{ fill: 'var(--cp-structure)' }}>
        <rect x="10" y="11" width="3" height="5" />
        <rect x="16" y="11" width="3" height="5" />
        <rect x="22" y="11" width="3" height="5" />
        <rect x="28" y="11" width="3" height="5" />
      </g>
    </svg>
  )
}
