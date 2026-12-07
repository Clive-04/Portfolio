import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { Pending } from '../components/Pending/Pending'
import { profile } from '../content/profile'
import styles from '../App.module.css'

/** Parts both pages render the same way, so a change to one choice reaches both designs. */

const { resume } = profile.links

/** The hero's two calls to action: the résumé download, or Contact me until there is one. */
export function HeroActions() {
  return (
    <div className={styles.actions}>
      <ButtonLink href="#projects" icon="down">View projects</ButtonLink>
      {resume.href ? (
        <ButtonLink href={resume.href} variant="secondary" icon="down" download>
          {resume.label}
        </ButtonLink>
      ) : (
        <ButtonLink href="#contact" variant="secondary" icon="arrow">
          Contact me
        </ButtonLink>
      )}
    </div>
  )
}

/** The Résumé section's download, or a note until the PDF exists. */
export function ResumeDownload() {
  return resume.href ? (
    <div className={styles.actions}>
      <ButtonLink href={resume.href} icon="down" download>
        {resume.label}
      </ButtonLink>
    </div>
  ) : (
    <Pending>A downloadable PDF is on its way.</Pending>
  )
}
