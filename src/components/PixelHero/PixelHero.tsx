import type { CSSProperties } from 'react'
import { stats } from '../../content/derived'
import { profile } from '../../content/profile'
import { HeroActions } from '../../pages/SharedParts'
import { KineticName } from '../KineticName/KineticName'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import styles from './PixelHero.module.css'

const { hologram } = profile

/** The Pixel design's hero: one window holding the quest badge, name, ribbon, portrait and stats. */
export function PixelHero() {
  return (
    <section id="top" aria-labelledby="hero-heading" className={styles.hero}>
      <div className={styles.window}>
        <div className={styles.text}>
          {/* Companion: where he says hello on load when the hero is taller than the screen (phones). */}
          <p className={styles.badge} data-companion-anchor="start" data-companion-place="beside" data-companion-early data-companion-act>
            <PixelIcon name="star" size={16} />
            <span className={styles.questLabel}>Quest</span>
            <span className={styles.divider} aria-hidden="true" />
            <span>{profile.status}</span>
          </p>
          <KineticName id="hero-heading" name={profile.name} className={styles.name} />
          <div className={styles.ribbonWrap}>
            <p className={styles.ribbon}>{profile.title}</p>
          </div>
          <p className={styles.headline}>{profile.headline}</p>
          <HeroActions />
        </div>

        {hologram && (
        <div className={styles.portrait}>
          <div className={styles.frame}>
            <img
              className={styles.img}
              src={hologram.src}
              alt={hologram.alt}
              width={hologram.width}
              height={hologram.height}
              fetchPriority="high"
            />
            <span
              className={styles.tint}
              aria-hidden="true"
              style={{ '--portrait-mask': `url(${hologram.src})` } as CSSProperties}
            />
          </div>
        </div>
        )}

        <dl className={styles.stats} data-companion-anchor="start" data-companion-place="below" data-companion-act>
          {stats.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              {/* The icon sits inside <dt>: a <dl> group may only contain <dt> and <dd>. */}
              <dt>
                <PixelIcon name={stat.icon} size={32} className={styles.statIcon} />
                {stat.label}
              </dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
