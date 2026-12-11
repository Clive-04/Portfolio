# Pixel Field Guide Build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Pixel design as the approved Monster Field Guide, one section at a time. Then delete every Pixel part that no longer has a job.

**Architecture:**
- `PixelPage` is rebuilt section by section. Each section becomes its own component under `src/components/FieldGuide/`.
- Shared pieces live in pure, tested modules in `src/lib/fieldGuide/`: scenery bands, the transition planner, and quest lookup.
- A project opens as an in-app quest view, keyed by `?quest=<slug>` in the URL. Lumikit replaces the Clive sprite companion on Pixel.
- Cyberpunk (`data-design="classic"`) must stay byte-identical in output.

**Tech Stack:**
- Vite + React 19 + TypeScript + CSS Modules.
- Tests: `node --test "src/**/*.test.ts"`.

**Spec:**
- The approved mockup is the source of truth for look and motion. Executors open it at `http://localhost:5173/docs/mockups/monster-field-guide.html` and `.../quest.html?q=careertrack`, with `npm run dev`.
- `docs/mockups/monster-field-guide.html`
- `docs/mockups/quest.html`
- `docs/mockups/field-guide.css`
- `docs/mockups/field-guide-fx.js`
- `docs/mockups/field-guide-data.js`
- Build decisions (Clive, 2026-12-11), listed in Global Constraints.

## Global Constraints

**Design and scope**
- Do everything the mockup does, with four exceptions:
  - Mockup-only tools are dropped: the "Reduced motion" simulator button and the `html.rm` class. The real `prefers-reduced-motion` query takes their place.
  - Day/Night is removed on Pixel; the night journey is the only look. The Day/Night toggle stays on Cyberpunk only.
  - Lumikit replaces the Clive sprite companion.
  - The quest detail is an in-app view at `?quest=<slug>`. It replaces the case study dialog on Pixel.
- Cyberpunk must not change. New CSS goes under `:global(html[data-design="pixel"])` or into modules that only `PixelPage` imports. `designIsolation.test.ts` `MODULE_FILES` must list every new module file.

**Content**
- Facts come only from `src/content` (projects, profile, skills, certifications, derived).
- Mockup copy that has no source there is gated. Task 7 (field notes) and Task 8 (evolution) each stop before committing, so Clive can confirm the text. "115 solo tests" and "reply within two days" are left out.
- Game labels that state no fact go in `src/content/fieldGuide.ts`, keyed by project slug: `region`, `color`, and `foe` (e.g. careertrack → "Signal Tower", `#73e6e8`, "Scattered job search").
- The "Cleared" meter comes from status: `completed` = 100, `in-progress` = 70, `planned` = 0.

**CSP** (from `vercel.json`)
- The policy is `script-src 'self'; style-src 'self'`. That means no inline scripts and no `style="..."` inside HTML strings.
- Build scenery, cartridge and Lumikit markup as React elements. Per-element values go through React's `style` prop, which sets CSSOM and is allowed. Never use `innerHTML` with a `style` attribute.

**Font**
- DotGothic16 is the only pixel font, exposed as `--font-pixel`.
- Self-host it: copy `dotgothic16-latin-400-normal.woff2` and `dotgothic16-latin-ext-400-normal.woff2` from `@fontsource/dotgothic16@5.3.2` (installed into the scratchpad, not the repo) into `src/assets/fonts/`. Add its OFL 1.1 line to `docs/credits.md`.
- Body text stays Plus Jakarta Sans.

**Repo hygiene**
- Never stage `package.json` or `package-lock.json`. They hold Clive's unrelated `cybercore-css` edit, and `cybercore-css` is never imported.

**Accessibility**
- Touch targets ≥ 44px.
- Focus is a 3px `--color-focus` outline with a 2px offset.
- Every decorative layer is `aria-hidden`.
- Each section keeps one h2 and is reachable from the expedition rail.

