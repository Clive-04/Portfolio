import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react'
import { bands, type BandName } from '../../lib/fieldGuide/scenery'

/**
 * A seeded pixel scenery band along the bottom of a section. The SVG body is
 * built from trusted constants only; its per-light animation delays (`data-d`)
 * go through the CSSOM because the CSP forbids inline style attributes.
 */
export function Scenery({ band, seed, height, className = 'scenery' }: { band: BandName; seed: number; height?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { viewBox, body } = useMemo(() => bands[band](seed), [band, seed])
  useLayoutEffect(() => {
    ref.current?.querySelectorAll<SVGElement>('[data-d]').forEach((el) => { el.style.animationDelay = `${el.dataset.d}s` })
  }, [body])
  return (
    <div ref={ref} className={className} aria-hidden="true" style={height ? ({ '--band': `${height}px` } as CSSProperties) : undefined}>
      <svg viewBox={viewBox} preserveAspectRatio="none" shapeRendering="crispEdges" dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  )
}
