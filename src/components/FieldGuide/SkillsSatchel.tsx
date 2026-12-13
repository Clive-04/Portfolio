import { Fragment, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { abbr, POCKET_COLORS, routeCaption } from '../../content/fieldGuide'
import { projects } from '../../content/projects'
import { skillGroups } from '../../content/skills'
import type { Skill } from '../../content/types'
import { rowEnd, usePhone } from '../../lib/fieldGuide/usePhone'
import { Particles } from './Particles'
import { Scenery } from './Scenery'

const titleOf = (slug: string) => projects.find((p) => p.slug === slug)?.title ?? slug
const cssVars = (v: Record<string, string | number>) => v as CSSProperties

const madeWith = (assisted: string[]) => assisted.length ? `AI-assisted in ${assisted.map(titleOf).join(', ')}: built with AI coding agents under my direction and review.` : 'Built by hand in every quest shown.'

/** The inspector: which quests used the picked skill, drawn as a link map. */
function Inspect({ skill, group }: { skill: Skill; group: string }) {
  const assisted = skill.assisted ?? []
  return (
    <>
      <div className="head">
        <span className={`emblem big${assisted.length ? ' hollow' : ''}`} aria-hidden="true">{abbr(skill.name)}</span>
        <div><p className="cat">{group}</p><h3>{skill.name}</h3></div>
      </div>
      <p className="uses">Used in {skill.projects.length} of {projects.length} quests</p>
      <svg className="linkmap" viewBox="0 0 270 175" role="img" aria-label={`${skill.name} was used in ${skill.projects.map(titleOf).join(', ')}`}>
        <rect x="16" y="71" width="28" height="28" className="src" />
        {projects.map((q, k) => {
          const y = 22 + k * 42, on = skill.projects.includes(q.slug), ai = assisted.includes(q.slug)
          return (
            <g key={q.slug}>
              {on && <path pathLength={1} d={`M44 85 C 105 85, 105 ${y}, 156 ${y}`} className={`ln${ai ? ' ai' : ''}`} style={cssVars({ '--d': `${k * 120}ms` })} />}
              <rect x="158" y={y - 7} width="14" height="14" className={`pn${on ? ' on' : ''}${ai ? ' ai' : ''}`} transform={`rotate(45 165 ${y})`} />
              <text x="182" y={y + 4} className={`pt${on ? ' on' : ''}`}>{q.title}</text>
            </g>
          )
        })}
      </svg>
      <p className="note-ai">{madeWith(assisted)}</p>
    </>
  )
}

/** The phone inspector: opens under the picked skill's row, with the quests as a list. */
function Detail({ skill, right }: { skill: Skill; right: boolean }) {
  const assisted = skill.assisted ?? []
  return (
    <div className={`detail${right ? ' right' : ''}`} role="region" aria-label={`${skill.name} details`}>
      <h3>{skill.name}</h3>
      <p className="uses">Used in {skill.projects.length} of {projects.length} quests</p>
      <ul>
        {skill.projects.map((slug) => {
          const ai = assisted.includes(slug)
          return <li key={slug} className={ai ? 'ai' : undefined}><i aria-hidden="true" />{titleOf(slug)}<span>{ai ? 'AI-assisted' : 'Built'}</span></li>
        })}
      </ul>
      <p className="note-ai">{madeWith(assisted)}</p>
    </div>
  )
}

export function SkillsSatchel() {
  const [gi, setGi] = useState(0)
  const [ki, setKi] = useState(0)
  const phone = usePhone()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  // The tapped skill and where it sat, so closing the details above it never moves it.
  const tapped = useRef<{ el: HTMLElement; top: number } | null>(null)
  useLayoutEffect(() => {
    const t = tapped.current
    tapped.current = null
    const shift = t ? t.el.getBoundingClientRect().top - t.top : 0
    if (shift) scrollBy({ top: shift, behavior: 'instant' })
  }, [ki])
  const group = skillGroups[gi]
  const color = POCKET_COLORS[gi % POCKET_COLORS.length]
  const open = (i: number, focus = false) => {
    setGi(i)
    setKi(0)
    if (focus) tabs.current[i]?.focus()
  }
  const onKey = (e: KeyboardEvent) => {
    const d = ({ ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key]
    if (!d) return
    e.preventDefault()
    open((gi + d + skillGroups.length) % skillGroups.length, true)
  }

  return (
    <section className="area skills" id="skills" aria-labelledby="skills-title">
      <div className="rays fx" aria-hidden="true" />
      <Particles className="motes fx" count={10} seed={12} />
      <Scenery band="forest" seed={5} height={240} />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('skills')}</p>
          <h2 id="skills-title">Skills</h2>
          <p>My satchel. Open a pocket, then pick an item to see which quests used it.</p>
        </header>
        <div className="satchel window reveal">
          <div className="pockets" role="tablist" aria-label="Skill categories" onKeyDown={onKey}>
            {skillGroups.map((g, i) => (
              <button
                key={g.title}
                ref={(el) => { tabs.current[i] = el }}
                role="tab" type="button" data-sound="tab" id={`pk${i}`} aria-controls="items"
                aria-selected={i === gi} tabIndex={i === gi ? 0 : -1}
                style={cssVars({ '--c': POCKET_COLORS[i % POCKET_COLORS.length] })}
                onClick={() => open(i)}
              >
                <span className="sw" aria-hidden="true" />{g.title}<span className="n">{g.skills.length}</span>
              </button>
            ))}
          </div>
          <div className="items" id="items" role="tabpanel" aria-labelledby={`pk${gi}`} style={cssVars({ '--c': color })}>
            {group.skills.map((s, k) => (
              <Fragment key={`${gi}-${s.name}`}>
                <button
                  className={`item${s.assisted?.length ? ' assisted' : ''}`} type="button" data-sound="peek" aria-pressed={k === ki}
                  style={cssVars({ '--c': color, '--k': k })}
                  onClick={(e) => { if (phone && k !== ki) tapped.current = { el: e.currentTarget, top: e.currentTarget.getBoundingClientRect().top }; setKi(k) }}
                >
                  <span className="emblem" aria-hidden="true">{abbr(s.name)}</span>
                  <b>{s.name}</b>
                  <span className="uses-pips" aria-hidden="true">{projects.map((_, n) => <i key={n} className={n < s.projects.length ? 'on' : ''} />)}</span>
                </button>
                {phone && k === rowEnd(ki, group.skills.length) && <Detail key={ki} skill={group.skills[ki]} right={ki % 2 === 1} />}
              </Fragment>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">{group.skills[ki].name}</p>
          {!phone && (
            <div key={`${gi}-${ki}`} className="inspect swap" style={cssVars({ '--c': color })}>
              <Inspect skill={group.skills[ki]} group={group.title} />
            </div>
          )}
        </div>
        <p className="key"><span><i />Built</span><span><i className="hollow" />AI-assisted skill</span><span><i className="ai" />AI-assisted in that quest</span></p>
      </div>
    </section>
  )
}
