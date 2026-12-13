import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { email } from '../../content/derived'
import { profile } from '../../content/profile'
import { playSound } from '../../lib/sound'
import { runCommand, typeDelays, type CliResult } from '../../lib/cli'
import { cpHooks } from '../../lib/cpHooks'
import { useEntrance } from '../../lib/useEntrance'
import { usePreferences } from '../../lib/usePreferences'
import { CYBER_PHONE, useMedia } from '../../lib/useMedia'
import styles from './CommsConsole.module.css'

const { github, linkedin, resume } = profile.links

interface Channel {
  id: string
  /** Plain-English label. */
  label: string
  /** The real address shown in the channel row. */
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
  if (email) list.push({ id: 'email', label: 'Email', addr: email, href: `mailto:${email}`, open: 'Write email', external: false, download: false, copy: email })
  if (github.href) list.push({ id: 'github', label: github.label, addr: bare(github.href), href: github.href, open: `Open ${github.label}`, external: true, download: false, copy: github.href })
  if (linkedin.href) list.push({ id: 'linkedin', label: linkedin.label, addr: bare(linkedin.href), href: linkedin.href, open: `Open ${linkedin.label}`, external: true, download: false, copy: linkedin.href })
  if (resume.href) list.push({ id: 'resume', label: 'Résumé', addr: resume.href.split('/').pop() ?? resume.href, href: resume.href, open: resume.label, external: false, download: true })
  return list
}

const TOKEN: Record<Exclude<CliResult['kind'], 'clear'>, string> = {
  ok: '[OK]',
  err: '[ERR]',
  info: '[INFO]',
}

const PROMPT_PAUSE_MS = 120
const OUTPUT_CHAR_MS = 4
const LINE_GAP_MS = 60
const MAX_SEQUENCE_MS = 1100

/**
 * Cyberpunk's Secure Comms CLI (FUI v6 spec 7.7): interactive `clive@netrunner:~$` console with
 * quick-command chips, free typing, session history, and text-node-only output. Starts in a clear
 * standby state (no command pre-selected) with explicit click-or-type guidance, and enters in two
 * stages: quick-command buttons appear first, then the command prompt panel slides down below.
 */
