import type { ReactNode } from 'react'
import { nodeCode } from '../../content/cyberpunk'
import { sectionMotif, sections, type SectionId } from '../../content/sections'
import { usePreferences } from '../../lib/usePreferences'
import styles from './Section.module.css'

interface SectionProps {
  id: SectionId
  title: string
  /** Two-digit label shown above the title, e.g. "01". */
  index?: string
  intro?: string
  /** `band` = tinted background; `ink` = dark panel. */
  tone?: 'plain' | 'band' | 'ink'
  children: ReactNode
}

/** A page section with a linked heading, used by every part of the page. */
export function Section({ id, title, index, intro, tone = 'plain', children }: SectionProps) {
  const headingId = `${id}-heading`
  const motif = sectionMotif(id)
  const isCyberpunk = usePreferences().design === 'classic'
  const position = sections.findIndex((section) => section.id === id)
  const meta = sections[position]
  return (
    <section id={id} aria-labelledby={headingId} className={styles.section} data-tone={tone}>
      <div className={styles.inner}>
        <header className={styles.header} data-reveal data-companion-anchor={id} data-companion-place="ledge">
          {isCyberpunk ? (
            <>
              {/* Cyberpunk: "NODE 02 ── GIG ARCHIVE" (decorative), then the themed name with the short plain label (spec D9). */}
              <p className={styles.kicker} aria-hidden="true" data-kicker>
                {nodeCode(position)} ── {meta.cyber}
              </p>
              <h2 id={headingId} className={styles.title}>
                <span className={styles.cyberTitle}>{meta.cyber}</span>{' '}
                <span className={styles.plainTitle}>{meta.label}</span>
              </h2>
            </>
          ) : (
            <>
              {index && (
                <span className={styles.bigIndex} aria-hidden="true">
                  {index}
                </span>
              )}
              {/* Pixel design: "01 · Inventory". Decorative; the heading below is what assistive tech reads. */}
              {index && (
                <p className={styles.index} aria-hidden="true">
                  <span>{index}</span>
                  {motif && <span className={styles.motif}>{motif}</span>}
                </p>
              )}
              <h2 id={headingId} className={styles.title}>
                {title}
              </h2>
            </>
          )}
          {intro && <p className={styles.intro}>{intro}</p>}
        </header>
        {children}
      </div>
    </section>
  )
}
