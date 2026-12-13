import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { pageNumber, type CaseStudyPage } from '../../content/caseStudy'
import { cyberStatus } from '../../content/cyberpunk'
import type { FlowStep, Project } from '../../content/types'
import { pipelineTransition } from '../../lib/pipeline'
import { ButtonLink } from '../ButtonLink/ButtonLink'
import { playSound } from '../../lib/sound'
import { CYBER_PHONE, useMedia } from '../../lib/useMedia'
import styles from './HoloViewer.module.css'

const plainStatus = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned' } as const

interface HoloPanelProps {
  project: Project
  page: CaseStudyPage
  /** 0-based index of this panel (for ARIA tabpanel linkage). */
  panelIndex?: number
  /** "Panel 4 of 5: What I did": its place among the panels shown. */
  label: string
  front: boolean
  style: CSSProperties
  /** A side panel was clicked: bring it to the front. */
  onPick: () => void
}

/** Never an empty list: no items, no markup. */
function Bullets({ items }: { items: string[] }) {
  return items.length > 0 ? (
    <ul className={styles.bullets}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  ) : null
}

/** Verified architecture stage metadata per project (strictly matching projects.ts facts). */
const FLOW_META: Record<string, { step: string; tech: string; arrow: string }[]> = {
  careertrack: [
    { step: '01 INGEST', tech: 'Vercel / Proxy', arrow: 'JWT Cookie' },
    { step: '02 API CORE', tech: 'Render / FastAPI', arrow: 'Job + CV' },
    { step: '03 AI ENGINE', tech: 'Gemini / Gap', arrow: 'Score + Gaps' },
    { step: '04 STORAGE', tech: 'Supabase RLS', arrow: 'Persisted' },
  ],
  'pasa-buy': [
    { step: '01 REQUEST', tech: 'CI4 / TalkJS', arrow: 'Claimed' },
    { step: '02 RECEIPT', tech: 'Private Upload', arrow: 'Approved' },
    { step: '03 SETTLE', tech: 'Atomic Centavos', arrow: '10% Fee' },
    { step: '04 AUDIT', tech: '233 Tests / CI', arrow: 'Verified' },
  ],
  pedalya: [
    { step: '01 BOOKING', tech: 'Laravel / Blade', arrow: 'Slot Held' },
    { step: '02 PAYMENT', tech: 'Maya + Hook', arrow: 'Confirmed' },
    { step: '03 SYNC', tech: 'Google OAuth', arrow: 'Event Sent' },
    { step: '04 SHOP OPS', tech: 'Live Tracking', arrow: 'Updated' },
  ],
  smartfeather: [
    { step: '01 SENSORS', tech: 'ESP32 + Kotlin', arrow: 'Telemetry' },
    { step: '02 ALERTS', tech: 'Laravel / FCM', arrow: 'Push Alert' },
    { step: '03 RULE + AI', tech: 'Rules + 4o-mini', arrow: 'Guidance' },
    { step: '04 PORTALS', tech: 'Manager / Admin', arrow: 'Live Ops' },
  ],
}

type CableState = 'idle' | 'charging' | 'lit' | 'retracting'
type NodePulse = 'origin' | 'relay' | 'ignite'

interface CableSlot {
  state: CableState
  durationMs: number
  runKey: number
}

interface PulseSlot {
  kind: NodePulse
  key: number
}

const STILL_MEDIA = '(prefers-reduced-motion: reduce), (forced-colors: active)'

function makeCables(count: number, activeIdx: number): CableSlot[] {
  return Array.from({ length: Math.max(0, count - 1) }, (_, i) => ({
    state: i < activeIdx ? 'lit' : 'idle',
    durationMs: 220,
    runKey: 0,
  }))
}

/**
 * Interactive v6 System Process Pipeline: discrete inter-card cables with
 * sequenced card -> cable -> next-card energy animation and synced description
 * text transitions. Respects reduced-motion and forced-colors by snapping cleanly.
 */
