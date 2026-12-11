import { useCallback, useEffect, useState } from 'react'
import { ButtonLink } from '../components/ButtonLink/ButtonLink'
import { DisplayControls } from '../components/DisplayControls/DisplayControls'
import { EvolutionRoute } from '../components/FieldGuide/EvolutionRoute'
import { Expedition } from '../components/FieldGuide/Expedition'
import { FieldNotes } from '../components/FieldGuide/FieldNotes'
import { Guide } from '../components/FieldGuide/Guide'
import { OpeningRoute } from '../components/FieldGuide/OpeningRoute'
import { Passport } from '../components/FieldGuide/Passport'
import { QuestBoard } from '../components/FieldGuide/QuestBoard'
import { QuestView } from '../components/FieldGuide/QuestView'
import { SkillsSatchel } from '../components/FieldGuide/SkillsSatchel'
import { TrainerProfile } from '../components/FieldGuide/TrainerProfile'
import { WipeProvider } from '../components/FieldGuide/Wipe'
import { Section } from '../components/Section/Section'
import { SiteFooter } from '../components/SiteFooter/SiteFooter'
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { email } from '../content/derived'
import { FIELD_SECTIONS, legacyHash } from '../content/fieldGuide'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { questFromSearch, questHref } from '../lib/fieldGuide/quest'
import type { WipeKind } from '../lib/fieldGuide/transitions'
import { useAreas } from '../lib/fieldGuide/useAreas'
import { useFieldReveal } from '../lib/fieldGuide/useFieldReveal'
import { useWipe } from '../lib/fieldGuide/useWipe'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useReveal } from '../lib/useReveal'
import styles from '../App.module.css'
import { contactAnchor } from './shared'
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
import '../styles/field-guide/quest-page.css'

const AREA_IDS = FIELD_SECTIONS.map((s) => s.id)
const SLUGS = projects.map((p) => p.slug)
const PAGE_TITLE = document.title
const { github, linkedin } = profile.links

/** The Pixel design: the Monster Field Guide. */
export function PixelPage() {
  return (
    <WipeProvider>
      <FieldGuide />
    </WipeProvider>
  )
}

function FieldGuide() {
  // Per page, so a page mounted by a design switch observes its own reveal targets.
  useReveal()
  useInterfaceSounds()
  const { cover } = useWipe()
  const { current, percent } = useAreas(AREA_IDS)
  // A project opens as its own quest page at ?quest=<slug>; Back and Forward move between them.
  const [quest, setQuest] = useState(() => questFromSearch(location.search, SLUGS))
  useFieldReveal(quest)
  const [returnTo, setReturnTo] = useState<string | null>(null)

  useEffect(() => {
    const onPop = () => {
      const next = questFromSearch(location.search, SLUGS)
      setQuest((was) => { if (!next && was) setReturnTo(was); return next })
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  // Links shared before the Field Guide used other section names.
  useEffect(() => {
    const next = legacyHash(location.hash)
    if (!next) return
    history.replaceState(history.state, '', next)
    document.querySelector(next)?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [])

  useEffect(() => { if (!quest) document.title = PAGE_TITLE }, [quest])

  const openQuest = useCallback((slug: string, kind: WipeKind) => cover(kind, () => {
    history.pushState(null, '', questHref(slug))
    setQuest(slug)
    scrollTo({ top: 0, behavior: 'instant' })
  }), [cover])

  const toBoard = useCallback(() => cover('blinds', () => {
    history.pushState(null, '', location.pathname + questHref(null))
    setReturnTo(quest)
    setQuest(null)
  }), [cover, quest])

  if (quest) {
    return (
      <>
        <a className="skip" href="#battle">Skip to case study</a>
        <Guide tips={['Follow the trail to read the whole story!']} />
        <div className="fg-controls"><DisplayControls /></div>
        <main id="main" tabIndex={-1}>
          <QuestView key={quest} slug={quest} onBoard={toBoard} onQuest={openQuest} />
        </main>
      </>
    )
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Expedition current={current} percent={percent} />
      <Guide area={FIELD_SECTIONS[current].id} />
      <div className="fg-controls"><DisplayControls /></div>
      <div className="fg-sound"><SoundPrompt /></div>

      <main id="main" tabIndex={-1} className={styles.main}>
        <OpeningRoute />
        <TrainerProfile />
        <SkillsSatchel />
        <Passport />
        <QuestBoard onInsert={(slug) => openQuest(slug, 'tiles')} focusSlug={returnTo} />
        <FieldNotes />
        <EvolutionRoute />

        <Section
          id="contact"
          index="06"
          tone="ink"
          title="Let’s work together"
          intro="Email is the fastest way to reach me. You can also find me on LinkedIn and GitHub."
        >
          <div className={`${styles.actions} ${styles.contactActions}`}>
            {email && (
              <ButtonLink href={`mailto:${email}`} variant="light" icon="mail" data={contactAnchor('beside below top')}>
                Email me
              </ButtonLink>
            )}
            {linkedin.href && (
              <ButtonLink href={linkedin.href} variant="ghost" leadingIcon="linkedin" external>
                {linkedin.label}
              </ButtonLink>
            )}
            {github.href && (
              <ButtonLink href={github.href} variant="ghost" leadingIcon="github" external data={contactAnchor('beside')}>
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
