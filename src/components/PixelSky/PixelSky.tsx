import { useEffect, useRef } from 'react'
import {
  LAYER_FACTORS, addEffect, backingSize, createScene, isSkyClick, parallaxOffset, skyScale, stepScene,
} from '../../lib/sky.ts'
import { usePreferences } from '../../lib/usePreferences'
import { drawScene } from './draw.ts'
import styles from './PixelSky.module.css'

type Point = { x: number; y: number }

export function PixelSky() {
  const ref = useRef<HTMLCanvasElement>(null)
  const { colorTheme } = usePreferences()

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

    let scene = createScene(colorTheme, 1, 1, 7)
    let scale = 0
    let cursor: Point | null = null

    // Sizes the canvas to the window. The scene is rebuilt only when its width or scale
    // changes; a height-only change (phone address bar) keeps clouds, birds and effects.
    const fit = () => {
      const nextScale = skyScale(window.innerWidth, window.innerHeight)
      const { w, h } = backingSize(window.innerWidth, window.innerHeight, nextScale)
      canvas.width = w
      canvas.height = h
      canvas.style.width = `${w * nextScale}px`
      canvas.style.height = `${h * nextScale}px`
      ctx.imageSmoothingEnabled = false // resizing the canvas resets this
      if (w !== scene.w || nextScale !== scale) {
        scene = createScene(colorTheme, w, h, 7)
      } else {
        // The horizon hangs from the bottom, so lit windows move with it.
        for (const win of scene.windows) win.y += h - scene.h
        scene.h = h
      }
      scale = nextScale
    }

    const render = () => {
      const view = { w: scene.w, h: scene.h }
      const offsets = Object.fromEntries(
        Object.entries(LAYER_FACTORS).map(([key, factor]) => [
          key, parallaxOffset(factor, cursor, view, reduced.matches ? 0 : window.scrollY),
        ]),
      ) as Parameters<typeof drawScene>[2]
      drawScene(ctx, scene, offsets, scene.time)
    }

    // Starts the loop and listeners for the current motion preference; returns cleanup.
    const start = () => {
      fit()
      if (reduced.matches) {
        render()
        return () => {}
      }

      let raf = 0
      let last = 0
      const tick = (now: number) => {
        // Clamp so a backgrounded tab does not teleport the actors.
        stepScene(scene, last ? Math.min(100, now - last) : 0, cursor)
        last = now
        render()
        raf = requestAnimationFrame(tick)
      }
      const onVisibility = () => {
        cancelAnimationFrame(raf)
        last = 0
        if (!document.hidden) raf = requestAnimationFrame(tick)
      }
      const onMove = (e: PointerEvent) => { cursor = { x: e.clientX / scale, y: e.clientY / scale } }
      const onDown = (e: PointerEvent) => {
        if (isSkyClick(e.target instanceof Element ? e.target : null)) addEffect(scene, e.clientX / scale, e.clientY / scale)
      }

      onVisibility()
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown)
      document.addEventListener('visibilitychange', onVisibility)
      return () => {
        cancelAnimationFrame(raf)
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerdown', onDown)
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }

    let stop = start()
    const restart = () => { stop(); stop = start() }
    // Resizing clears the canvas; the running loop repaints next frame, the static frame needs a redraw.
    const onResize = () => { fit(); if (reduced.matches) render() }
    window.addEventListener('resize', onResize)
    reduced.addEventListener('change', restart)
    return () => {
      stop()
      window.removeEventListener('resize', onResize)
      reduced.removeEventListener('change', restart)
    }
  }, [colorTheme])

  return <canvas ref={ref} className={styles.sky} aria-hidden="true" />
}