function Pipeline({ slug, steps, front }: { slug: string; steps: FlowStep[]; front: boolean }) {
  const phone = useMedia(CYBER_PHONE)
  const [targetIdx, setTargetIdx] = useState(0)
  const [litIdx, setLitIdx] = useState(0)
  const [displayedIdx, setDisplayedIdx] = useState(0)
  const [copyKey, setCopyKey] = useState(0)
  const [cables, setCables] = useState<CableSlot[]>(() => makeCables(steps.length, 0))
  const [pulses, setPulses] = useState<Record<number, PulseSlot>>({})
  const timersRef = useRef<number[]>([])
  const runIdRef = useRef(0)
  const wasFrontRef = useRef(false)

  const rootRef = useRef<HTMLDivElement>(null)
  /** The signal's arrival, from a timer: not once the viewer has started to close. */
  const arrived = () => {
    if (!rootRef.current?.closest('[data-closing]')) playSound('ignite')
  }

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }

  const schedule = (ms: number, fn: () => void) => {
    timersRef.current.push(window.setTimeout(fn, ms))
  }

  useEffect(() => () => clearTimers(), [])

  // Trigger a clean initial ignition when landing on "How it works", and snap cleanly when leaving.
  useEffect(() => {
    if (front && !wasFrontRef.current) {
      wasFrontRef.current = true
      clearTimers()
      if (!window.matchMedia(STILL_MEDIA).matches) {
        const key = ++runIdRef.current
        setPulses({ [safeTarget]: { kind: 'ignite', key } })
        setCopyKey(key)
        schedule(260, () => setPulses({}))
      }
    } else if (!front && wasFrontRef.current) {
      wasFrontRef.current = false
      clearTimers()
      setLitIdx(safeTarget)
      setDisplayedIdx(safeTarget)
      setCables(makeCables(steps.length, safeTarget))
      setPulses({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front])

  const maxIdx = Math.max(0, steps.length - 1)
  const safeTarget = Math.min(targetIdx, maxIdx)
  const safeLit = Math.min(litIdx, maxIdx)
  const safeDisplayed = Math.min(displayedIdx, maxIdx)
  const active = steps[safeDisplayed]
  const meta = FLOW_META[slug] ?? []
  const nextIdx = (safeTarget + 1) % steps.length

  function goToStage(next: number) {
    const clamped = Math.max(0, Math.min(next, maxIdx))
    clearTimers()
    const runId = ++runIdRef.current
    const reduced = window.matchMedia(STILL_MEDIA).matches

    // Moving, the cue is the current running along the cables.
    playSound(reduced || clamped === safeLit ? 'select' : 'signal')

    if (reduced) {
      setTargetIdx(clamped)
      setLitIdx(clamped)
      setDisplayedIdx(clamped)
      setCables(makeCables(steps.length, clamped))
      setPulses({})
      return
    }

    const from = safeLit
    setTargetIdx(clamped)
    const plan = pipelineTransition(from, clamped)

    if (plan.direction === 'same') {
      setCables(makeCables(steps.length, clamped))
      setDisplayedIdx(clamped)
      setPulses({ [clamped]: { kind: 'ignite', key: runId } })
      setCopyKey(runId)
      schedule(plan.finishAt, () => setPulses({}))
      return
    }

    if (plan.direction === 'forward') {
      // Snap baseline cables to match `from`, then pulse origin card before sending signal.
      setCables((prev) =>
        prev.map((c, idx) => ({
          ...c,
          state: idx < from ? 'lit' : 'idle',
        })),
      )
      setPulses({ [from]: { kind: 'origin', key: runId } })

      plan.hops.forEach((hop, idx) => {
        const isLast = idx === plan.hops.length - 1
        schedule(hop.startAt, () => {
          setCables((prev) =>
            prev.map((c, i) =>
              i === hop.cable ? { state: 'charging', durationMs: hop.durationMs, runKey: runId * 10 + i } : c,
            ),
          )
        })
        schedule(hop.arriveAt, () => {
          setCables((prev) => prev.map((c, i) => (i === hop.cable ? { ...c, state: 'lit' } : c)))
          setLitIdx(hop.stage)
          if (isLast) arrived()
          setPulses({ [hop.stage]: { kind: isLast ? 'ignite' : 'relay', key: runId * 10 + hop.stage } })
          if (isLast) {
            setDisplayedIdx(clamped)
            setCopyKey(runId)
          }
        })
      })

      schedule(plan.finishAt, () => setPulses({}))
      return
    }

    // Backward jump or Replay from 01: retract downstream cables right-to-left, then ignite target.
    setCables((prev) =>
      prev.map((c, idx) => ({
        ...c,
        state: idx < from ? 'lit' : 'idle',
      })),
    )

    plan.hops.forEach((hop, idx) => {
      const isLast = idx === plan.hops.length - 1
      schedule(hop.startAt, () => {
        setCables((prev) =>
          prev.map((c, i) =>
            i === hop.cable ? { state: 'retracting', durationMs: hop.durationMs, runKey: runId * 10 + i } : c,
          ),
        )
      })
      schedule(hop.arriveAt, () => {
        setCables((prev) => prev.map((c, i) => (i === hop.cable ? { ...c, state: 'idle' } : c)))
        setLitIdx(hop.stage)
        if (isLast) {
          arrived()
          setPulses({ [clamped]: { kind: 'ignite', key: runId } })
          setDisplayedIdx(clamped)
          setCopyKey(runId)
        }
      })
    })

    schedule(plan.finishAt, () => setPulses({}))
  }

  return (
    <div ref={rootRef} className={styles.flowPipeline} data-pipeline>
      <div className={styles.flowHeader}>
        <span>{phone ? 'TAP A STAGE' : 'LIVE SYSTEM PROCESS PIPELINE // CLICK ANY STAGE'}</span>
        <span aria-hidden="true">STAGE {String(safeLit + 1).padStart(2, '0')}/{String(steps.length).padStart(2, '0')} ●</span>
      </div>
      <div className={styles.flowTrack}>
        {steps.map((step, i) => {
          const info = meta[i]
          const stepTag = info?.step ?? `${String(i + 1).padStart(2, '0')} STAGE`
          const passed = i < safeLit
          const isActive = i === safeLit
          const pulse = pulses[i]
          const cable = cables[i]

          return (
            <Fragment key={step.label}>
              <button
                type="button"
                className={styles.flowNode}
                data-active={isActive ? '' : undefined}
                data-passed={passed ? '' : undefined}
                data-pulse={pulse?.kind}
                aria-pressed={i === safeTarget}
                onClick={(e) => {
                  e.stopPropagation()
                  goToStage(i)
                }}
              >
                {pulse && <i key={pulse.key} className={styles.flowNodeGlint} data-pulse={pulse.kind} aria-hidden="true" />}
                <span className={styles.flowStep}>{stepTag}</span>
                <span className={styles.flowLabel}>{step.label}</span>
                {info?.tech && <span className={styles.flowTech}>{info.tech}</span>}
              </button>
              {cable && (
                <div
                  className={styles.flowLink}
                  data-cable={cable.state}
                  style={{ '--cable-ms': `${cable.durationMs}ms` } as CSSProperties}
                  aria-hidden="true"
                >
                  <span className={styles.flowArrowLabel}>{info?.arrow ?? 'DATA'}</span>
                  <div className={styles.flowCable}>
                    <span className={styles.flowPin} />
                    <span className={styles.flowWire}>
                      <i key={`fill-${cable.runKey}-${cable.state}`} className={styles.flowWireFill} />
                      {cable.state === 'charging' && (
                        <i key={`spark-${cable.runKey}`} className={styles.flowWireSpark} />
                      )}
                    </span>
                    <span className={styles.flowPin} />
                  </div>
                  <span className={styles.flowArrowGlyph}>▸▸</span>
                </div>
              )}
            </Fragment>
          )
        })}
      </div>
      {active && (
        <div className={styles.flowDetailBar}>
          {copyKey > 0 && <i key={`glint-${copyKey}`} className={styles.flowBarGlint} aria-hidden="true" />}
          <div className={styles.flowDetailLive} aria-live="polite">
            <div key={`copy-${safeDisplayed}-${copyKey}`} className={styles.flowDetailCopy}>
              <b className={styles.flowDetailStep}>
                {meta[safeDisplayed]?.step ?? `${String(safeDisplayed + 1).padStart(2, '0')} ${active.label}`} →
              </b>{' '}
              <span className={styles.flowDetailText}>{active.detail}</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.flowNextBtn}
            onClick={(e) => {
              e.stopPropagation()
              goToStage(nextIdx)
            }}
          >
            {safeTarget < steps.length - 1 ? `Next: ${steps[nextIdx].label} ▸` : 'Replay from 01 ↻'}
          </button>
        </div>
      )}
    </div>
  )
}

/** The page's real content structured in v6 chamfered `.holoPlate` containers. */
function Body({ project, page, front }: { project: Project; page: CaseStudyPage; front: boolean }) {
  switch (page.id) {
    case 'img': {
      const shot = project.screenshots[0]
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          {shot && (
            <div className={styles.shot}>
              <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} decoding="async" />
            </div>
          )}
          <div className={`${styles.holoPlate} ${styles.previewBar}`}>
            <div className={styles.previewCopy}>
              <div className={styles.previewStatus}>
                {cyberStatus[project.status]} · {plainStatus[project.status]} · {project.teamLabel}
              </div>
              <p>{project.summary}</p>
            </div>
            <div className={styles.links}>
              {project.links.live && (
                <ButtonLink href={project.links.live} size="sm" external>
                  Live site
                </ButtonLink>
              )}
              {project.links.repository && (
                <ButtonLink href={project.links.repository} variant="secondary" size="sm" leadingIcon="github" external>
                  GitHub
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      )
    }
    case 'what':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <div className={styles.split2}>
            <div className={`${styles.holoPlate} ${styles.plateWarn}`}>
              <h4>PROBLEM</h4>
              <p>{project.problem}</p>
            </div>
            <div className={styles.holoPlate}>
              <h4>SOLUTION</h4>
              <p>{project.summary}</p>
            </div>
          </div>
          {project.features.length > 0 && (
            <div className={styles.holoPlate}>
              <h4>CORE CAPABILITIES</h4>
              <Bullets items={project.features} />
            </div>
          )}
        </div>
      )
    case 'how':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          {!!project.flow?.length && <Pipeline slug={project.slug} steps={project.flow} front={front} />}
          {project.stack.length > 0 && (
            <div className={styles.holoPlate}>
              <h4>TECH STACK</h4>
              <ul role="list" className={styles.chips}>
                {project.stack.map((tech) => (
                  <li key={tech.name} data-core={tech.evidence === 'confirmed' ? '' : undefined}>
                    {tech.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )
    case 'did': {
      const { owned = [], team = [], ai = [] } = project.ownership ?? {}
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <div className={styles.split2}>
            <div className={styles.holoPlate}>
              <h4>OWNED &amp; BUILT BY ME</h4>
              {owned.length > 0 ? <Bullets items={owned} /> : project.role ? <p>{project.role}</p> : null}
            </div>
            <div className={`${styles.holoPlate} ${styles.plateWarn}`}>
              <h4>TEAM &amp; COLLABORATION SEAM</h4>
              {team.length > 0 ? (
                <Bullets items={team} />
              ) : (
                <p>{project.collaboration || 'Solo project — designed, built, tested, and deployed end to end.'}</p>
              )}
            </div>
          </div>
          {ai.length > 0 && (
            <div className={`${styles.holoPlate} ${styles.plateAi}`}>
              <h4>AI-ASSISTED PASS (DIRECTED &amp; REVIEWED)</h4>
              <Bullets items={ai} />
            </div>
          )}
        </div>
      )
    }
    case 'proof':
      return (
        <div className={styles.body} tabIndex={0} role="region" aria-label={page.label}>
          <div className={styles.split2}>
            <div className={styles.holoPlate}>
              <h4>VERIFIED PROOF</h4>
              <Bullets items={project.validation} />
            </div>
            <div className={`${styles.holoPlate} ${styles.plateWarn}`}>
              <h4>HONEST LIMITS</h4>
              <Bullets items={project.limitations} />
            </div>
          </div>
          <div className={styles.links}>
            {project.links.live && (
              <ButtonLink href={project.links.live} size="sm" external>
                Visit live site
              </ButtonLink>
            )}
            {project.links.repository && (
              <ButtonLink href={project.links.repository} variant="secondary" size="sm" leadingIcon="github" external>
                Inspect GitHub repo
              </ButtonLink>
            )}
            {project.links.history && (
              <ButtonLink href={project.links.history} variant="secondary" size="sm" leadingIcon="github" external>
                Original history
              </ButtonLink>
            )}
          </div>
        </div>
      )
  }
}

/** The hover edge glow follows a mouse pointer around the frame (V6e + v6 Fresnel specular). */
function glow(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const panel = event.currentTarget
  const r = panel.getBoundingClientRect()
  panel.style.setProperty('--mx', `${(((event.clientX - r.left) / r.width) * panel.offsetWidth).toFixed(0)}px`)
  panel.style.setProperty('--my', `${(((event.clientY - r.top) / r.height) * panel.offsetHeight).toFixed(0)}px`)
}

function unglow(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--mx')
  event.currentTarget.style.removeProperty('--my')
}

/**
 * One floating 3-plane Fresnel hologram panel (mockup v6 + shard reader spec V6e).
 * Front panel carries a depth-offset blueprint backplane (`translateZ(-34px)`), Fresnel glass midplane,
 * slow interference drift bar, and floating cyan/yellow L-brackets.
 */
export function HoloPanel({ project, page, panelIndex, label, front, style, onPick }: HoloPanelProps) {
  return (
    <section
      id={front && panelIndex !== undefined ? `holo-panel-${panelIndex}` : undefined}
      role={front && panelIndex !== undefined ? 'tabpanel' : undefined}
      aria-labelledby={front && panelIndex !== undefined ? `holo-tab-${panelIndex}` : undefined}
      className={styles.panel}
      data-page={page.id}
      data-front={front ? '' : undefined}
      aria-roledescription={front ? undefined : 'slide'}
      aria-label={front && panelIndex !== undefined ? undefined : label}
      aria-hidden={front ? undefined : true}
      style={style}
      onClick={front ? undefined : onPick}
      onPointerMove={glow}
      onPointerLeave={unglow}
    >
      {front && <div className={styles.backplane} aria-hidden="true" />}
      <div className={styles.panelInner} inert={!front} data-inner>
        <i className={styles.interference} aria-hidden="true" />
        <header className={styles.panelHead}>
          <div className={styles.panelHeadL}>
            <b aria-hidden="true">{pageNumber(page.id)}</b>
            <h3>{page.label}</h3>
          </div>
          {page.id === 'did' && <span className={styles.scopePill}>{project.teamLabel}</span>}
        </header>
        <Body project={project} page={page} front={front} />
      </div>
      {/* The projector's print line: it sweeps up the glass while the page is drawn in behind it. */}
      <i className={styles.printBeam} aria-hidden="true" data-beam />
      <span className={styles.frame} aria-hidden="true" data-frame>
        <i className={styles.scan} data-scan />
      </span>
      <span className={styles.ticks} aria-hidden="true" data-ticks>
        <i />
        <i />
        <i />
        <i />
      </span>
    </section>
  )
}
