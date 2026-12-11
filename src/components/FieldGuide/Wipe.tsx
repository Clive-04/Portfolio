import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { WipeContext } from '../../lib/fieldGuide/useWipe'
import { HOLD, tileOrder, type WipeKind } from '../../lib/fieldGuide/transitions'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type Phase = 'in' | 'out' | null

export function WipeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ kind: WipeKind; phase: Phase; cols: number; rows: number }>({ kind: 'blinds', phase: null, cols: 0, rows: 0 })
  const busy = useRef(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const cover = useCallback((kind: WipeKind, then: () => void) => {
    // A second request while the screen is covered is dropped: running both would jump twice.
    if (busy.current) return
    if (reducedMotion()) { then(); return }
    busy.current = true
    // A new wipe owns the overlay; the last one's out-phase timer must not end it early.
    timers.current.forEach(clearTimeout)
    timers.current = []
    setState({ kind, phase: 'in', cols: Math.ceil(innerWidth / 64), rows: Math.ceil(innerHeight / 64) })
    timers.current.push(window.setTimeout(() => {
      then()
      busy.current = false
      requestAnimationFrame(() => setState((s) => ({ ...s, phase: 'out' })))
      timers.current.push(window.setTimeout(() => setState((s) => ({ ...s, phase: null })), 900))
    }, HOLD[kind]))
  }, [])

  const { kind, phase, cols, rows } = state
  let pieces: ReactNode = null
  if (phase) {
    if (kind === 'tiles') pieces = tileOrder(cols, rows).map((d, i) => <i key={i} style={{ '--d': d.toFixed(3) } as CSSProperties} />)
    else if (kind === 'blinds') pieces = Array.from({ length: 12 }, (_, n) => <i key={n} style={{ '--n': n, '--o': n % 2 ? 'right' : 'left' } as CSSProperties} />)
    else pieces = <i />
  }
  return (
    <WipeContext.Provider value={{ cover }}>
      {children}
      <div
        className={phase ? `wipe k-${kind} ${phase}` : 'wipe'}
        style={kind === 'tiles' && phase ? ({ '--cols': cols, '--rows': rows } as CSSProperties) : undefined}
        aria-hidden="true"
      >
        {pieces}
      </div>
    </WipeContext.Provider>
  )
}
