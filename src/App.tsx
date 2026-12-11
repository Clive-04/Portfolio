import { useDeepLink } from './lib/deepLink'
import { usePreferences } from './lib/usePreferences'
import { CyberpunkPage } from './pages/CyberpunkPage'
import { PixelPage } from './pages/PixelPage'

/**
 * Each design is its own page; a switch unmounts one and mounts the other.
 * Cyberpunk's HeroIntro (#top) sits directly inside CyberpunkPage. Pixel's
 * guide is Lumikit, inside PixelPage.
 */
export default function App() {
  const isCyberpunk = usePreferences().design === 'classic'
  useDeepLink(isCyberpunk)

  return isCyberpunk ? <CyberpunkPage /> : <PixelPage />
}
