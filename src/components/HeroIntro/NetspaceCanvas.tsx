import { useEffect, useRef, type RefObject } from 'react'
import type { HeroDiveStage } from './heroDive'

interface NetspaceCanvasProps {
  /** Hero `<section>` observed for visibility so rAF pauses when scrolled away. */
  hostRef: RefObject<HTMLElement | null>
  /** Live dive stage drives warp speed without recreating the canvas loop. */
  stage: HeroDiveStage
  /** Normalized pointer coordinates (-1..1) and active state shared with HeroIntro. */
  pointerRef: RefObject<{ x: number; y: number; active: boolean }>
  className?: string
}

interface NetNode {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  phase: number
  yellow: boolean
}

interface DataPulse {
  rail: number
  progress: number
  speed: number
  yellow: boolean
}

const REDUCED_MQ = '(prefers-reduced-motion: reduce)'
const FORCED_MQ = '(forced-colors: active)'

function warpForStage(stage: HeroDiveStage): number {
  switch (stage) {
    case 'forge':
      return 1.85
    case 'unfold':
      return 2.2
    case 'align':
    case 'seat':
      return 2.9
    case 'locked':
      return 0.25
    case 'warp':
      return 9.5
    default:
      return 1.0
  }
}

/**
 * Interactive Cyberpunk Netspace backdrop rendered on an HTML5 2D canvas:
 * 1. Advancing 3D perspective floor grid with gentle pointer parallax
 * 2. Drifting neural constellation nodes with pointer-reactive cyan/yellow telemetry links
 * 3. Travelling data packets gliding along the perspective rails
 * 4. Dive-reactive hyperspace warp streaks surging radially during the Hero -> Node 01 handoff
 *
 * Pauses completely when `#top` is off-screen or tab is hidden, responds dynamically to
 * `prefers-reduced-motion` / `forced-colors` media changes, draws one calm static frame
 * under reduced motion, and clears cleanly under forced colors.
 */
