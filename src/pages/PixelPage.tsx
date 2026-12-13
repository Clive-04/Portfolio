import { useCallback, useEffect, useRef, useState } from 'react'
import { DisplayControls } from '../components/DisplayControls/DisplayControls'
import { Credits } from '../components/FieldGuide/Credits'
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
import { SoundPrompt } from '../components/SoundPrompt/SoundPrompt'
import { FIELD_SECTIONS, legacyHash } from '../content/fieldGuide'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { questFromSearch, questHref } from '../lib/fieldGuide/quest'
import type { WipeKind } from '../lib/fieldGuide/transitions'
import { useAreas } from '../lib/fieldGuide/useAreas'
import { useFieldReveal } from '../lib/fieldGuide/useFieldReveal'
import { usePhone } from '../lib/fieldGuide/usePhone'
import { useWipe } from '../lib/fieldGuide/useWipe'
import { useInterfaceSounds } from '../lib/useInterfaceSounds'
import { useReveal } from '../lib/useReveal'
import styles from '../App.module.css'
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
import '../styles/field-guide/phone.css'

const AREA_IDS = FIELD_SECTIONS.map((s) => s.id)
const SLUGS = projects.map((p) => p.slug)
const PAGE_TITLE = document.title
const YEAR = new Date().getFullYear()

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
  const phone = usePhone()
  // A project opens as its own quest page at ?quest=<slug>; Back and Forward move between them.
  const [quest, setQuest] = useState(() => questFromSearch(location.search, SLUGS))
  useFieldReveal(quest)
  const questRef = useRef(quest)
  useEffect(() => { questRef.current = quest })
  const [returnTo, setReturnTo] = useState<string | null>(null)

  useEffect(() => {
    const onPop = () => {
      const next = questFromSearch(location.search, SLUGS)
      if (!next && questRef.current) setReturnTo(questRef.current)
      setQuest(next)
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

  const controls = <div className="fg-controls"><DisplayControls /></div>

  if (quest) {
    return (
      <>
        <a className="skip" href="#battle">Skip to case study</a>
        <Guide tips={['Follow the trail to read the whole story!']} />
        {!phone && controls}
        <main id="main" tabIndex={-1}>
          <QuestView key={quest} slug={quest} onBoard={toBoard} onQuest={openQuest} />
        </main>
        {/* On phones nothing but Lumikit floats: the controls end the page. */}
        {phone && controls}
      </>
    )
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Expedition current={current} percent={percent} />
      <Guide area={FIELD_SECTIONS[current].id} />
      {/* On phones they live in the expedition menu. */}
      {!phone && controls}
      <div className="fg-sound"><SoundPrompt /></div>

      <main id="main" tabIndex={-1} className={styles.main}>
        <OpeningRoute />
        <TrainerProfile />
        <SkillsSatchel />
        <Passport />
        <QuestBoard onInsert={(slug) => openQuest(slug, 'tiles')} focusSlug={returnTo} />
        <FieldNotes />
        <EvolutionRoute />
        <Credits />
      </main>

      <footer>{profile.name}, {YEAR}. Original creatures and pixel art.</footer>
    </>
  )
}
