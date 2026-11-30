import type { CSSProperties } from 'react'
import type { Profile } from '../../content/types'
import styles from './IdentitySection.module.css'

interface IdentitySectionProps {
  profile: Profile
}

/**
 * Cyberpunk's Identity section (shard reader spec SR6, 7.1): a short prose
 * column. Stats and location live on the rail card only, never here.
 */
export function IdentitySection({ profile }: IdentitySectionProps) {
  const step = (index: number) => ({ '--reveal-delay': `${index * 70}ms` }) as CSSProperties

  return (
    <div className={styles.column}>
      {/* A file opened read-only: a decorative header line and tag, static. */}
      <p className={styles.fileBar} aria-hidden="true">
        <span>FILE // identity.shard</span>
        <span className={styles.readOnly}>READ-ONLY</span>
      </p>

      {profile.about.map((paragraph, index) => (
        <p key={paragraph.slice(0, 24)} className={styles.prose} data-reveal style={step(index)}>
          {paragraph}
        </p>
      ))}

      <div className={styles.facts} data-reveal style={step(profile.about.length)}>
        <p className={styles.label}>Looking for</p>
        <p className={styles.value}>{profile.lookingFor}</p>
        <p className={styles.label}>Focus</p>
        <ul role="list" className={styles.chips}>
          {profile.focus.map((item) => (
            <li key={item} className={styles.chip}>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
