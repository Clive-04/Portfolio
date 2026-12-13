import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { FIELD_SECTIONS } from '../../content/fieldGuide'
import { usePhone } from '../../lib/fieldGuide/usePhone'
import { useWipe } from '../../lib/fieldGuide/useWipe'
import { DisplayControls } from '../DisplayControls/DisplayControls'

// Areas already announced this page view; outlives a remount (returning from a quest).
const announced = new Set<string>(['route'])

/**
 * The expedition rail with its "new area" toast (on phones, a top strip that names
 * the area and opens a menu of every area plus the display controls), and the
 * blinds wipe for every in-page area link (`a[data-wipe]` and the rail).
 */
export function Expedition({ current, percent }: { current: number; percent: number }) {
  const { cover } = useWipe()
  const phone = usePhone()
  const seen = useRef(announced)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const area = FIELD_SECTIONS[current]
    if (seen.current.has(area.id)) { setToast(null); return }
    seen.current.add(area.id)
    setToast(area.label)
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [current])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-wipe], .expedition a')
      const hash = a?.getAttribute('href')
      const target = hash?.startsWith('#') ? document.querySelector<HTMLElement>(hash) : null
      if (!target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      e.preventDefault()
      cover('blinds', () => {
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
        history.replaceState(history.state, '', hash)
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [cover])

  const progress = { '--progress': (percent / 100).toFixed(3) } as CSSProperties
  if (phone) return <Strip current={current} percent={percent} isNew={toast !== null} style={progress} />

  return (
    <>
      <div className={`area-toast${toast ? ' show' : ''}`} aria-hidden="true">
        <small>New area discovered</small>
        <strong>{toast}</strong>
      </div>
      <nav className="expedition" aria-label="Expedition progress" style={progress}>
        <p className="meter">Explored <b>{percent}%</b></p>
        <div className="track">
          <span className="fill" aria-hidden="true" />
          <ol>
            {FIELD_SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className={i < current ? 'visited' : undefined} aria-current={i === current ? 'true' : undefined}>
                  <span className="label">{s.label}</span>
                  <span className="dot" />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>
    </>
  )
}

/** The phone strip: the current area's name opens the menu. */
function Strip({ current, percent, isNew, style }: { current: number; percent: number; isNew: boolean; style: CSSProperties }) {
  const [open, setOpen] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    // A tap outside closes it, and so does tabbing on into the page it covers.
    const onLeave = (e: Event) => { if (!nav.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onLeave)
    document.addEventListener('focusin', onLeave)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onLeave)
      document.removeEventListener('focusin', onLeave)
    }
  }, [open])

  return (
    <nav ref={nav} className="expedition" aria-label="Expedition progress" style={style}>
      <button ref={toggle} className={`strip-btn${isNew ? ' new' : ''}`} type="button" aria-expanded={open} aria-controls="area-menu" onClick={() => setOpen(!open)}>
        <span className="dia" aria-hidden="true" />
        {isNew && <small>New area:</small>}
        <span>{FIELD_SECTIONS[current].label}</span>
        <span className="caret" aria-hidden="true" />
      </button>
      <p className="meter">Explored <b>{percent}%</b></p>
      <span className="fill" aria-hidden="true" />
      <div className="area-menu" id="area-menu" hidden={!open}>
        <ol>
          {FIELD_SECTIONS.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className={i < current ? 'visited' : undefined} aria-current={i === current ? 'true' : undefined} onClick={() => setOpen(false)}>
                <i aria-hidden="true" />{s.label}
              </a>
            </li>
          ))}
        </ol>
        <div className="fg-controls"><DisplayControls /></div>
      </div>
    </nav>
  )
}
