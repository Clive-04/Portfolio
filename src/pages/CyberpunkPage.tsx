import { useState, type CSSProperties } from 'react'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { BadgeWallet } from '../components/BadgeWallet/BadgeWallet'
import { DataTape } from '../components/DataTape/DataTape'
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
import { published } from '../content/derived'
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
            <div data-companion-anchor="resume" data-companion-place="top below" data-companion-act data-reveal data-spotlight style={{ '--reveal-delay': '0ms' } as CSSProperties}>
              <DataTape />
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
            {/* Counts live on the wallet's filter; the full Credly profile stays one click away. */}
            <div className={styles.certSummary} data-reveal>
              <ButtonLink href={credlyProfile} variant="secondary" size="sm" external>
                View all on Credly
              </ButtonLink>
            </div>

            <div className={styles.spaced} data-reveal>
              <BadgeWallet items={published} />
            </div>
            <p className={`${styles.note} ${styles.spaced}`}>Course badges are course completions, not exam certifications.</p>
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