**Reduced motion**
- No wipes: navigation is instant.
- No parallax.
- The credits roll is static.
- The Ferris wheel doesn't spin.
- The passport changes page with no turn.
- Evolution stops are all reached at once.

**Keep working**
- Sound (`useInterfaceSounds`, `SoundPrompt`).
- The design switch to Cyberpunk.
- Deep links to `#section` ids.
- The résumé download.

**Language and branch**
- US English. Sentence case in copy.
- Branch `feature/field-guide`, cut from `feature/pixel-jrpg` HEAD `4b71044`. Never push or merge `main` without Clive's OK.

**Checks per task** (see memory "lighter checks")
- `npm test`, `npm run lint`, `npm run build`.
- Then a browser check at 1280×800 and 375×812 in the preview: no console errors, no horizontal overflow, and the section matches the mockup.
- Full `qa:cyberpunk`, `qa:csp` and `test:dist` run once, in Task 11.

## Review Focus

1. **Unknown quest:** `?quest=nope`, or a slug removed later, shows the board with no error. *Test:* `questFromSearch` in Task 6b.
2. **Reduced motion:** every motion listed above is off, and navigation still works. *Check:* Task 11 runs the page with `prefers-reduced-motion: reduce` emulated and confirms there are no `.k-*` wipe nodes and the credits are not animating.
3. **Back from a quest:** browser Back returns to `#quests`, with focus on that quest's cartridge. *Check:* Task 6b browser step.
4. **Switching design:** going to Cyberpunk and back leaves no wipe overlay, rAF loop or scroll listener behind. *Check:* Task 11 switches twice and counts `.wipe` nodes and `requestAnimationFrame` callbacks after 2s idle.
5. **Production CSP:** the built site, served with the `vercel.json` headers, shows 0 CSP violations. *Check:* `npm run qa:csp` in Task 11. Its stale "Cyberpunk dive" failure is pre-existing and stays.

---

### Task 0: Branch, font, tokens, shared FX

**Files:**
- Create: `src/assets/fonts/*.woff2`, `src/styles/field-guide.css` (ported `field-guide.css`, pixel-scoped, imported by `PixelPage` only)
- Create: `src/lib/fieldGuide/scenery.ts` + `scenery.test.ts`
- Create: `src/lib/fieldGuide/transitions.ts` + `transitions.test.ts`
- Create: `src/components/FieldGuide/Scenery.tsx`, `src/components/FieldGuide/Lumikit.tsx`, `src/components/FieldGuide/Wipe.tsx`
- Modify: `src/styles/pixel-font.css` (DotGothic16 `@font-face`), `docs/credits.md`

**Interfaces:**
- Produces:
  - `type Shape = { el: 'rect' | 'path' | 'circle' | 'polygon'; a: Record<string, string | number>; cls?: string; delay?: number }`
  - `bands: Record<BandName, (seed: number) => Shape[]>` with `BandName = 'pines' | 'grass' | 'skyline' | 'mountains' | 'crystals' | 'camp' | 'forest'` (viewBox `0 0 320 90`, ported from `field-guide-fx.js` `bands`)
  - `rand(seed: number): () => number` (the same generator as the mockup)
  - `type WipeKind = 'blinds' | 'sweep' | 'tiles'`
  - `HOLD: Record<WipeKind, number> = { blinds: 560, sweep: 480, tiles: 800 }`
  - `tileOrder(cols: number, rows: number): number[]` (the snake delay fraction per tile, as in the mockup)
  - `<Scenery band="camp" seed={11} height={240} />`
  - `<Lumikit mode="day" | "night" label?: string />`
  - `useWipe(): { cover(kind: WipeKind, x: number, y: number, then: () => void): void }`, from `Wipe.tsx`, which also renders the overlay and runs `uncover` after `then`. Under reduced motion, `cover` calls `then` at once.

