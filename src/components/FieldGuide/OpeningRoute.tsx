import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { profile } from '../../content/profile'
import { rand } from '../../lib/fieldGuide/scenery'
import { Lumikit } from './Lumikit'
import { Particles } from './Particles'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function ridgePath(base: number, amp: number, step: number, seed: number) {
  const r = rand(seed)
  let d = `M0 180 V${base}`
  for (let x = 0; x <= 320; x += step) {
    const y = Math.round((base - Math.abs(Math.sin(x / 47 + seed) * Math.sin(x / 19 + seed * 2)) * amp + (r() - 0.5) * 5) / 3) * 3
    d += ` H${x} V${y}`
  }
  return `${d} H320 V180 Z`
}

function treesPath() {
  const r = rand(42)
  let d = ''
  for (let x = -4; x < 324; x += 6 + Math.floor(r() * 8)) {
    const h = 18 + Math.floor(r() * 22), top = 180 - h - 8
    for (let i = 0; i < h; i += 3) { const w = Math.max(1, Math.round((i / h) * 7)); d += `M${x - w} ${top + i}h${w * 2 + 1}v3h-${w * 2 + 1}z` }
  }
  return d
}

/** Twinkling pixel stars on a canvas; the loop only runs while the hero is on screen. */
function startStars(cv: HTMLCanvasElement, hero: HTMLElement) {
  {
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let stars: { x: number; y: number; s: number; p: number }[] = []
    let on = true, raf = 0
    const size = () => {
      cv.width = cv.clientWidth; cv.height = cv.clientHeight
      const r = rand(3)
      stars = Array.from({ length: 150 }, () => ({ x: r() * cv.width, y: r() * cv.height * 0.7, s: r() < 0.15 ? 3 : 2, p: r() * 6.28 }))
    }
    const draw = (t: number) => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (const s of stars) {
        ctx.globalAlpha = reducedMotion() ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(t / 1400 + s.p))
        ctx.fillStyle = s.s === 3 ? '#73e6e8' : '#f4f7f5'
        ctx.fillRect(s.x | 0, s.y | 0, s.s, s.s)
      }
    }
    const loop = (t: number) => { if (!on) return; draw(t); if (!reducedMotion()) raf = requestAnimationFrame(loop) }
    const onResize = () => { size(); draw(0) }
    size(); raf = requestAnimationFrame(loop)
    addEventListener('resize', onResize)
    const io = new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop) } })
    io.observe(hero)
    return () => { on = false; cancelAnimationFrame(raf); removeEventListener('resize', onResize); io.disconnect() }
  }
}

/** Pointer and scroll parallax for the hero layers (off under reduced motion). */
function useParallax(hero: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const layers = [...(hero.current?.querySelectorAll<HTMLElement>('.layer') ?? [])]
    let px = 0, py = 0, raf = 0
    const frame = () => {
      raf = 0
      if (reducedMotion() || scrollY > innerHeight * 1.2) return
      for (const l of layers) { const d = Number(l.dataset.depth); l.style.transform = `translate3d(${px * d * -0.4}px, ${py * d * -0.3 + scrollY * d * 0.012}px, 0)` }
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(frame) }
    const onMove = (e: PointerEvent) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; request() }
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('scroll', request, { passive: true })
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); removeEventListener('scroll', request) }
  }, [hero])
}

export function OpeningRoute() {
  const hero = useRef<HTMLElement>(null)
  const stars = useRef<HTMLCanvasElement>(null)
  const paths = useMemo(() => ({ far: ridgePath(120, 70, 5, 7), near: ridgePath(150, 45, 4, 21), trees: treesPath() }), [])
  useEffect(() => (stars.current && hero.current ? startStars(stars.current, hero.current) : undefined), [])
  useParallax(hero)

  return (
    <section ref={hero} className="hero intro" id="route" aria-labelledby="hero-title">
      <div className="layer sky" data-depth="0" aria-hidden="true" />
      <div className="layer stars-layer" data-depth="4" aria-hidden="true"><canvas id="stars" ref={stars} /></div>
      <div className="layer moon-layer" data-depth="8" aria-hidden="true"><div className="moon-glow" /><div className="moon" /></div>
      <div className="layer clouds fx" data-depth="12" aria-hidden="true">
        <svg viewBox="0 0 48 12" width="300" style={{ top: '18%' }} shapeRendering="crispEdges"><path d="M8 4h8V0h12v4h8v4h12v4H0V8h8z" /></svg>
        <svg viewBox="0 0 48 12" width="420" style={{ top: '32%' }} shapeRendering="crispEdges"><path d="M4 4h12V0h16v4h8v4h8v4H0V8h4z" /></svg>
        <svg viewBox="0 0 48 12" width="220" style={{ top: '9%' }} shapeRendering="crispEdges"><path d="M12 4h8V0h8v4h12v8H4V8h8z" /></svg>
      </div>
      <div className="layer ridge" data-depth="18" aria-hidden="true"><svg viewBox="0 0 320 180" preserveAspectRatio="none" shapeRendering="crispEdges"><path d={paths.far} fill="#132f4d" /></svg></div>
      <div className="layer ridge" data-depth="28" aria-hidden="true"><svg viewBox="0 0 320 180" preserveAspectRatio="none" shapeRendering="crispEdges"><path d={paths.near} fill="#0d2238" /></svg></div>
      <div className="layer" data-depth="36" aria-hidden="true"><Particles className="fireflies fx" count={14} /></div>
      <div className="layer ridge" data-depth="44" aria-hidden="true">
        <svg viewBox="0 0 320 180" preserveAspectRatio="none" shapeRendering="crispEdges"><path d={paths.trees} fill="#060f1b" /><rect y="170" width="320" height="10" fill="#060f1b" /></svg>
      </div>
      <div className="wrap hero-inner">
        <div>
          <p className="hero-name"><span>{profile.name}</span><span>{profile.title}</span></p>
          <h1 id="hero-title">Building digital worlds people want to explore</h1>
          <p className="lede">{profile.headline}</p>
          <p className="status">{profile.status} in {profile.location}</p>
          <div className="ctas">
            <a className="btn btn--primary" href="#trainer" data-wipe>Enter the Field Guide</a>
            <a className="btn btn--ghost" href="#quests" data-wipe>View Quests</a>
          </div>
        </div>
        <div className="creature-stage">
          <p className="encounter-tag"><b>Lumikit</b>Your guide, lantern type</p>
          <Lumikit label="Lumikit, an original fox-like creature with leaf ears and a lantern tail" />
          <div className="rock" aria-hidden="true" />
        </div>
      </div>
      <a className="scroll-cue" href="#trainer" data-wipe>Scroll to explore</a>
    </section>
  )
}
