import { useState, type CSSProperties, type PointerEvent } from 'react'
import { pageNumber, type CaseStudyPage } from '../../content/caseStudy'
import { cyberStatus } from '../../content/cyberpunk'
import type { FlowStep, Project } from '../../content/types'
import { ButtonLink } from '../ButtonLink/ButtonLink'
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

/**
 * Interactive v6 System Process Pipeline: horizontal 4-node bus with animated cyan/yellow data stream.
 * Clicking any node highlights it and updates the dashed detail readout bar below.
 */
function Pipeline({ steps }: { steps: FlowStep[] }) {
  const [selected, setSelected] = useState(0)
  const safeIdx = Math.min(selected, Math.max(0, steps.length - 1))
  const active = steps[safeIdx]

  return (
    <div className={styles.flowPipeline} data-pipeline>
      <div className={styles.flowHeader}>
        <span>LIVE SYSTEM PROCESS PIPELINE // CLICK ANY NODE</span>
        <span aria-hidden="true">DATA FLOW ACTIVE ●</span>
      </div>
      <div className={styles.flowTrack}>
        <div className={styles.flowBusLine} aria-hidden="true">
          <div className={styles.flowBusPulse} />
        </div>
        {steps.map((step, i) => (
          <button
            key={step.label}
            type="button"
            className={styles.flowNode}
            data-active={i === safeIdx ? '' : undefined}
            aria-pressed={i === safeIdx}
            onClick={(e) => {
              e.stopPropagation()
              setSelected(i)
            }}
          >
            <span className={styles.flowStep}>{String(i + 1).padStart(2, '0')} STAGE</span>
            <span className={styles.flowLabel}>{step.label}</span>
          </button>
        ))}
      </div>
      {active && (
        <div className={styles.flowDetailBar} aria-live="polite">
          <b>{String(safeIdx + 1).padStart(2, '0')} {active.label} →</b>
          <span>{active.detail}</span>
        </div>
      )}
    </div>
  )
}

/** The page's real content structured in v6 chamfered `.holoPlate` containers. */
function Body({ project, page }: { project: Project; page: CaseStudyPage }) {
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
          {!!project.flow?.length && <Pipeline steps={project.flow} />}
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
      <div className={styles.panelInner} inert={!front}>
        <i className={styles.interference} aria-hidden="true" />
        <header className={styles.panelHead}>
          <div className={styles.panelHeadL}>
            <b aria-hidden="true">{pageNumber(page.id)}</b>
            <h3>{page.label}</h3>
          </div>
          {page.id === 'did' && <span className={styles.scopePill}>{project.teamLabel}</span>}
        </header>
        <Body project={project} page={page} />
      </div>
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