- [ ] **Step 1:** Create the branch: `git switch -c feature/field-guide`.
- [ ] **Step 2: Write failing tests**
  - `scenery.test.ts`:
    - `bands.camp(11)` deep-equals a second `bands.camp(11)`.
    - `bands.camp(11)` differs from `bands.camp(12)`.
    - Every band returns a non-empty array whose shapes carry no `style` key.
  - `transitions.test.ts`:
    - `tileOrder(2, 3)` has length 6, holds values in `[0, 1)`, and covers each column top-to-bottom, then bottom-to-top.
    - `HOLD.tiles === 800`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement the modules, components, font and token CSS by porting the mockup code. Wipe CSS (`.k-tiles`, `.k-blinds`, `.k-sweep`, with `tileIn` ending at `scale(1.06)`) lives in `Wipe.module.css`.
- [ ] **Step 5:** Run `npm test`, `npm run lint` and `npm run build`. Expected: all pass.
- [ ] **Step 6:** Commit `feat(pixel): field guide font, scenery and wipe primitives`.

### Task 1: Page shell: expedition rail, Lumikit guide, dock

**Files:**
- Modify: `src/pages/PixelPage.tsx`. Keep its current sections mounted until each task replaces them.
- Create: `src/components/FieldGuide/Expedition.tsx` (rail + "Explored N%" meter; becomes a top strip below 40rem, as in the mockup)
- Create: `src/components/FieldGuide/Guide.tsx` (corner Lumikit; a speech bubble per section, auto-hides, has a close button and a "tip" button)
- Create: `src/components/FieldGuide/Dock.tsx` (Replay intro + `DisplayControls` design and sound controls)
- Create: `src/content/fieldGuide.ts` (section ids/labels/route captions, guide lines, quest game labels)
- Modify: `src/App.tsx` (no `Companion` on Pixel), `src/components/DisplayControls/DisplayControls.tsx` (hide Day/Night when design is pixel)
- Test: `src/content/fieldGuide.test.ts`

**Interfaces:**
- Produces:
  - `FIELD_SECTIONS: { id: string; label: string; route?: string }[]`, in this order:
    1. `route` "Opening route"
    2. `trainer` "Trainer profile"
    3. `skills`
    4. `creds` "Credentials"
    5. `quests`
    6. `notes` "Field notes"
    7. `evolution` "Evolution route"
    8. `encounter` "Final encounter"
    Route captions are copied exactly from the mockup.
  - `explored(scrollY: number, max: number): number`, a 0–100 integer.
  - `questLabels: Record<string, { region: string; color: string; foe: string }>`.
- Note: these section ids replace `about`, `projects`, `resume`, `certifications` and `contact`. `useDeepLink` and `sections.ts` users must accept the new ids on Pixel. Old hashes map like this: `#about` → `#trainer`, `#projects` → `#quests`, `#certifications` → `#creds`, `#contact` → `#encounter`, `#resume` → `#trainer`.

- [ ] **Step 1: Write failing tests**
  - Every `projects` slug has a `questLabels` entry.
  - `explored(0, 1000) === 0`.
  - `explored(1000, 1000) === 100`.
  - `explored(500, 0) === 100` (a page with no scroll room).
  - `legacyHash('#projects') === '#quests'`.
- [ ] **Step 2:** Implement until green. Rail links use the `blinds` wipe.
- [ ] **Step 3:** Browser check (1280 and 375):
  - The rail fill tracks scroll.
  - Lumikit speaks on entering a section and hides itself.
  - The design switch and sound still work.
  - The Clive sprite is gone on Pixel and unchanged on Cyberpunk.
- [ ] **Step 4:** Commit `feat(pixel): expedition rail, Lumikit guide and dock`. Stop for Clive's review.

### Task 2: Opening route (hero + intro)

**Files:**
- Create: `src/components/FieldGuide/OpeningRoute.tsx` + `.module.css` (parallax layers: sky, stars canvas, moon, clouds, far/near ridges, fireflies, trees; title-screen intro with "Replay intro")
- Modify: `PixelPage.tsx` (replace `PixelHero`)

