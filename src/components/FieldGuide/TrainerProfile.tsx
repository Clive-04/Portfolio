import { useRef, useState } from 'react'
import { routeCaption } from '../../content/fieldGuide'
import { profile } from '../../content/profile'
import { projects } from '../../content/projects'
import { published } from '../../content/derived'
import { skillGroups } from '../../content/skills'
import { FairTent, FairWheel } from './NightFair'
import { Scenery } from './Scenery'

const { education, links } = profile
const track = education.program.split('–')[1]?.trim() ?? education.program
const stats = [
  { value: projects.length, label: 'Quests' },
  { value: published.length, label: 'Badges' },
  { value: skillGroups.reduce((n, g) => n + g.skills.length, 0), label: 'Skills' },
  { value: projects.filter((p) => p.links.live).length, label: 'Live apps' },
]

/** About, as a trainer license that flips to its back for the full details. */
export function TrainerProfile() {
  const [flipped, setFlipped] = useState(false)
  const frontFlip = useRef<HTMLButtonElement>(null)
  const backFlip = useRef<HTMLButtonElement>(null)
  const flip = () => {
    const on = !flipped
    setFlipped(on)
    // The other face becomes interactive on the next frame.
    requestAnimationFrame(() => (on ? backFlip : frontFlip).current?.focus({ preventScroll: true }))
  }
  const face = (front: boolean) => ({ 'aria-hidden': front === flipped, inert: front === flipped })

  return (
    <section className="area trainer" id="trainer" aria-labelledby="trainer-title">
      <div className="aurora fx" aria-hidden="true" />
      <div className="stars-bg" aria-hidden="true" />
      <FairWheel />
      <Scenery band="camp" seed={11} height={240} />
      <FairTent />
      <div className="wrap">
        <header className="area-head reveal">
          <p className="route-no">{routeCaption('trainer')}</p>
          <h2 id="trainer-title">About me</h2>
        </header>
        <div className="about-grid">
          <figure className="portrait reveal from-left">
            <span className="corner tl" aria-hidden="true" /><span className="corner br" aria-hidden="true" />
            <div className="frame">
              <div className="stage">
                <span className="moonlet" aria-hidden="true" /><span className="stars-bg" aria-hidden="true" />
                <Scenery band="camp" seed={4} />
                {profile.hologram && <img src={profile.hologram.src} alt={profile.hologram.alt} width={profile.hologram.width} height={profile.hologram.height} />}
              </div>
              <figcaption className="plate"><b>{profile.name}</b><span>{profile.title}</span></figcaption>
            </div>
          </figure>
          <div className="reveal from-right">
            <p className="lede-about">{profile.about[0]}</p>
            <div className={`license${flipped ? ' flipped' : ''}`} id="license">
              <div className="license-inner">
                <div className="license-face front" {...face(true)}>
                  <div className="license-head"><p>Trainer license</p><p className="no">Since {education.years.split(' ')[0]}</p></div>
                  <p className="stamp">{profile.status}<small>{profile.title}</small></p>
                  <dl className="fields">
                    <div><dt>Class</dt><dd>{profile.title}</dd></div>
                    <div><dt>Home town</dt><dd>{profile.location}</dd></div>
                    <div><dt>Academy</dt><dd>{education.short ?? education.school}</dd></div>
                    <div><dt>Track</dt><dd>{track}</dd></div>
                    <div><dt>Favorite moves</dt><dd>{profile.focus.slice(0, 3).join(', ')}</dd></div>
                    <div><dt>Guild</dt><dd>{profile.affiliations[0]}</dd></div>
                  </dl>
                  <div className="stat-row">
                    {stats.map((s) => <div key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}
                  </div>
                  <button ref={frontFlip} className="btn btn--ghost more" type="button" data-sound="flip" aria-expanded={flipped} onClick={flip}>View full details</button>
                </div>
                <div className="license-face back" {...face(false)}>
                  <div className="license-head"><p>Full details</p><p className="no">Back of license</p></div>
                  <h3>About {profile.shortName}</h3>
                  {profile.about.slice(1).map((p) => <p key={p}>{p}</p>)}
                  <ul>
                    <li>{education.program}, {education.school}, {education.years}</li>
                    {profile.affiliations.map((a) => <li key={a}>{a}</li>)}
                    <li>Looking for {profile.lookingFor.replace(/^A /, 'a ')}</li>
                  </ul>
                  <div className="links-row">
                    {links.github.href && <a href={links.github.href} target="_blank" rel="noreferrer">{links.github.label}</a>}
                    {links.linkedin.href && <a href={links.linkedin.href} target="_blank" rel="noreferrer">{links.linkedin.label}</a>}
                    {links.resume.href && <a href={links.resume.href} download>Résumé (PDF)</a>}
                  </div>
                  <button ref={backFlip} className="btn btn--ghost more" type="button" data-sound="flip" onClick={flip}>Back to front</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
