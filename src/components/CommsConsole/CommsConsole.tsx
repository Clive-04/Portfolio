import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import styles from './CommsConsole.module.css'

const { github, linkedin, resume } = profile.links

/**
 * Cyberpunk's Secure comms console (shard reader spec SR6): one row per
 * channel, each a real link with the same address as Pixel's contact buttons.
 * The email is assembled at render time (derived.ts), never a build-time string.
 */
export function CommsConsole() {
  const rows = [
    email && { key: 'email', readout: email, link: <ButtonLink href={`mailto:${email}`} variant="light" icon="mail">Email me</ButtonLink> },
    linkedin.href && { key: 'linkedin', link: <ButtonLink href={linkedin.href} variant="ghost" leadingIcon="linkedin" external>{linkedin.label}</ButtonLink> },
    github.href && { key: 'github', link: <ButtonLink href={github.href} variant="ghost" leadingIcon="github" external>{github.label}</ButtonLink> },
    resume.href && { key: 'resume', link: <ButtonLink href={resume.href} variant="ghost" icon="down" download>{resume.label}</ButtonLink> },
  ].filter((row) => !!row)

  return (
    <ul role="list" className={styles.console}>
      {rows.map((row, index) => (
        <li key={row.key} className={styles.row} data-reveal>
          <span className={styles.code} aria-hidden="true">
            CH {String(index + 1).padStart(2, '0')}
          </span>
          {row.link}
          {'readout' in row && <span className={styles.readout}>{row.readout}</span>}
        </li>
      ))}
    </ul>
  )
}