- [ ] **Step 1:** Port the mockup hero and intro.
  - Copy comes from `profile`: `name`, `title`, `headline`, `status`.
  - CTAs: "Enter the Field Guide" → `#trainer`, "View Quests" → `#quests`.
  - Parallax is off under reduced motion.
- [ ] **Step 2:** Run the checks and the browser check.
  - The intro plays once per session.
  - Replay intro replays it.
  - No overflow at 375.
- [ ] **Step 3:** Commit `feat(pixel): opening route hero`. Stop for review.

### Task 3: Trainer profile (About + night fair)

**Files:**
- Create: `src/components/FieldGuide/TrainerProfile.tsx` + `.module.css` (portrait stage with `camp:4`, trainer license card, `camp:11` band at 240px, Ferris wheel + striped tent)
- Modify: `PixelPage.tsx` (replace `AdventurerSheet` and the Résumé section; the résumé download moves onto the license card)

- [ ] **Step 1:** Port the section.
  - Layout values from the mockup:
    - Grid gap: `clamp(1.25rem, 2.5vw, 2rem)`.
    - Portrait: `justify-self: end`.
    - Wheel: left 2%, 270px tall (200px below 40rem), spinning 48s.
    - Tent: right 11%, 118px tall (80px below 40rem).
  - License fields come from `profile` and `derived.stats`.
- [ ] **Step 2:** Browser check at 1600: the portrait-to-card gap is ≤ 32px, and the wheel and tent are visible below the content and clear of the rail.
- [ ] **Step 3:** Commit `feat(pixel): trainer profile with night fair`. Stop for review.

### Task 4: Skills satchel

**Files:**
- Create: `src/components/FieldGuide/SkillsSatchel.tsx` + `.module.css` (pockets as ARIA tabs, item grid, inspector linking to quests)
- Modify: `PixelPage.tsx` (replace `SkillsMatrix`)

- [ ] **Step 1:** Port the section from `skillGroups`.
  - Grid: `max-content minmax(0,1fr) minmax(16rem,20rem)`. Below 75rem the inspector spans the full width.
  - Background: the dawn gradient that starts at `#120e2c` (seam rule from the mockup gap fix).
  - Inspector project links open the quest view (Task 6b; until then, link to `#quests`).
- [ ] **Step 2:** Browser check: there is no gap at the About/Skills seam at 1280 and 1900, and the pockets don't overlap the grid.
- [ ] **Step 3:** Commit `feat(pixel): skills satchel`. Stop for review.

### Task 5: Credentials passport

**Files:**
- Create: `src/components/FieldGuide/Passport.tsx` + `.module.css` (a book whose page-turn shows one credential per spread; uses `examCertifications` + `courseBadges` + the `credlyProfile` link)
- Modify: `PixelPage.tsx` (replace the Certifications section)

- [ ] **Step 1:** Port the passport.
  - Keyframe `turn`: `rotateY(0)` → `rotateY(-180deg)`, with no mid keyframe. Back runs `animation-direction: reverse`.
  - The end handler accepts only `e.target === leaf`.
  - The seal does not fade in: `.ink > .seal { animation: none }`.
  - Every credential links to its `verificationUrl`.
- [ ] **Step 2:** Browser check:
  - The full 900ms turn completes.
  - Next and Back work.
  - Focus returns to the control.
  - The change is instant under reduced motion.
- [ ] **Step 3:** Commit `feat(pixel): credentials passport`. Stop for review.

### Task 6a: Quest board (console + cartridges)

**Files:**
- Create: `src/components/FieldGuide/QuestBoard.tsx` + `.module.css` (handheld console with cartridge slot; Start/Select inside the shell; cartridge shelf)
- Modify: `PixelPage.tsx` (replace the projects grid; `ProjectCard` is no longer used on Pixel)