export function NetspaceCanvas({ hostRef, stage, pointerRef, className }: NetspaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HeroDiveStage>(stage)
  useEffect(() => {
    stageRef.current = stage
  }, [stage])

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMql = window.matchMedia(REDUCED_MQ)
    const forcedMql = window.matchMedia(FORCED_MQ)

    let w = 0
    let h = 0
    let dpr = 1
    let seededWidth = 0
    let nodes: NetNode[] = []
    let pulses: DataPulse[] = []
    let rafId = 0
    let visible = true
    let gridPhase = 0
    let warp = 1.0
    let px = 0
    let py = 0
    let lastTime = performance.now()

    const seedScene = (width: number, height: number) => {
      seededWidth = width
      const count = Math.min(36, Math.max(18, Math.floor((width * height) / 36000)))
      nodes = Array.from({ length: count }, (_, i) => {
        const angle = i * 2.39996
        const rad = Math.sqrt((i + 0.5) / count)
        return {
          x: width * (0.5 + Math.cos(angle) * rad * 0.48),
          y: height * (0.48 + Math.sin(angle) * rad * 0.46),
          vx: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 5) * 0.032),
          vy: (i % 3 === 0 ? -1 : 1) * (0.09 + (i % 4) * 0.028),
          r: 1.3 + (i % 3) * 0.45,
          phase: i * 0.7,
          yellow: i % 9 === 0,
        }
      })
      pulses = Array.from({ length: 5 }, (_, i) => ({
        rail: (i * 3 + 2) % 14,
        progress: (i * 0.21) % 1,
        speed: 0.22 + (i % 3) * 0.07,
        yellow: i % 2 === 1,
      }))
    }

    const resize = () => {
      const rect = host.getBoundingClientRect()
      const nextW = Math.max(1, Math.round(rect.width || window.innerWidth))
      const nextH = Math.max(1, Math.round(rect.height || window.innerHeight))
      const prevW = w
      const prevH = h
      w = nextW
      h = nextH
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (nodes.length === 0 || Math.abs(w - seededWidth) > 160) {
        seedScene(w, h)
      } else if (prevW > 0 && prevH > 0) {
        const scaleX = w / prevW
        const scaleY = h / prevH
        for (const n of nodes) {
          n.x *= scaleX
          n.y *= scaleY
        }
      }
    }

    const drawFrame = (dtSec: number, nowSec: number, isReduced: boolean) => {
      const curStage = isReduced ? 'idle' : stageRef.current
      if (curStage === 'idle' && warp > 1.05) warp = 1.0
      const targetWarp = warpForStage(curStage)
      const warpEase = curStage === 'warp' ? 0.14 : curStage === 'locked' ? 0.22 : 0.06
      warp += (targetWarp - warp) * warpEase

      const ptr = pointerRef.current
      const pointerLive = !isReduced && curStage === 'idle' && ptr.active
      const targetPx = pointerLive ? ptr.x : 0
      const targetPy = pointerLive ? ptr.y : 0
      px += (targetPx - px) * 0.08
      py += (targetPy - py) * 0.08

      ctx.clearRect(0, 0, w, h)

      const cx = w * 0.5
      const cy = h * 0.46
      const horizonY = h * 0.58 + py * 10
      const vanishX = cx + px * 26

      // 1. Ambient atmospheric horizon glow
      const glow = ctx.createRadialGradient(vanishX, horizonY * 0.92, 10, vanishX, horizonY * 0.92, Math.max(w, h) * 0.56)
      const glowBoost = curStage === 'locked' || curStage === 'warp' ? 0.14 : 0.08
      glow.addColorStop(0, curStage === 'locked' ? `rgba(245, 233, 0, ${glowBoost * 0.7})` : `rgba(0, 240, 255, ${glowBoost})`)
      glow.addColorStop(0.45, 'rgba(0, 240, 255, 0.035)')
      glow.addColorStop(1, 'rgba(5, 6, 8, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)

      // 2. Perspective Netspace Grid Floor (bottom 42% of viewport)
      const rails = 14
      const floorH = h - horizonY
      const gridAlpha = curStage === 'align' || curStage === 'seat' ? 0.15 : 0.11

      // Horizon hairline
      const hLine = ctx.createLinearGradient(0, horizonY, w, horizonY)
      hLine.addColorStop(0, 'rgba(0, 240, 255, 0)')
      hLine.addColorStop(0.5, `rgba(0, 240, 255, ${gridAlpha * 1.4})`)
      hLine.addColorStop(1, 'rgba(0, 240, 255, 0)')
      ctx.strokeStyle = hLine
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, horizonY)
      ctx.lineTo(w, horizonY)
      ctx.stroke()

      // Single vertical gradient shared across all perspective rails (modulated by globalAlpha)
      const sharedRailGrad = ctx.createLinearGradient(0, horizonY, 0, h)
      sharedRailGrad.addColorStop(0, 'rgba(0, 240, 255, 0)')
      sharedRailGrad.addColorStop(0.35, `rgba(0, 240, 255, ${(gridAlpha * 0.55).toFixed(3)})`)
      sharedRailGrad.addColorStop(1, `rgba(0, 240, 255, ${gridAlpha.toFixed(3)})`)
      ctx.strokeStyle = sharedRailGrad
      ctx.lineWidth = 1
      for (let i = 0; i <= rails; i++) {
        const u = (i / rails) * 2 - 1
        const bottomX = vanishX + u * w * 1.15
        ctx.globalAlpha = 1 - Math.min(1, Math.abs(u) * 0.65)
        ctx.beginPath()
        ctx.moveTo(vanishX, horizonY)
        ctx.lineTo(bottomX, h)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      // Advancing horizontal depth rungs
      gridPhase = (gridPhase + dtSec * 0.16 * warp) % 1
      const rungCount = 10
      for (let i = 0; i < rungCount; i++) {
        const t = (i + gridPhase) / rungCount
        const depth = t * t
        const y = horizonY + depth * floorH
        const alpha = depth * gridAlpha
        if (alpha < 0.005) continue
        ctx.strokeStyle = `rgba(0, 240, 255, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
      }

      // 3. Travelling Telemetry Packets along perspective rails
      for (const p of pulses) {
        if (!isReduced) {
          p.progress += dtSec * p.speed * Math.max(0.4, Math.min(warp, 4))
          if (p.progress > 1) {
            p.progress -= 1
            p.rail = (p.rail + 5) % (rails + 1)
          }
        }
        const u = (p.rail / rails) * 2 - 1
        const bottomX = vanishX + u * w * 1.15
        const d0 = p.progress * p.progress
        const d1 = Math.max(0, p.progress - 0.07) ** 2
        const x0 = vanishX + (bottomX - vanishX) * d0
        const y0 = horizonY + floorH * d0
        const x1 = vanishX + (bottomX - vanishX) * d1
        const y1 = horizonY + floorH * d1
        const a = Math.min(0.48, d0 * 0.65)
        ctx.strokeStyle = p.yellow ? `rgba(245, 233, 0, ${a.toFixed(3)})` : `rgba(0, 240, 255, ${a.toFixed(3)})`
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x0, y0)
        ctx.stroke()
      }

      // 4. Interactive Neural Constellation & Dive Hyperspace Warp Streaks
      const pointerScreenX = (px * 0.5 + 0.5) * w
      const pointerScreenY = (py * 0.5 + 0.5) * h
      const pullTowardCenter = curStage === 'forge' || curStage === 'unfold' || curStage === 'align' || curStage === 'seat'
      const warpStreaks = curStage === 'warp'

      if (!isReduced) {
        for (const n of nodes) {
          if (warpStreaks) {
            const dx = n.x - cx
            const dy = n.y - cy
            const dist = Math.hypot(dx, dy) || 1
            const step = dtSec * 140 * warp
            n.x += (dx / dist) * step
            n.y += (dy / dist) * step
            if (n.x < -40 || n.x > w + 40 || n.y < -40 || n.y > h + 40) {
              const ang = Math.atan2(dy, dx) + 0.35
              n.x = cx + Math.cos(ang) * (24 + (n.phase % 40))
              n.y = cy + Math.sin(ang) * (24 + (n.phase % 40))
            }
          } else {
            n.x += n.vx * Math.min(warp, 2.5) * (dtSec * 60)
            n.y += n.vy * Math.min(warp, 2.5) * (dtSec * 60)
            if (pullTowardCenter) {
              n.x += (cx - n.x) * dtSec * 0.22
              n.y += (cy - n.y) * dtSec * 0.22
            }
            if (n.x < -12) n.x = w + 12
            else if (n.x > w + 12) n.x = -12
            if (n.y < -12) n.y = h + 12
            else if (n.y > h + 12) n.y = -12
          }
        }
      }

      if (!warpStreaks) {
        const linkDist = 138
        const linkDistSq = linkDist * linkDist
        ctx.lineWidth = 0.9
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i]
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j]
            const dx = a.x - b.x
            const dy = a.y - b.y
            const d2 = dx * dx + dy * dy
            if (d2 > linkDistSq) continue
            const alpha = (1 - Math.sqrt(d2) / linkDist) * 0.13
            ctx.strokeStyle = `rgba(0, 240, 255, ${alpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      const cursorRadius = 190
      let yellowLinks = 0
      for (const n of nodes) {
        if (warpStreaks) {
          const dx = n.x - cx
          const dy = n.y - cy
          const dist = Math.hypot(dx, dy) || 1
          const streak = Math.min(62, 16 + warp * 4.5)
          const tx = n.x - (dx / dist) * streak
          const ty = n.y - (dy / dist) * streak
          const a = Math.min(0.45, 0.18 + (dist / Math.max(w, h)) * 0.32)
          ctx.strokeStyle = n.yellow ? `rgba(245, 233, 0, ${a.toFixed(3)})` : `rgba(0, 240, 255, ${a.toFixed(3)})`
          ctx.lineWidth = n.yellow ? 1.8 : 1.3
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(n.x, n.y)
          ctx.stroke()
          continue
        }

        let boost = 0
        if (pointerLive) {
          const pd = Math.hypot(n.x - pointerScreenX, n.y - pointerScreenY)
          if (pd < cursorRadius) {
            boost = 1 - pd / cursorRadius
            const isYellow = yellowLinks < 2 && boost > 0.45
            if (isYellow) yellowLinks++
            ctx.strokeStyle = isYellow
              ? `rgba(245, 233, 0, ${(boost * 0.24).toFixed(3)})`
              : `rgba(0, 240, 255, ${(boost * 0.22).toFixed(3)})`
            ctx.lineWidth = isYellow ? 1.1 : 0.85
            ctx.beginPath()
            ctx.moveTo(pointerScreenX, pointerScreenY)
            ctx.lineTo(n.x, n.y)
            ctx.stroke()
          }
        }

        const pulse = isReduced ? 0.85 : 0.65 + 0.35 * Math.sin(nowSec * 1.4 + n.phase)
        const alpha = Math.min(0.55, (0.2 + boost * 0.32) * pulse)
        ctx.fillStyle = n.yellow && boost > 0.3
          ? `rgba(245, 233, 0, ${(alpha * 1.15).toFixed(3)})`
          : `rgba(0, 240, 255, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r + boost * 0.8, 0, Math.PI * 2)
        ctx.fill()
      }

      if (pointerLive) {
        const spot = ctx.createRadialGradient(pointerScreenX, pointerScreenY, 0, pointerScreenX, pointerScreenY, 210)
        spot.addColorStop(0, 'rgba(0, 240, 255, 0.085)')
        spot.addColorStop(0.55, 'rgba(0, 240, 255, 0.025)')
        spot.addColorStop(1, 'rgba(0, 240, 255, 0)')
        ctx.fillStyle = spot
        ctx.fillRect(pointerScreenX - 210, pointerScreenY - 210, 420, 420)
      }
    }

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const tick = (now: number) => {
      if (!visible || document.hidden || forcedMql.matches || reducedMql.matches) {
        rafId = 0
        return
      }
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      drawFrame(dtSec, now / 1000, false)
      rafId = requestAnimationFrame(tick)
    }

    const syncMode = () => {
      stopLoop()
      resize()
      if (forcedMql.matches) {
        ctx.clearRect(0, 0, w, h)
        return
      }
      if (reducedMql.matches) {
        warp = 1.0
        drawFrame(0, 0, true)
        return
      }
      if (visible && !document.hidden) {
        if (stageRef.current === 'idle') warp = 1.0
        lastTime = performance.now()
        rafId = requestAnimationFrame(tick)
      }
    }

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            visible = entries[0]?.isIntersecting ?? true
            if (visible) {
              if (stageRef.current === 'idle') warp = 1.0
              syncMode()
            } else {
              stopLoop()
            }
          },
          { threshold: 0.02 },
        )
      : null
    io?.observe(host)

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize()
          if (reducedMql.matches && !forcedMql.matches) drawFrame(0, 0, true)
        })
      : null
    ro?.observe(host)

    const onVisibility = () => {
      if (document.hidden) stopLoop()
      else syncMode()
    }
    const onResizeFallback = () => {
      resize()
      if (reducedMql.matches && !forcedMql.matches) drawFrame(0, 0, true)
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (!ro) window.addEventListener('resize', onResizeFallback)
    reducedMql.addEventListener('change', syncMode)
    forcedMql.addEventListener('change', syncMode)
    syncMode()

    return () => {
      stopLoop()
      io?.disconnect()
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      if (!ro) window.removeEventListener('resize', onResizeFallback)
      reducedMql.removeEventListener('change', syncMode)
      forcedMql.removeEventListener('change', syncMode)
    }
  }, [hostRef, pointerRef])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
