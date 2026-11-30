import type { ReactNode } from 'react'
import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { Icon, type IconName } from '../Icon/Icon'
import styles from './CommsConsole.module.css'

const { github, linkedin, resume } = profile.links

/** A row's content: the decorative channel code, the label, and an optional readout under it. */
function Row({ code, icon, readout, children }: { code: number; icon?: IconName; readout?: string; children: ReactNode }) {
  return (
    <span className={styles.item}>
      <span className={styles.code} aria-hidden="true">
        CH {String(code).padStart(2, '0')}
      </span>
      <span className={styles.text}>
        <span className={styles.name}>
          {icon && <Icon name={icon} className={styles.mark} />}
          {children}
        </span>
        {readout && <span className={styles.readout}>{readout}</span>}
      </span>
    </span>
  )
}

/**
 * Cyberpunk's Secure comms console (shard reader spec SR6): one row per
 * channel, each row one large link (the whole row is the hit area) with the
 * same address as Pixel's contact buttons. Email is the only filled row.
 * The email is assembled at render time (derived.ts), never a build-time string.
 */
export function CommsConsole() {
  // Plain strings, so the narrowing from the checks holds inside the closures below.
  const [linkedinHref, githubHref, resumeHref] = [linkedin.href, github.href, resume.href]
  const rows = [
    email && { key: 'email', link: (code: number) => <ButtonLink href={`mailto:${email}`} variant="light" icon="mail"><Row code={code} readout={email}>Email me</Row></ButtonLink> },
    linkedinHref && { key: 'linkedin', link: (code: number) => <ButtonLink href={linkedinHref} variant="ghost" external><Row code={code} icon="linkedin">{linkedin.label}</Row></ButtonLink> },
    githubHref && { key: 'github', link: (code: number) => <ButtonLink href={githubHref} variant="ghost" external><Row code={code} icon="github">{github.label}</Row></ButtonLink> },
    resumeHref && { key: 'resume', link: (code: number) => <ButtonLink href={resumeHref} variant="ghost" icon="down" download><Row code={code}>{resume.label}</Row></ButtonLink> },
  ].filter((row) => !!row)

  return (
    <ul role="list" className={styles.console}>
      {rows.map((row, index) => (
        <li key={row.key} className={styles.row} data-reveal>
          {row.link(index + 1)}
        </li>
      ))}
    </ul>
  )
}