- [ ] **Step 1:** Port the board from `projects` + `questLabels`.
  - Console values: `.c-chin` absolute, bottom 12px, centered. `.ab` uses `align-items: flex-start`.
  - Inserting a cartridge boots the screen, then runs the `tiles` wipe into the quest view (Task 6b). Until then it scrolls to the cartridge.
- [ ] **Step 2:** Browser check: the A/B and Start/Select controls sit inside the shell at 1280 and 375, and the insert animation plays.
- [ ] **Step 3:** Commit `feat(pixel): quest board console`. Stop for review.

### Task 6b: Quest view (lantern trail)

**Files:**
- Create: `src/lib/fieldGuide/quest.ts` + `quest.test.ts`
- Create: `src/components/FieldGuide/QuestView.tsx` + `.module.css` (editorial head with `.hero-card` 25/9 and the title row/brief; stats; party `<details>`, open on wide screens and a dropdown below 40rem; lantern trail with camps, fog, walker and journal bar; prev/next + next-quest card)
- Modify: `PixelPage.tsx` (render `QuestView` instead of the sections when the URL has a valid quest)

**Interfaces:**
- Produces:
  - `questFromSearch(search: string, slugs: string[]): string | null`
  - `questHref(slug: string | null): string` (`?quest=slug`, or `'#quests'` for null)
  - `trailSections(p: Project): { id: 'problem' | 'process' | 'build' | 'result' | 'lessons'; title: string }[]`, which skips empty ones.
- Field mapping:

  | Quest view | Project field |
  |---|---|
  | challenge | `problem` |
  | process | `flow` |
  | build | `ownership.owned` |
  | result | `validation` |
  | lessons | `limitations` |
  | party | `stack` |
  | links | `links` |
  | hero image | `screenshots[0]` |

- [ ] **Step 1: Write failing tests**
  - `questFromSearch('?quest=pedalya', slugs) === 'pedalya'`.
  - `questFromSearch('?quest=nope', slugs) === null`.
  - `questFromSearch('', slugs) === null`.
  - `trailSections` drops `process` for a project without `flow`.
- [ ] **Step 2:** Implement.
  - Navigating uses `history.pushState`. `popstate` re-renders.
  - Back to board uses `blinds`, prev/next uses `sweep`, and a cartridge uses `tiles`.
  - Leaving a quest restores `#quests` and focuses the cartridge.
  - Set the document title to "`<title>`: quest N of M".
- [ ] **Step 3:** Browser check:
  - Click a camp: the walker moves and the fog clears.
  - "Next camp" works.
  - Browser Back returns to the board.
  - The party list is closed by default at 375.
  - `?quest=nope` shows the board.
- [ ] **Step 4:** Commit `feat(pixel): quest view with lantern trail`. Stop for review.

### Task 7: Field notes (copy gated)

**Files:**
- Create: `src/components/FieldGuide/FieldNotes.tsx` + `.module.css` (map table, drawn trail, pinned notes)
- Create: `src/content/fieldNotes.ts` (`{ project: string; kind: 'Lesson' | 'Technical' | 'Reflection' | 'Experiment'; title: string; body: string }[]`)

- [ ] **Step 1:** Port the section. The six notes' text comes from the mockup.
- [ ] **Step 2:** Stop. Show Clive the six notes' text to confirm or edit before committing. A note he rejects is removed.
- [ ] **Step 3:** Commit `feat(pixel): field notes`.

### Task 8: Evolution route (copy gated)

**Files:**
- Create: `src/components/FieldGuide/EvolutionRoute.tsx` + `.module.css` (route line, traveler Lumikit, stops revealed when reached)
- Create: `src/content/journey.ts` (`{ kind: 'edu' | 'cert' | 'quest' | 'next'; when: string; title: string; detail: string }[]`)
- Create: `src/lib/fieldGuide/route.ts` + `route.test.ts`

**Interfaces:**
- Produces: `reached(progress: number, stops: number[]): boolean[]`. `stops` are 0–1 positions; a stop is reached when `progress >= stop`.

