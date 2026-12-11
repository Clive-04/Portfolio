import type { CSSProperties } from 'react'
import { AdventurerSheet } from '../components/AdventurerSheet/AdventurerSheet'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { CertificationList } from '../components/CertificationList/CertificationList'
import { OpeningRoute } from '../components/FieldGuide/OpeningRoute'
import { PixelSky } from '../components/PixelSky/PixelSky'
import { ProjectCard } from '../components/ProjectCard/ProjectCard'
import { Section } from '../components/Section/Section'
import { SiteFooter } from '../components/SiteFooter/SiteFooter'
import { SkillsMatrix } from '../components/SkillsMatrix/SkillsMatrix'
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { credlyProfile } from '../content/certifications'
import { courseBadges, email, examCertifications } from '../content/derived'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { skillGroups } from '../content/skills'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useReveal } from '../lib/useReveal'
import { useSpotlight } from '../lib/useSpotlight'
import styles from '../App.module.css'
import { contactAnchor, neighbour } from './shared'
import { ResumeDownload } from './SharedParts'
import { WipeProvider } from '../components/FieldGuide/Wipe'
import '../styles/field-guide/base.css'
import '../styles/field-guide/shell.css'
import '../styles/field-guide/biomes.css'
import '../styles/field-guide/opening.css'
import '../styles/field-guide/trainer.css'
import '../styles/field-guide/skills.css'
import '../styles/field-guide/creds.css'
import '../styles/field-guide/quests.css'
import '../styles/field-guide/notes.css'
import '../styles/field-guide/evolution.css'
import '../styles/field-guide/encounter.css'
import { useEffect } from 'react'
import { DisplayControls } from '../components/DisplayControls/DisplayControls'
import { Expedition } from '../components/FieldGuide/Expedition'
import { Guide } from '../components/FieldGuide/Guide'
import { FIELD_SECTIONS, legacyHash } from '../content/fieldGuide'
import { useAreas } from '../lib/fieldGuide/useAreas'

const AREA_IDS = FIELD_SECTIONS.map((s) => s.id)

const { github, linkedin } = profile.links

/**
 * The Pixel design's page: header, main, and footer. App renders it as a
 * fragment beside the companion and the gate, so Pixel's DOM (tag and sibling
 * index) is exactly what it was before the pages were split.
 */
export function PixelPage() {
  // Per page, so a page mounted by a design switch observes its own reveal targets.
  useReveal()
  useSpotlight()
  useInterfaceSounds()
  const { current, percent } = useAreas(AREA_IDS)

  // Links shared before the Field Guide used other section names.
  useEffect(() => {
    const next = legacyHash(location.hash)
    if (!next) return
    history.replaceState(history.state, '', next)
    document.querySelector(next)?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [])

  return (
    <WipeProvider>
      <PixelSky />
      <a className="skip" href="#main">Skip to content</a>
      <Expedition current={current} percent={percent} />
      <Guide area={FIELD_SECTIONS[current].id} />
      <div className="fg-controls"><DisplayControls /></div>
      <div className="fg-sound"><SoundPrompt /></div>

      <main id="main" tabIndex={-1} className={styles.main}>
        <OpeningRoute />

        <Section id="about" index="01" title="About">
          <AdventurerSheet profile={profile} />
        </Section>

        <Section
          id="projects"
          index="02"
          tone="band"
          title="Selected projects"
          intro="What I built, who I built it with, and how it was tested. Open any case study for the full story."
        >
          <ul role="list" className={styles.projectGrid}>
            {projects.map((project, index) => (
              <ProjectCard
                key={project.slug}
                project={project}
                index={index}
                total={projects.length}
                previous={neighbour(index - 1)}
                next={neighbour(index + 1)}
              />
            ))}
          </ul>
        </Section>

        <Section
          id="skills"
          index="03"
          title="Skills"
          intro="Pick a category to see each skill and the projects that show it."
        >
          <SkillsMatrix groups={skillGroups} />
        </Section>

        <Section id="resume" index="04" title="Résumé">
          <div className={styles.resume}>
            <div className={styles.resumeBlock} data-companion-anchor="resume" data-companion-place="top below" data-companion-act data-reveal data-spotlight style={{ '--reveal-delay': '0ms' } as CSSProperties}>
              <h3 className={styles.resumeLabel}>Education</h3>
              <p className={styles.resumeStrong}>{profile.education.school}</p>
              <p>{profile.education.program}</p>
              <p className={styles.muted}>{profile.education.years}</p>
            </div>
            <div className={styles.resumeBlock} data-companion-anchor="resume" data-companion-place="top below" data-companion-act data-reveal data-spotlight style={{ '--reveal-delay': '100ms' } as CSSProperties}>
              <h3 className={styles.resumeLabel}>Organization</h3>
              {profile.affiliations.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          </div>
          <ResumeDownload />
        </Section>

        <Section
          id="certifications"
          index="05"
          tone="band"
          title="Certifications"
          intro="Every entry links to a public page where anyone can verify it."
        >
          {/* Summary strip: the counts at a glance, plus the full Credly profile. */}
          <div className={styles.certSummary} data-reveal>
            <dl className={styles.certStats}>
              <div>
                <dt>Certifications</dt>
                <dd>{examCertifications.length}</dd>
              </div>
              <div>
                <dt>Course badges</dt>
                <dd>{courseBadges.length}</dd>
              </div>
            </dl>
            <ButtonLink href={credlyProfile} variant="secondary" size="sm" external>
              View all on Credly
            </ButtonLink>
          </div>

          <h3 className={`${styles.subheading} ${styles.spaced}`}>Exam-based certifications</h3>
          <CertificationList items={examCertifications} />

          <div className={`${styles.certGroupHead} ${styles.spaced}`}>
            <h3 className={styles.subheading}>Cisco Networking Academy course badges</h3>
            <p className={styles.note}>
              Verified badges for completing each course. These are course completions, not Cisco exam certifications.
            </p>
          </div>
          <CertificationList items={courseBadges} variant="compact" />
        </Section>

        <Section
          id="contact"
          index="06"
          tone="ink"
          title="Let’s work together"
          intro="Email is the fastest way to reach me. You can also find me on LinkedIn and GitHub."
        >
          <div className={`${styles.actions} ${styles.contactActions}`}>
            {email && (
              <ButtonLink href={`mailto:${email}`} variant="light" icon="mail" data={contactAnchor("beside below top")}>
                Email me
              </ButtonLink>
            )}
            {linkedin.href && (
              <ButtonLink href={linkedin.href} variant="ghost" leadingIcon="linkedin" external>
                {linkedin.label}
              </ButtonLink>
            )}
            {github.href && (
              <ButtonLink href={github.href} variant="ghost" leadingIcon="github" external data={contactAnchor("beside")}>
                {github.label}
              </ButtonLink>
            )}
          </div>
          {email && <p className={styles.contactEmail}>{email}</p>}
        </Section>
      </main>

      <SiteFooter name={profile.name} />
    </WipeProvider>
  )
}
