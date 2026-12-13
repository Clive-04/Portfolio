import { useLayoutEffect, useState, type CSSProperties } from 'react'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { BadgeWallet } from '../components/BadgeWallet/BadgeWallet'
import { PersonnelShard } from '../components/PersonnelShard/PersonnelShard'
import { CommsConsole } from '../components/CommsConsole/CommsConsole'
import { HeroIntro } from '../components/HeroIntro/HeroIntro'
import { HoloViewer } from '../components/HoloArchive/HoloViewer'
import { ShardRack } from '../components/HoloArchive/ShardRack'
import { IdentitySection } from '../components/IdentitySection/IdentitySection'
import { Loadout } from '../components/Loadout/Loadout'
import { NodeLine } from '../components/NodeLine/NodeLine'
import { Section } from '../components/Section/Section'
import { SectionScene, SectionStack } from '../components/SectionScene/SectionScene'
import { SiteFooter } from '../components/SiteFooter/SiteFooter'
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { credlyProfile } from '../content/certifications'
import { published } from '../content/derived'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { skillGroups } from '../content/skills'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useGlitchDeck } from '../lib/useGlitchDeck'
import { useReveal } from '../lib/useReveal'
import { useSectionStack } from '../lib/sectionStack'
import { useSpotlight } from '../lib/useSpotlight'
import styles from '../App.module.css'
import { ResumeDownload } from './SharedParts'

/**
 * The Cyberpunk design's page (stored as `classic`): the node line and top bar, full-width content, then the six
 * Shard Reader sections, Identity first (its portrait is where the gate docks), without touching PixelPage. No tech
 * marquee: the Skills section lists the same technologies.
 */
export function CyberpunkPage() {
  // Release any pre-paint `data-gate="pending"` cover from public/theme-init.js before paint;
  // HeroIntro (#top) is now the in-page intro section before Node 01 Identity.
  useLayoutEffect(() => {
    delete document.documentElement.dataset.gate
  }, [])
  // Per page, so a page mounted by a design switch observes its own reveal targets.
  useReveal()
  useSpotlight()
  // One section per window: each scene sticks while the next rises over it (spec V13, V14).
  useSectionStack()
  // Desktop wheel/trackpad glitch-cuts directly between sections instead of visual scrolling.
  useGlitchDeck()
  // After the deck, so a section link the deck turned into a cut is already marked as handled.
  useInterfaceSounds()
  // The open hologram viewer, and the shard that opened it (focus returns there on close).
  const [viewer, setViewer] = useState<{ slug: string; from: HTMLElement } | null>(null)

  return (
    <>
      <NodeLine />
      <aside data-hud-ruler aria-hidden="true">
        <span>LAT 14.59°N // MNL</span>
        <i data-hud-ruler-ticks />
        <span>NETRUNNER // CLV-04</span>
      </aside>
      <div data-glitch-curtain aria-hidden="true">
        <span data-glitch-band="1" />
        <span data-glitch-band="2" />
        <span data-glitch-band="3" />
      </div>
      <div data-neural-veil aria-hidden="true">
        <span data-neural-ring />
        <span data-neural-beam />
      </div>
      <main id="main" tabIndex={-1} className={styles.main}>
        <SoundPrompt />
        {/* Window 0: Hero Intro (name -> socket -> shard dive into Node 01). */}
        <SectionStack>
          <HeroIntro name={profile.name} />

          <SectionScene id="about" eager>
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
            >
              <Loadout groups={skillGroups} projects={projects} />
            </Section>
          </SectionScene>

          <SectionScene id="resume">
            <Section id="resume" index="04" title="Résumé">
              <div data-companion-anchor="resume" data-companion-place="top below" data-companion-act data-reveal data-spotlight style={{ '--reveal-delay': '0ms' } as CSSProperties}>
                <PersonnelShard />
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
            >
              {/* The filter, its counts and the full Credly profile share one row, above the wallet. */}
              <div data-reveal>
                <BadgeWallet
                  items={published}
                  extra={
                    <ButtonLink href={credlyProfile} variant="secondary" size="sm" external>
                      View all on Credly
                    </ButtonLink>
                  }
                />
              </div>
            </Section>
          </SectionScene>

          <SectionScene id="contact">
            <Section
              id="contact"
              index="06"
              tone="ink"
              title="Let’s work together"
            >
              <CommsConsole />
            </Section>
          </SectionScene>
        </SectionStack>
      </main>

      <SiteFooter name={profile.name} />
    </>
  )
}
