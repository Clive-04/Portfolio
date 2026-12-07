import { useRef } from 'react'
import { cpHooks } from '../../lib/cpHooks'
import { usePulse } from '../../lib/usePulse'
import { usePreferences } from '../../lib/usePreferences'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import styles from './SiteFooter.module.css'

// Read once when the module loads, so rendering stays pure.
const currentYear = new Date().getFullYear()

interface SiteFooterProps {
  name: string
}

export function SiteFooter({ name }: SiteFooterProps) {
  const { design } = usePreferences()
  const topRef = useRef<HTMLAnchorElement>(null)
  // The link confirm: one segment runs along the underline trace on press (Cyberpunk only).
  usePulse(topRef)
  return (
    <footer className={styles.footer} data-companion-anchor="footer" data-companion-place="ledge">
      <div className={styles.inner}>
        <p>
          © {currentYear} {name}. All rights reserved.
        </p>
        <a ref={topRef} className={styles.top} href="#top" {...cpHooks(design, 'link')}>
          {/* Pixel design only (hidden in Classic). */}
          <PixelIcon name="up" className={styles.topIcon} />
          Back to top
        </a>
      </div>
    </footer>
  )
}