- [ ] **Step 1: Write failing tests**
  - `reached(0.141, [0, .1, .2])` deep-equals `[true, true, false]`.
  - `reached(1, [])` deep-equals `[]`.
- [ ] **Step 2:** Implement.
  - Mockup speeds:
    - `p`: 300ms, delay 380ms.
    - Time clip: 300ms `steps(6)`, delay 80ms.
    - Words: 260ms, delay `140ms + n*30ms`.
  - Under reduced motion every stop is reached at once.
- [ ] **Step 3:** Stop. Show Clive the journey entries (dates and wording, including "Scored 100") to confirm before committing.
- [ ] **Step 4:** Commit `feat(pixel): evolution route`.

### Task 9: Final encounter (end credits) + footer

**Files:**
- Create: `src/components/FieldGuide/Credits.tsx` + `.module.css` (`.the-end` with Lumikit, "The end?" h2, lede, Email/LinkedIn/Résumé buttons; `.roll-box` with a 26s auto-scroll that pauses on hover/focus and is static under reduced motion)
- Modify: `PixelPage.tsx` (replace the Contact section and `SiteFooter` on Pixel)

- [ ] **Step 1:** Port the section.
  - The email is built from `derived.email`, as the address must never appear whole in the source.
  - The credits list names the projects, the stack and the tools, taken from content.
- [ ] **Step 2:** Run the checks and the browser check.
- [ ] **Step 3:** Commit `feat(pixel): end credits`. Stop for review.

### Task 10: Cleanup

**Files:**
- Delete only after `grep -rn "<Name>" src scripts` shows no user outside the deleted set:
  - Components: `Companion/`, `PixelHero/`, `PixelHud/`, `PixelSky/`, `AdventurerSheet/`, `SkillsMatrix/`
  - Libs: `src/lib/sky.ts`, `src/content/companion.ts`
  - Scripts and assets: `scripts/qa/companion-browser.mjs` and its `qa:companion` script, `scripts/export-companion.mjs`, `docs/design/companion/`
  - Pixel Day theme rules in `pixel-tokens.css`
  - The Pixelify font files and `@font-face`, if nothing else uses them
  - `ProjectCard/`, `CertificationList/`, `SiteFooter/`, `SoundPrompt/` and `PixelIcon/` are deleted only if Cyberpunk does not import them.
- Edit only the `qa:companion` line in `package.json`, in its own commit, with Clive's OK. That file also holds his `cybercore-css` change.
- Keep `docs/mockups/` as the design record.
- Modify: `designIsolation.test.ts` `MODULE_FILES`, `useDeepLink` and `sections.ts` (old ids)

- [ ] **Step 1:** For each candidate, grep its users and list what is safe to delete.
- [ ] **Step 2:** Delete, then run `npm test`, `npm run lint` and `npm run build`. Expected: all pass, with no "unused" lint warnings.
- [ ] **Step 3:** Run `/ponytail-audit`-style scans for unused exports and CSS classes in the new modules. Remove what nothing references.
- [ ] **Step 4:** Commit `chore(pixel): remove the replaced Pixel parts`.

### Task 11: Whole-branch verification and closeout

- [ ] **Step 1:** Run the full checks once:
  - `npm test`, `lint` and `build`
  - `npm run qa:cyberpunk`, which must be unchanged
  - `npm run qa:csp`
  - `npm run test:dist`
  - Review Focus checks 2 and 4
- [ ] **Step 2:** Re-baseline the Pixel snapshot (`qa:snapshot`), since every Pixel element changed. Record the new baseline.
- [ ] **Step 3:** Code Reviewer subagent (Opus) reviews the whole branch. Show Clive the findings and fix only what he approves.
- [ ] **Step 4:** Record a validation run in `docs/validation.md`. Then do the AEGIS closeout: session record, Open Items, daily note, read-back, and a Codex prompt for the canonical notes.
