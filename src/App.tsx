import { Companion } from './components/Companion/Companion'
import { Gate } from './components/Gate/Gate'
import { useDeepLink } from './lib/deepLink'
import { usePreferences } from './lib/usePreferences'
import { CyberpunkPage } from './pages/CyberpunkPage'
import { PixelPage } from './pages/PixelPage'

/**
 * Each design is its own page. A switch unmounts one page and mounts the
 * other; the companion and the gate stay here, after the page, at the same
 * tree position as before the split (the Pixel snapshot keys elements by tag
 * and sibling index, and the page fragments add no elements).
 */
export default function App() {
  const isCyberpunk = usePreferences().design === 'classic'
  useDeepLink(isCyberpunk)

  return (
    <>
      {isCyberpunk ? <CyberpunkPage /> : <PixelPage />}
      <Companion />
      <Gate />
    </>
  )
}
