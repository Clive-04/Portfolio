import { useEffect, useRef } from 'react'
import { CYBER_PROFILE_TAG, cyberHeroActions } from '../../content/cyberpunk'
import { profile } from '../../content/profile'
import { decode } from '../../lib/decode'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { IdentityCard } from '../IdentityCard/IdentityCard'
import { KineticName } from '../KineticName/KineticName'
import styles from './ReaderHero.module.css'

const { resume } = profile.links

/** A themed action label with its plain words visible beside it (D1, WCAG 2.5.3). */
function ActionLabel({ themed, plain }: { themed: string; plain: string }) {
  return (
    <span className={styles.label}>
      <span data-hero-label>{themed}</span>{' '}
      <span className={styles.plain} data-hero-plain>
        {plain}
      </span>
    </span>
  )
}

/**
 * The Shard Reader's hero (shard reader spec 7.4; interactions spec I5, I7; v2 spec 5.1):
 * the hologram card (portrait, the page's h1, role, status; the gate docks onto it), the
 * profile tag, the headline, and two themed actions. On
 * press (pointer or Enter) each action's themed label decodes; the decode runs
 * on an aria-hidden copy, so the real label never changes.
 */
export function ReaderHero() {
  const actions = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = actions.current
    if (!box) return
    const off = new AbortController()
    function run(target: EventTarget | null) {
      const label = (target as Element | null)?.closest('a')?.querySelector<HTMLElement>('[data-hero-label]')
      if (!label) return
      // The copy is fixed to the screen: a scroll (the jump to #projects) or unmounting ends it early.
      const press = new AbortController()
      const stop = () => press.abort()
      window.addEventListener('scroll', stop, { once: true, signal: press.signal })
      off.signal.addEventListener('abort', stop, { once: true, signal: press.signal })
      void decode(label, { signal: press.signal }).then(stop)
    }
    box.addEventListener('pointerdown', (e) => e.button === 0 && run(e.target), { signal: off.signal })
    box.addEventListener('keydown', (e) => e.key === 'Enter' && !e.repeat && run(e.target), { signal: off.signal })
    return () => off.abort()
  }, [])

  return (
    <section id="top" aria-labelledby="hero-heading" className={styles.hero}>
      <IdentityCard variant="hero" name={<KineticName id="hero-heading" name={profile.name} className={styles.name} />} />
      <div className={styles.copy}>
        <p className={styles.tag} aria-hidden="true">
          {CYBER_PROFILE_TAG}
        </p>
        <p className={styles.headline}>{profile.headline}</p>
        <div ref={actions} className={styles.actions}>
          <ButtonLink href="#projects" icon="down">
            <ActionLabel themed={cyberHeroActions.projects} plain="View projects" />
          </ButtonLink>
          {resume.href ? (
            <ButtonLink href={resume.href} variant="secondary" icon="down" download>
              <ActionLabel themed={cyberHeroActions.resume} plain={resume.label} />
            </ButtonLink>
          ) : (
            <ButtonLink href="#contact" variant="secondary" icon="arrow">
              <ActionLabel themed={cyberHeroActions.resume} plain="Contact me" />
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  )
}
