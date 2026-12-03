import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { cpHooks } from '../../lib/cpHooks'
import { usePreferences } from '../../lib/usePreferences'
import styles from './CommsConsole.module.css'

const { github, linkedin, resume } = profile.links

interface Channel {
  id: string
  /** Plain-English button label. */
  label: string
  /** The themed command echoed in the log, beside the plain label. */
  command: string
  /** The real address shown after the handshake. */
  addr: string
  href: string
  open: string
  external: boolean
  download: boolean
  /** What Copy puts on the clipboard. Absent: no Copy button. */
  copy?: string
}

/** `https://github.com/Clive-04` -> `github.com/Clive-04`. */
const bare = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

/** The channels, all from src/content. The email is assembled at render time (derived.ts), never a build-time string. */
function channels(): Channel[] {
  const list: Channel[] = []
  if (email) list.push({ id: 'email', label: 'Email', command: 'ping email', addr: email, href: `mailto:${email}`, open: 'Write email', external: false, download: false, copy: email })
  if (github.href) list.push({ id: 'github', label: github.label, command: 'ping github', addr: bare(github.href), href: github.href, open: `Open ${github.label}`, external: true, download: false, copy: github.href })
  if (linkedin.href) list.push({ id: 'linkedin', label: linkedin.label, command: 'ping linkedin', addr: bare(linkedin.href), href: linkedin.href, open: `Open ${linkedin.label}`, external: true, download: false, copy: linkedin.href })
  if (resume.href) list.push({ id: 'resume', label: 'Résumé', command: 'pull résumé', addr: resume.href.split('/').pop() ?? resume.href, href: resume.href, open: resume.label, external: false, download: true })
  return list
}

/**
 * Cyberpunk's Secure comms (shard reader spec V10): a terminal. Running a channel prints a short
 * handshake, then the real address with Open and Copy. Email is open from the start, so the real
 * address and links are in the DOM before anything runs. The handshake is a one-shot CSS reveal:
 * each line types out through a stepped clip-path, then Open and Copy fade in. The text is in the DOM
 * from the first frame, and reduced motion prints it at once.
 */
export function CommsConsole() {
  const { design } = usePreferences()
  const list = channels()
  const [shown, setShown] = useState({ id: list[0]?.id, run: 0 })
  const [status, setStatus] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const channel = list.find((c) => c.id === shown.id)
  if (!channel) return null

  /** Clear, then set on the next tick, so a repeat message is announced again; it fades out after about 3 s. */
  const say = (text: string) => {
    clearTimeout(timer.current)
    setStatus('')
    timer.current = setTimeout(() => {
      setStatus(text)
      timer.current = setTimeout(() => setStatus(''), 3000)
    }, 60)
  }

  const run = (c: Channel) => {
    setShown((s) => ({ id: c.id, run: s.run + 1 }))
    say(`${c.label} channel open.`)
  }

  const copy = async (c: Channel) => {
    if (!c.copy) return
    try {
      await navigator.clipboard.writeText(c.copy)
      say(`Copied ${c.copy} to the clipboard.`)
    } catch {
      say(`Copy blocked here. Select it instead: ${c.copy}`)
    }
  }

  const code = `CH-${String(list.indexOf(channel) + 1).padStart(2, '0')}`

  // Each line is as wide as its text, so a stepped clip-path reveals one character per step; the next line starts when it ends.
  const texts = [`> ${channel.command}`, `  SYN → ${code} … ACK`, `  channel open: ${channel.label}`, channel.addr]
  let at = 0
  const typed = texts.map((text) => {
    const duration = text.length * 9
    const style = { '--n': text.length, '--t': `${duration}ms`, '--d': `${at}ms` } as CSSProperties
    at += duration + 40
    return style
  })
  const actsStyle = { '--d': `${at}ms` } as CSSProperties

  return (
    <div className={styles.term} data-term data-reveal>
      <div className={styles.bar} aria-hidden="true">
        <span>comms ~ channels</span>
        <span>{list.length} channels</span>
      </div>
      <div className={styles.cmds} role="group" aria-label="Channels">
        {list.map((c) => (
          <button key={c.id} type="button" className={styles.cmd} aria-current={c.id === channel.id ? 'true' : undefined} data-term-cmd={c.id} onClick={() => run(c)} {...cpHooks(design, 'control')}>
            <span aria-hidden="true">&gt; </span>
            {c.label}
          </button>
        ))}
      </div>
      <div className={`${styles.log} ${shown.run > 0 ? styles.play : ''}`} key={shown.run} data-term-log>
        <span className={`${styles.ln} ${styles.type}`} style={typed[0]} aria-hidden="true">
          {texts[0]}
        </span>
        <span className={`${styles.ln} ${styles.type} ${styles.dim}`} style={typed[1]} aria-hidden="true">
          {texts[1]}
        </span>
        <span className={`${styles.ln} ${styles.type} ${styles.ok}`} style={typed[2]}>
          {texts[2]}
        </span>
        <span className={`${styles.ln} ${styles.type} ${styles.addr}`} style={typed[3]} data-term-addr>
          {texts[3]}
        </span>
        <span className={`${styles.ln} ${styles.acts}`} style={actsStyle}>
          <a
            className={`${styles.btn} ${styles.primary}`}
            href={channel.href}
            data-term-open
            {...(channel.external && { target: '_blank', rel: 'noopener noreferrer' })}
            {...(channel.download && { download: true })}
            {...cpHooks(design, 'control')}
          >
            {channel.open}
            {channel.external && <span className="visually-hidden"> (opens in a new tab)</span>}
          </a>
          {channel.copy && (
            <button type="button" className={styles.btn} data-term-copy onClick={() => copy(channel)} {...cpHooks(design, 'control')}>
              Copy<span className="visually-hidden"> {channel.label} address</span>
            </button>
          )}
        </span>
      </div>
      <p className={styles.status} aria-live="polite" data-term-status>
        {status}
      </p>
    </div>
  )
}
