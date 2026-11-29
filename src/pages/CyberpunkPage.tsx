import type { CSSProperties } from 'react'
import { AboutBento } from '../components/AboutBento/AboutBento'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { CertificationList } from '../components/CertificationList/CertificationList'
import { IdentityCard } from '../components/IdentityCard/IdentityCard'
import { KineticName } from '../components/KineticName/KineticName'
import { Pending } from '../components/Pending/Pending'
import { ProjectCard } from '../components/ProjectCard/ProjectCard'
import { Section } from '../components/Section/Section'
import { SiteFooter } from '../components/SiteFooter/SiteFooter'
import { SiteHeader } from '../components/SiteHeader/SiteHeader'
import { SkillsMatrix } from '../components/SkillsMatrix/SkillsMatrix'
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { TechMarquee } from '../components/TechMarquee/TechMarquee'
import { credlyProfile } from '../content/certifications'
import { CYBER_PROFILE_TAG } from '../content/cyberpunk'
import { courseBadges, email, examCertifications, marqueeItems, stats } from '../content/derived'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { skillGroups } from '../content/skills'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useReveal } from '../lib/useReveal'
import { useSpotlight } from '../lib/useSpotlight'
import styles from '../App.module.css'

const { github, linkedin, resume } = profile.links

// Pixel companion: where he may stand in Contact, best first (beside the Email button; else beside the last button).
const contactAnchor = (place: string) => ({ 'data-companion-anchor': 'contact', 'data-companion-place': place, 'data-companion-act': '' })

/**
 * The Cyberpunk design's page (stored as `classic`). For now it is the page
 * both designs shared, with the identity-card hero; the Shard Reader sections
 * replace it piece by piece, without touching PixelPage.
 */
export function CyberpunkPage() {
  // Per page, so a page mounted by a design switch observes its own reveal targets.
  useReveal()
  useSpotlight()
  useInterfaceSounds()

  // The hero's two calls to action.
  const heroActions = (
    <div className={styles.actions}>
      <ButtonLink href="#projects" icon="down">View projects</ButtonLink>
      {resume.href ? (
        <ButtonLink href={resume.href} variant="secondary" icon="down" download>
          {resume.label}
        </ButtonLink>
      ) : (
        <ButtonLink href="#contact" variant="secondary" icon="arrow">
          Contact me
        </ButtonLink>
      )}
    </div>
  )

  return (
    <>
      <SiteHeader name={profile.name} />

      <main id="main" tabIndex={-1} className={styles.main}>
        <SoundPrompt />
        <section id="top" aria-labelledby="hero-heading" className={styles.hero}>
          {/* The holographic identity card (the entry gate re-forms into it). */}
          <div className={styles.cyberHero}>
            <p className={styles.cyberTag} aria-hidden="true">
              {CYBER_PROFILE_TAG}
            </p>
            <IdentityCard variant="hero" name={<KineticName id="hero-heading" name={profile.name} className={styles.heroTitle} />}>
              <p className={styles.headline}>{profile.headline}</p>
              {heroActions}
            </IdentityCard>
          </div>
        </section>

        <TechMarquee items={marqueeItems} />

        <Section id="about" index="01" title="About">
          <AboutBento profile={profile} stats={stats} />
        </Section>

        <Section
          id="projects"
          index="02"
          tone="band"
          title="Selected projects"
          intro="What I built, who I built it with, and how it was tested. Open any case study for the full story."
        >
          <ul role="list" className={styles.projectGrid}>
            {projects.map((project, index) => {
              const neighbour = (i: number) =>
                projects[i] ? { slug: projects[i].slug, title: projects[i].title } : undefined
              return (
                <ProjectCard
                  key={project.slug}
                  project={project}
                  index={index}
                  total={projects.length}
                  previous={neighbour(index - 1)}
                  next={neighbour(index + 1)}
                />
              )
            })}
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
          {resume.href ? (
            <div className={styles.actions}>
              <ButtonLink href={resume.href} icon="down" download>
                {resume.label}
              </ButtonLink>
            </div>
          ) : (
            <Pending>A downloadable PDF is on its way.</Pending>
          )}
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
    </>
  )
}
