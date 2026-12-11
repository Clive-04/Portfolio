import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { FIELD_SECTIONS } from '../../content/fieldGuide'
import { useWipe } from '../../lib/fieldGuide/useWipe'

// Areas already announced this page view; outlives a remount (returning from a quest).
const announced = new Set<string>(['route'])

/**
 * The expedition rail (a top strip on phones), the "new area" toast, and the
 * blinds wipe for every in-page area link (`a[data-wipe]` and the rail).
 */
export function Expedition({ current, percent }: { current: number; percent: number }) {
  const { cover } = useWipe()
  const seen = useRef(announced)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const area = FIELD_SECTIONS[current]
    if (seen.current.has(area.id)) return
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

  return (
    <>
      <div className={`area-toast${toast ? ' show' : ''}`} aria-hidden="true">
        <small>New area discovered</small>
        <strong>{toast}</strong>
      </div>
      <nav className="expedition" aria-label="Expedition progress" style={{ '--progress': (percent / 100).toFixed(3) } as CSSProperties}>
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
