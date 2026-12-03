import { useState, type CSSProperties } from 'react'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { CertificationList } from '../components/CertificationList/CertificationList'
import { CommsConsole } from '../components/CommsConsole/CommsConsole'
import { HoloViewer } from '../components/HoloArchive/HoloViewer'
import { ShardRack } from '../components/HoloArchive/ShardRack'
import { IdentitySection } from '../components/IdentitySection/IdentitySection'
import { Loadout } from '../components/Loadout/Loadout'
import { NodeLine } from '../components/NodeLine/NodeLine'
import { ReaderHero } from '../components/ReaderHero/ReaderHero'
import { Section } from '../components/Section/Section'
import { SectionScene } from '../components/SectionScene/SectionScene'
import { SiteFooter } from '../components/SiteFooter/SiteFooter'
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { credlyProfile } from '../content/certifications'
import { courseBadges, examCertifications } from '../content/derived'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { skillGroups } from '../content/skills'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useReveal } from '../lib/useReveal'
import { useSpotlight } from '../lib/useSpotlight'
import styles from '../App.module.css'
import { ResumeDownload } from './SharedParts'

/**
 * The Cyberpunk design's page (stored as `classic`): the node line and top bar, full-width content, the reader hero
 * (with the hologram card the gate docks onto), then the sections both
 * designs shared, which the Shard Reader sections replace piece by piece,
 * without touching PixelPage. No tech marquee: the Skills section lists the
 * same technologies.
 */
export function CyberpunkPage() {
  // Per page, so a page mounted by a design switch observes its own reveal targets.
  useReveal()
  useSpotlight()
  useInterfaceSounds()
  // The open hologram viewer, and the shard that opened it (focus returns there on close).
  const [viewer, setViewer] = useState<{ slug: string; from: HTMLElement } | null>(null)

  return (
    <>
      <NodeLine />
      <main id="main" tabIndex={-1} className={styles.main}>
        <SoundPrompt />
        <SectionScene id="about" eager>
          <ReaderHero />

          <Section id="about" index="01" title="About">
            <IdentitySection profile={profile} />
          </Section>
        </SectionScene>

        <SectionScene id="projects">
          <Section
            id="projects"
            index="02"
            tone="band"
            title="Selected projects"
            intro="What I built, who I built it with, and how it was tested. Open any case study for the full story."
          >
            <ShardRack onOpen={(slug, from) => setViewer({ slug, from })} openSlug={viewer?.slug} />
            <HoloViewer
              open={viewer !== null}
              slug={viewer?.slug ?? ''}
              onClose={() => {
                viewer?.from.focus()
                setViewer(null)
              }}
              // Close returns focus to the shown project's own shard.
              onSwitch={(slug) =>
                setViewer((old) => (old ? { slug, from: document.querySelector<HTMLElement>(`[data-shard="${slug}"]`) ?? old.from } : old))
              }
            />
          </Section>
        </SectionScene>

        <SectionScene id="skills">
          <Section
            id="skills"
            index="03"
            title="Skills"
            intro="Pick a category to see each skill and the projects that show it."
          >
            <Loadout groups={skillGroups} projects={projects} />
          </Section>
        </SectionScene>

        <SectionScene id="resume">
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
        </SectionScene>

        <SectionScene id="certifications">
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
        </SectionScene>

        <SectionScene id="contact">
          <Section
            id="contact"
            index="06"
            tone="ink"
            title="Let’s work together"
            intro="Email is the fastest way to reach me. You can also find me on LinkedIn and GitHub."
          >
            <CommsConsole />
          </Section>
        </SectionScene>
      </main>

      <SiteFooter name={profile.name} />
    </>
  )
}
