import type { CSSProperties } from 'react'
import type { Profile } from '../../content/types'
import { isManilaDaytime, manilaHour, useManilaTime } from '../../lib/useManilaTime'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import type { PixelIconName } from '../PixelIcon/bitmaps'
import styles from './AdventurerSheet.module.css'

/** A generic symbol for each focus area in profile.ts. Unknown items show no icon. */
const focusIcons: Partial<Record<string, PixelIconName>> = {
  React: 'atom',
  TypeScript: 'ts',
  FastAPI: 'bolt',
  'Accessible UI': 'access',
}

const reveal = (index: number) => ({ '--reveal-delay': `${index * 70}ms` }) as CSSProperties

/** About as an RPG character sheet: badges, a dialogue box, two side cards and equipped skills. */
export function AdventurerSheet({ profile }: { profile: Profile }) {
  const time = useManilaTime()
  // The 30s clock tick re-renders this, so reading the clock here stays current.
  // oxlint-disable-next-line react/purity
  const day = isManilaDaytime(manilaHour(new Date()))

  return (
    <div className={styles.sheet}>
      <dl className={styles.badges}>
        <div className={styles.badge}>
          <dt>Class</dt>
          <dd>{profile.title}</dd>
        </div>
        <div className={styles.badge}>
          <dt>Base</dt>
          <dd>{profile.location}, PH</dd>
        </div>
        <div className={styles.badge}>
          <dt>Status</dt>
          <dd>{profile.status}</dd>
        </div>
      </dl>

      <article className={`${styles.tile} ${styles.dialogue}`} data-reveal data-companion-anchor="about" data-companion-place="top beside below" data-companion-act data-spotlight style={reveal(0)}>
        <p className={styles.nameplate}>{profile.shortName}</p>
        <div className={styles.dialogueBox}>
          {profile.about.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
          <span className={styles.more} aria-hidden="true">▼</span>
        </div>
      </article>

      <div className={styles.side}>
        <section className={`${styles.tile} ${styles.card}`} data-reveal data-companion-anchor="about" data-companion-place="top below beside" style={reveal(1)} aria-label="Looking for">
          <PixelIcon name="briefcase" size={32} className={styles.cardIcon} />
          <div>
            <p className={styles.label}>Current quest</p>
            <p className={styles.cardText}>{profile.lookingFor}</p>
          </div>
        </section>

        <section className={`${styles.tile} ${styles.card}`} data-reveal data-companion-anchor="about" data-companion-place="top below beside" style={reveal(2)} aria-label="Location">
          <span className={`${styles.chip} ${day ? styles.sun : styles.moon}`}>
            <PixelIcon name={day ? 'sun' : 'moon'} size={32} />
          </span>
          <p className={styles.cardText}>
            {profile.location} · <time>{time || '—'}</time> · {day ? 'Daytime' : 'Nighttime'}
          </p>
        </section>
      </div>

      <section className={`${styles.tile} ${styles.skills}`} data-reveal data-companion-anchor="about" data-companion-place="top below beside" data-spotlight style={reveal(3)} aria-label="Focus">
        <p className={styles.label}>Equipped skills</p>
        <ul role="list" className={styles.skillList}>
          {profile.focus.map((item) => (
            <li key={item}>
              <span className={styles.well}>
                {focusIcons[item] && <PixelIcon name={focusIcons[item]} size={32} />}
              </span>
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
