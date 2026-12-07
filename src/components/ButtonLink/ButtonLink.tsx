import { useRef, type ReactNode } from 'react'
import { cpHooks } from '../../lib/cpHooks'
import { useMagnetic } from '../../lib/useMagnetic'
import { usePreferences } from '../../lib/usePreferences'
import { usePulse } from '../../lib/usePulse'
import { Icon, type IconName } from '../Icon/Icon'
import { ButtonLayers } from './ButtonLayers'
import styles from './ButtonLink.module.css'

interface ButtonLinkProps {
  href: string
  children: ReactNode
  /** `light` and `ghost` are for dark (ink) backgrounds. */
  variant?: 'primary' | 'secondary' | 'light' | 'ghost'
  size?: 'md' | 'sm'
  /** Trailing icon. External links get the "external" arrow automatically. */
  icon?: IconName
  /** Icon before the label, e.g. a brand logo. */
  leadingIcon?: IconName
  /** Opens in a new tab. `noopener noreferrer` stops the new page from controlling this one. */
  external?: boolean
  download?: boolean
  /** Extra data attributes (e.g. the pixel companion's anchor). */
  data?: Record<`data-${string}`, string>
}

export function ButtonLink({
  href,
  children,
  variant = 'primary',
  size = 'md',
  icon,
  leadingIcon,
  external = false,
  download = false,
  data,
}: ButtonLinkProps) {
  const trailing = icon ?? (external ? 'external' : undefined)
  const ref = useRef<HTMLAnchorElement>(null)
  const { design } = usePreferences()
  useMagnetic(ref)
  usePulse(ref)
  return (
    <a
      ref={ref}
      href={href}
      className={[styles.button, styles[variant], size === 'sm' && styles.sm].filter(Boolean).join(' ')}
      data-icon={trailing}
      {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
      {...(download && { download: true })}
      {...data}
      {...cpHooks(design, 'button')}
    >
      <ButtonLayers>
        {leadingIcon && <Icon name={leadingIcon} className={styles.leading} />}
        <span className={styles.label}>{children}</span>
        {trailing && <Icon name={trailing} className={styles.icon} />}
        {external && <span className="visually-hidden"> (opens in a new tab)</span>}
      </ButtonLayers>
    </a>
  )
}
