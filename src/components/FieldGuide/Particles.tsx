import { useMemo, type CSSProperties } from 'react'
import { rand } from '../../lib/fieldGuide/scenery'

/** A fixed set of drifting motes (fireflies, embers). Seeded, so they sit in the same place on every render. */
export function Particles({ className, count, seed = 9 }: { className: string; count: number; seed?: number }) {
  const dots = useMemo(() => {
    const r = rand(seed)
    return Array.from({ length: count }, () => ({
      left: `${r() * 100}%`, top: `${r() * 100}%`,
      '--d': `${6 + r() * 7}s`, '--delay': `${-r() * 10}s`, '--fx': `${(r() - 0.5) * 60}px`, '--fy': `${-30 - r() * 60}px`,
    }) as CSSProperties)
  }, [count, seed])
  return <div className={className} aria-hidden="true">{dots.map((style, i) => <span key={i} style={style} />)}</div>
}