export function CommsConsole() {
  const { design } = usePreferences()
  const termRef = useRef<HTMLDivElement>(null)
  const phase = useEntrance(termRef)
  const phone = useMedia(CYBER_PHONE)
  const list = channels()
  const ids = list.map((c) => c.id)

  const [entry, setEntry] = useState<{ cmd: string; result: CliResult; run: number } | null>(null)
  const [settled, setSettled] = useState(true)
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const [status, setStatus] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  if (list.length === 0) return null

  /** Clear, then set on the next tick, so a repeat message is announced again; it fades out after about 3 s. */
  const say = (text: string) => {
    clearTimeout(timer.current)
    setStatus('')
    timer.current = setTimeout(() => {
      setStatus(text)
      timer.current = setTimeout(() => setStatus(''), 3000)
    }, 60)
  }

  const execute = (raw: string) => {
    const trimmed = raw.trim()
    const res = runCommand(raw, ids)
    setEntry((prev) => ({ cmd: trimmed || 'help', result: res, run: (prev?.run ?? 0) + 1 }))
    setSettled(res.kind === 'clear')
    playSound(res.kind === 'clear' ? 'back' : 'transmit')
    if (trimmed) {
      setHistory((h) => (h[h.length - 1] === trimmed ? h : [...h, trimmed]))
    }
    setHistIdx(-1)
    setInput('')

    if (res.kind === 'clear') {
      say('Console cleared.')
    } else if (res.kind === 'err') {
      say(res.lines[0] ?? 'Unknown command.')
    } else if (res.channels && res.channels.length === 1) {
      const ch = list.find((c) => c.id === res.channels?.[0])
      say(ch ? `${ch.label} channel open.` : res.lines[0] ?? '')
    } else {
      say(res.lines[0] ?? '')
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    execute(input)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      if (history.length === 0) return
      e.preventDefault()
      const next = histIdx < 0 ? history.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(next)
      setInput(history[next])
    } else if (e.key === 'ArrowDown') {
      if (histIdx < 0) return
      e.preventDefault()
      const next = histIdx + 1
      if (next >= history.length) {
        setHistIdx(-1)
        setInput('')
      } else {
        setHistIdx(next)
        setInput(history[next])
      }
    }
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

  // Compute typing timings so the full sequence always finishes within MAX_SEQUENCE_MS (1100 ms).
  const activeChannels = (entry?.result.channels ?? [])
    .map((id) => list.find((c) => c.id === id))
    .filter((c): c is Channel => Boolean(c))

  const cmdMs = entry ? typeDelays(entry.cmd, entry.run + 1).reduce((a, b) => a + b, 0) : 0
  const rawStarts: number[] = []
  const rawDurs: number[] = []
  let cursor = PROMPT_PAUSE_MS + cmdMs + LINE_GAP_MS
  for (const line of entry?.result.lines ?? []) {
    const dur = Math.max(40, line.length * OUTPUT_CHAR_MS)
    rawStarts.push(cursor)
    rawDurs.push(dur)
    cursor += dur + LINE_GAP_MS
  }
  const chStarts: number[] = []
  const chDurs: number[] = []
  for (const ch of activeChannels) {
    const dur = Math.max(40, ch.addr.length * OUTPUT_CHAR_MS)
    chStarts.push(cursor)
    chDurs.push(dur)
    cursor += dur + LINE_GAP_MS
  }
  const scale = cursor > MAX_SEQUENCE_MS ? MAX_SEQUENCE_MS / cursor : 1
  const scaledCmdDelay = Math.round(PROMPT_PAUSE_MS * scale)
  const scaledCmdDur = Math.max(30, Math.round(cmdMs * scale))
  const totalMs = Math.round(cursor * scale)

  const chips = [...ids, 'all', 'clear']
  const quickExamples = [...ids, 'all']
  const play = Boolean(entry && entry.run > 0 && entry.result.kind !== 'clear' && !settled)
  const showStandby = !entry || entry.result.kind === 'clear'

  return (
    <div
      ref={termRef}
      className={styles.term}
      data-term
      data-phase={phase}
      data-cp-chamfer="frame"
      onPointerDown={() => {
        if (!settled) setSettled(true)
      }}
      onKeyDownCapture={() => {
        if (!settled) setSettled(true)
      }}
    >
      <div className={styles.bar} aria-hidden="true">
        <span className={styles.barPath}>C:\CLV-04\COMMS&gt;</span>
        <span>SHELL // {list.length} DIRECT CHANNELS</span>
      </div>

      <div className={styles.cmds} role="group" aria-label="Quick commands">
        {chips.map((id, idx) => {
          const isCurrent = Boolean(entry && entry.cmd.toLowerCase() === id && entry.result.kind !== 'clear')
          return (
            <button
              key={id}
              type="button"
              className={styles.cmd}
              style={{ '--i': idx } as CSSProperties}
              aria-current={isCurrent ? 'true' : undefined}
              data-term-cmd={id}
              onClick={() => execute(id)}
              {...cpHooks(design, 'control')}
            >
              <span className={styles.cmdPrefix} aria-hidden="true">&gt; </span>
              {id}
            </button>
          )
        })}
      </div>

      {/* Stage 2 container: slides smoothly down from underneath the command buttons on entrance */}
      <div className={styles.consoleBody}>
        <div className={`${styles.log} ${play ? styles.play : ''}`} key={entry?.run ?? 0} data-term-log>
          {showStandby ? (
            <div className={styles.standby} data-term-standby>
              <div className={`${styles.row} ${styles.info}`}>
                <span className={styles.tok}>[READY]</span>
                <span className={styles.msg}>
                  {entry?.result.kind === 'clear'
                    ? 'Console cleared — ready for your next command.'
                    : `No channel selected yet. ${phone ? 'Tap' : 'Pick'} a command to open a link.`}
                </span>
              </div>
              {!phone && (
                <div className={styles.row}>
                  <span className={styles.tok}>[GUIDE]</span>
                  <span className={styles.msg}>
                    Click any quick command button above (
                    {quickExamples.map((name, i) => (
                      <span key={name}>
                        {i > 0 ? ', ' : ''}
                        <code>{name}</code>
                      </span>
                    ))}
                    ) or type it below and press <code>Enter</code>.
                  </span>
                </div>
              )}
              <div className={styles.row}>
                <span className={styles.tok}>[TIP]</span>
                <span className={styles.msg}>
                  {phone ? (
                    <>Tap <code>all</code> to show every contact channel at once.</>
                  ) : (
                    <>Run <code>all</code> to show every contact channel at once, or <code>help</code> to list all commands.</>
                  )}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.echo} data-term-echo>
                <span className={styles.prompt} aria-hidden="true">
                  <span className={styles.user}>clive@netrunner</span>
                  <span className={styles.path}>:~</span>
                  <span className={styles.sigil}>$</span>
                </span>
                <span
                  className={`${styles.ln} ${styles.type}`}
                  style={
                    {
                      '--n': Math.max(1, entry.cmd.length),
                      '--t': `${scaledCmdDur}ms`,
                      '--d': `${scaledCmdDelay}ms`,
                    } as CSSProperties
                  }
                >
                  {entry.cmd}
                </span>
              </div>

              {(() => {
                const kind = entry.result.kind
                if (kind === 'clear') return null
                return entry.result.lines.map((line, i) => (
                  <div
                    key={`${i}-${line}`}
                    className={`${styles.row} ${styles[kind]}`}
                    data-term-row={kind}
                    style={
                      {
                        '--n': Math.max(1, line.length),
                        '--t': `${Math.max(30, Math.round(rawDurs[i] * scale))}ms`,
                        '--d': `${Math.round(rawStarts[i] * scale)}ms`,
                      } as CSSProperties
                    }
                  >
                    <span className={styles.tok}>{TOKEN[kind]}</span>
                    <span className={`${styles.msg} ${styles.type}`}>{line}</span>
                  </div>
                ))
              })()}

              {activeChannels.map((ch, i) => (
                <div
                  key={ch.id}
                  className={`${styles.row} ${styles.channelRow}`}
                  data-term-channel={ch.id}
                  style={
                    {
                      '--n': Math.max(1, ch.addr.length),
                      '--t': `${Math.max(30, Math.round(chDurs[i] * scale))}ms`,
                      '--d': `${Math.round(chStarts[i] * scale)}ms`,
                    } as CSSProperties
                  }
                >
                  <span className={`${styles.tok} ${styles.channelTok}`}>[{ch.label.toUpperCase()}]</span>
                  <div className={styles.channelBody}>
                    <span className={`${styles.addr} ${styles.type}`} data-term-addr>
                      {ch.addr}
                    </span>
                    <span className={styles.acts}>
                      <a
                        className={`${styles.btn} ${styles.primary}`}
                        href={ch.href}
                        data-term-open
                        {...(ch.external && { target: '_blank', rel: 'noopener noreferrer' })}
                        {...(ch.download && { download: true })}
                        {...cpHooks(design, 'control')}
                      >
                        {ch.open}
                        {ch.external && <span className="visually-hidden"> (opens in a new tab)</span>}
                      </a>
                      {ch.copy && (
                        <button
                          type="button"
                          className={styles.btn}
                          data-term-copy
                          data-sound="confirm"
                          onClick={() => copy(ch)}
                          {...cpHooks(design, 'control')}
                        >
                          Copy<span className="visually-hidden"> {ch.label} address</span>
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        <form className={styles.promptBar} onSubmit={handleSubmit}>
          <span className={styles.prompt} aria-hidden="true">
            <span className={styles.user}>clive@netrunner</span>
            <span className={styles.path}>:~</span>
            <span className={styles.sigil}>$</span>
          </span>
          <input
            type="text"
            className={styles.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Command"
            placeholder={phone ? 'or type a command' : `type ${quickExamples.join(', ')}, or help...`}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            data-term-input
          />
          <span
            className={`${styles.caret} ${play ? styles.caretBlink : ''}`}
            style={{ '--d': `${totalMs}ms` } as CSSProperties}
            aria-hidden="true"
            data-caret
          />
          <button type="submit" className={phone ? styles.btn : `${styles.btn} ${styles.primary}`} {...cpHooks(design, 'control')}>
            Run <span aria-hidden="true">↵</span>
          </button>
        </form>

        <p className={styles.status} aria-live="polite" data-term-status>
          {status}
        </p>
      </div>
    </div>
  )
}
