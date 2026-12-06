import { useEffect, useRef, useState } from 'react'
import { sections } from '../content/sections'
import { GLITCH_MS, SETTLE_MS, decideGlitch, initialGlitchState } from './glitch'
import { fits, isJumping } from './sectionStack'

const ids: string[] = sections.map((section) => section.id)
const PLAIN = ['(prefers-reduced-motion: reduce)', '(forced-colors: active)']
/** How often a held-back arrival (cooldown, jump in flight) asks again. */
const RETRY_MS = 50

function decodeHash() {
  try {
    return decodeURIComponent(location.hash.slice(1))
  } catch {
    return ''
  }
}

/**
 * Plays the arrival glitch on the section that becomes active (FUI v6 spec 7.2): sets `data-glitch` and
 * `data-glitch-dir` on its `[data-scene]` for 300 ms (styles/cyberpunk-glitch.css does the rest), then
 * calls `onArrive`. Phones, short screens and 4-core-or-fewer devices get the lite tier.
 */
export function useSectionGlitch(activeId: string | null, atTop: boolean, onArrive: (id: string, dir: 'up' | 'down') => void) {
  const arrive = useRef(onArrive)
  useEffect(() => {
    arrive.current = onArrive
  })
  const state = useRef(initialGlitchState())
  const left = useRef(false)
  const clear = useRef<{ scene: Element; timer: number } | null>(null)
  // Decided once on mount.
  const [slow] = useState(() => (navigator.hardwareConcurrency || Infinity) <= 4)

  // A first-load #hash names where the page starts, so it never glitches; dropped once the page leaves the top.
  const [start] = useState(() => (ids.includes(decodeHash()) ? decodeHash() : null))

  useEffect(() => {
    if (!atTop) left.current = true
    // At the top the observer may still name the last section seen; the page is on the first one.
    const id = atTop ? ((!left.current && start) || ids[0]) : activeId
    if (!id) return
    const since = performance.now()
    let timer = 0
    const tick = () => {
      const now = performance.now()
      const before = state.current
      const { fire, state: next } = decideGlitch({ ...before, jumping: isJumping() }, id, now - since, now, atTop)
      state.current = { ...next, jumping: false }
      if (fire) {
        if (PLAIN.some((q) => window.matchMedia(q).matches)) return
        const dir = ids.indexOf(id) > ids.indexOf(before.committed ?? id) ? 'down' : 'up'
        const scene = document.querySelector(`[data-scene="${id}"]`)
        if (clear.current) {
          clearTimeout(clear.current.timer)
          clear.current.scene.removeAttribute('data-glitch')
        }
        if (scene) {
          scene.setAttribute('data-glitch', slow || !fits({ w: window.innerWidth, h: window.innerHeight }) ? 'lite' : '1')
          scene.setAttribute('data-glitch-dir', dir)
          clear.current = {
            scene,
            timer: window.setTimeout(() => {
              scene.removeAttribute('data-glitch')
              scene.removeAttribute('data-glitch-dir')
              clear.current = null
            }, GLITCH_MS),
          }
        }
        arrive.current(id, dir)
      } else if (!atTop && state.current.committed !== id) {
        timer = window.setTimeout(tick, RETRY_MS)
      }
    }
    timer = window.setTimeout(tick, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [activeId, atTop, slow, start])

  useEffect(
    () => () => {
      if (!clear.current) return
      clearTimeout(clear.current.timer)
      clear.current.scene.removeAttribute('data-glitch')
      clear.current.scene.removeAttribute('data-glitch-dir')
    },
    [],
  )
}
