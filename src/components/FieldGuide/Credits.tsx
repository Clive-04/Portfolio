import { courseBadges, email, examCertifications } from '../../content/derived'
import { profile } from '../../content/profile'
import { projects } from '../../content/projects'
import { Lumikit } from './Lumikit'
import { Particles } from './Particles'

const names = (status: string) => projects.filter((p) => p.status === status).map((p) => p.title).join(', ')
// The party: the stack Clive leads with, then each project's lead technology.
const party = [...new Set([...profile.focus, ...projects.map((p) => p.stack[0]?.name).filter(Boolean)])].join(', ')
const { github, linkedin, resume } = profile.links

const ROLL: [string, string][] = [
  ['Starring', profile.name],
  ['Guide', 'Lumikit, lantern type'],
  ['Quests cleared', names('completed')],
  ['Quest in progress', names('in-progress')],
  ['Badges earned', `${examCertifications.length} certifications, ${courseBadges.length} course badges`],
  ['Party', party],
  ['Training grounds', `${profile.education.program.split(' – ')[0].replace('Information Technology', 'IT')}, ${profile.education.short}`],
  ['Code', github.href?.replace(/^https:\/\//, '') ?? ''],
  ['Thanks for playing', 'See you on the next route'],
]

/** The final encounter: "The end?" with ways to get in touch, beside rolling credits (static under reduced motion). */
export function Credits() {
  return (
    <section className="encounter" id="encounter" aria-label="Final encounter">
        <Particles className="embers fx" count={14} />
        <div className="wrap credits">
          <div className="the-end reveal from-left">
            <div className="lk-wrap"><Lumikit /></div>
            <h2>The end?</h2>
            <p className="lede">Not yet. The next quest is an internship, full-stack or front-end.</p>
            <div className="credits-cta">
              {email && <a className="btn btn--primary" href={`mailto:${email}`}>Email me</a>}
              {linkedin.href && <a className="btn btn--ghost" href={linkedin.href} target="_blank" rel="noreferrer">{linkedin.label}</a>}
              {resume.href && <a className="btn btn--ghost" href={resume.href}>Résumé</a>}
            </div>
          </div>
          <div className="roll-box reveal from-right" role="region" tabIndex={0} aria-label="Credits, tap, hover or focus to pause">
            <dl className="roll">
              {ROLL.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </div>
        </div>
    </section>
  )
}
