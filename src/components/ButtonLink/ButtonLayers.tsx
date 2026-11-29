import type { ReactNode } from 'react'
import { usePreferences } from '../../lib/usePreferences'

/**
 * The Cyberpunk "seat and lock" button layers (interactions spec §5.4, §7.2):
 * a recessed base, a circuit strip the confirm pulse runs along, and the plate
 * that holds the label and icons. Only the plate moves (magnet and press), so
 * the button's own box never does. Shared by ButtonLink and the project card's
 * case-study button.
 *
 * In Pixel it renders the children alone, so Pixel's DOM is exactly as before.
 */
export function ButtonLayers({ children }: { children: ReactNode }) {
  if (usePreferences().design !== 'classic') return <>{children}</>
  return (
    <>
      <span data-cp-layer="base" aria-hidden="true" />
      <span data-cp-layer="circuit" aria-hidden="true" />
      <span data-cp-layer="plate">{children}</span>
    </>
  )
}
