# Cyberpunk Phase 4a and Shard Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Cyberpunk its own cinematic "Shard Reader" page (a docked reader rail, gig archive with projection viewport, loadout, logs, comms) on top of a shared "Seat and lock" interaction layer, without changing Pixel at all.

**Architecture:**
- `App` branches once into `PixelPage` (today's JSX, moved unchanged) and `CyberpunkPage` (new reader components).
- Shared data moves to `src/content/derived.ts`.
- Interactions are one Cyberpunk-only stylesheet (`cyberpunk-interactions.css`) driven by `data-cp-*` hooks, which a helper emits only in Cyberpunk, plus three small hooks (`useMagnetic`, `usePulse`, `decode`).

**Tech Stack:** React 19, TypeScript, Vite, CSS Modules, `node --test` units, headless Edge over CDP for QA (`scripts/qa/*.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-29-cyberpunk-shard-reader-design.md` (SR1–SR10, §5, §7) and `docs/superpowers/specs/2026-11-29-cyberpunk-interactions-design.md` (I1–I11; the re-scope box at the top wins).

## Global Constraints

**Pixel and branches**
- Pixel never changes: not its look, DOM (element tag and sibling index), or behavior.
- After every task:
  - `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 <new>` shows 0 differences in all 4 states
  - the Pixel state fingerprint from Task 1 shows 0 differences
- Work on local `feature/cyberpunk-interactions` only. No push, merge, PR, or deploy without Clive's explicit OK.
- Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never stage `.claude/`, `package.json`/`package-lock.json` (Clive's `cybercore-css`), `research_notes/`, or `reports/`.

**Scope and copy**
- Every Cyberpunk selector starts with `html[data-design="classic"]` (or `:global(html[data-design="classic"])` in modules), and `designIsolation.test.ts` must pass.
- No new dependencies. CSP unchanged. No external assets or fonts. `cybercore-css` is reference-only: never import it.
- Real content only, from `src/content` and `profile.ts`; no invented facts or percentages.
- Copy rules:
  - themed names always beside their plain words (D1)
  - US English
  - section ids `about`, `projects`, `skills`, `resume`, `certifications`, `contact` stay valid
  - the page has exactly one `h1`
  - the visible label is part of every accessible name (WCAG 2.5.3)

**Motion and accessibility**
- Reduced motion: no magnet, press depth 0, no scan, no decode, instant swaps, smooth scroll off.
- Forced colors: brackets become solid `CanvasText` borders; scan, chromatic, and pulse layers are dropped; the port is hidden.
- Fine-pointer-only hover effects sit inside `@media (hover: hover) and (pointer: fine)`. The magnet also checks media in JS with change listeners and ignores `pointerType === 'touch'`.

**Agents and records**
- Per Clive's rules:
  - before each visual task (6b, 8, 10, 12, 13, 14), the UI Designer reviews that task's frame captures and **suggests** fixes; Clive decides
  - the Code Reviewer reviews at the end; findings go to Clive, and Claude Code fixes only what he approves
- Records: `docs/validation.md` gets one run per task group, the ownership doc is kept current, and the AEGIS closeout follows the vault protocol at session end.

## Review Focus

1. **The gate dock on the rail at exactly 64rem:** the rail exists, so the gate must dock. Just below it must use the release path (SR9). A wrong breakpoint check leaves a stuck or blank card. Tested in Task 7.
2. **Deep links and the sticky rail at 200% zoom and in short windows:** `#projects` must land below the strip, not under it, and the rail must never cover content. Tested in Task 6b.
3. **The case-study dialog opened from a gig row after the viewport has swapped:** the dialog's morph source must be the clicked gig, not whatever the viewport shows. Tested in Task 10.
4. **Diving mid-scroll, then using the rail nodes:** the rail card must be fully restored (three name lines, no inline opacity) and `aria-current` must track the right section. Tested in Task 7.
5. **The Pixel ⇄ Cyberpunk switch mid-page:** layout remounts must keep the scroll section and focus sensible, leave no `data-cp-*` in Pixel, and leave **no unrevealed `[data-reveal]` above the fold** (`useReveal` only collects targets on mount, `src/lib/useReveal.ts`). Tested in Task 6a.

---

### Task 1: Pixel state fingerprint (I9)

**Files:** modify `scripts/qa/design-snapshot.mjs`; modify `docs/design/design-mode-ownership.md` (Pixel regression section).

**Interfaces:**
- Produces `npm run qa:snapshot -- states <dir>` and `npm run qa:snapshot -- compare-states <before> <after>`.

- [ ] Step 1: Add a `states` mode. For each design (default `pixel`), theme (day, night), and viewport (1280, 390), it finds every `a[href], button, [role="tab"], summary` in `main`, `header`, and `footer`.
  - **What it records:** the computed style of the element, its `::before`/`::after`, **and its descendants** (icons move on hover). The property list is the fingerprint's plus `scale`, `rotate`, `outline-offset`, `text-decoration-thickness`, and `text-underline-offset`.
  - **States:** rest, real mouse hover, keyboard focus, and pressed.
    - Hover uses CDP `Input.dispatchMouseEvent` at the center, after `scrollIntoView({block:'center'})`. Skip and log any element where `elementFromPoint` isn't the element or inside it (the sticky header or companion covering it).
    - Focus forces both `focus` and `focus-visible` with `CSS.forcePseudoState`.
    - Pressed forces `active` with `CSS.forcePseudoState`.
  - **Timing:** each state is read after `getAnimations()` on the element and its subtree has finished, or after 700 ms (the sheen transition is 600 ms).
  - **Output:** JSON keyed by the element's tag/sibling path.
- [ ] Step 2: Add `compare-states`, which prints differing paths and properties and exits non-zero on any difference.
- [ ] Step 3: Prove it works:
  - run `states` twice on the current tree; `compare-states` must report 0
  - temporarily change the `:hover` color of a real Pixel button rule (e.g. Pixel `.primary:hover` in `ButtonLink.module.css`); `compare-states` must report that element; then revert
- [ ] Step 4: Capture the baseline `qa-baselines/2026-11-29-pixel-states-before-phase4` (dev server on `aa6e8e5`/`0b843b9`, docs-only since `822eb59`).
- [ ] Step 5: Commit `test(qa): fingerprint Pixel hover and focus states`.

### Task 2: Preparatory extractions (no visual change)

**Files:**
- create `src/content/derived.ts` and `derived.test.ts`
- create `src/lib/useSectionSync.ts`, `src/lib/useManilaTime.ts`
- create `src/components/ProjectCard/CaseStudyDialog.tsx`
- modify `src/App.tsx`, `src/components/SiteHeader/SiteHeader.tsx` (~66–107), `src/components/ProjectCard/ProjectCard.tsx` (~317+), `src/components/AboutBento/AboutBento.tsx` (move `useManilaTime` out unchanged)

**Interfaces:**
- Produces from `derived.ts`: `published`, `examCertifications`, `courseBadges`, `stats: {value:number; label:string; icon:PixelIconName}[]`, `email: string | undefined`, `marqueeItems: string[]` (the same values as today's `App.tsx` 30–51).
- Produces `useSectionSync(ids: readonly string[], onProgress?: (progress: number) => void): { activeId: string | null; atTop: boolean }`. Progress is delivered through the callback, written to a CSS variable through a ref, so scrolling never re-renders React (as SiteHeader does today, ~66–72).
- Produces `useManilaTime(): string`.
- Produces `CaseStudyDialog`, rendered by `ProjectCard` at the same tree position.

- [ ] Step 1: Write `derived.test.ts` asserting that the counts equal those computed from `projects`/`certifications` (projects length, published length, live-link count, exam vs badge split), and that `marqueeItems` has no duplicates in skills order. Run `node --test src/content/derived.test.ts`. Expected: FAIL (module missing).
- [ ] Step 2: Create `derived.ts`, then import it in `App.tsx`. Expected: PASS.
- [ ] Step 3: Move SiteHeader's scroll logic into `useSectionSync` and extract `CaseStudyDialog` with no markup change.
- [ ] Step 4: Run `npm test`, `npm run lint`, `npx tsc -b`, `npm run qa:cyberpunk`, `qa:snapshot` compare, and `compare-states`. Expected: all pass, 0 differences.
- [ ] Step 5: Commit `refactor: extract derived content, section sync, and the case-study dialog`.

### Task 3: Interaction foundation (4a)

**Files:**
- create `src/styles/cyberpunk-interactions.css`, `src/lib/cpHooks.ts`, `src/lib/cpHooks.test.ts`
- modify `src/styles/cyberpunk-tokens.css`, `src/styles/designIsolation.test.ts`, `src/main.tsx` (import)

**Interfaces:**
- Produces `cpHooks(design: Design, kind: 'button'|'control'|'link'|'card'|'nav'|'tab'|'dive'): Record<string,string>`. It returns `{ 'data-cp-acquire': kind }` in `classic` and `{}` in `pixel`.
- Tokens (spec §5.2):

  | Token | Value |
  |---|---|
  | `--cp-bracket-size` | 10px |
  | `--cp-bracket-size-sm` | 8px |
  | `--cp-bracket-width` | 2px |
  | `--cp-acquire-offset` | 6px |
  | `--cp-acquire-lock` | 2px |
  | `--cp-press-depth` | 2px (0px reduced) |
  | `--cp-magnet-max` | 3px (0px reduced) |
  | `--cp-base-edge` | 0 3px 0 #000 |
  | `--cp-pulse-duration` | 240ms |
  | `--cp-decode-duration` | 240ms |

- [ ] Step 1: Write the tests:
  - `cpHooks.test.ts`: `cpHooks('pixel','button')` deep-equals `{}`; `cpHooks('classic','link')` deep-equals `{'data-cp-acquire':'link'}`
  - extend `designIsolation.test.ts` to scan `cyberpunk-interactions.css` and to require the new tokens

  Run `npm test`. Expected: FAIL.
- [ ] Step 2: Implement:
  - `cpHooks`
  - the tokens, with reduced-motion overrides
  - the bracket `::before` (absolute, `inset: calc(-1 * var(--cp-acquire-offset))`, corner mask, `pointer-events: none`, `opacity: 0`), shown on fine-pointer `:hover`, `:focus-visible`, and `:has(:focus-visible)`, with the offset easing to `--cp-acquire-lock`
  - forced colors: unmasked `CanvasText`

  Expected: PASS.
- [ ] Step 3: Run the Pixel checks. Expected: 0 differences. (No element emits `data-cp-acquire` until Task 4, so the brackets are first checked in the browser there.)
- [ ] Step 4: Commit `feat(cyberpunk): add the shared acquire layer and tokens`.

### Task 4: Buttons (4a)

**Files:**
- create `src/components/ButtonLink/ButtonLayers.tsx`, `src/lib/useMagnetic.ts`, `src/lib/magnet.ts`, `src/lib/magnet.test.ts`, `src/lib/usePulse.ts`
- modify `ButtonLink.tsx` and `.module.css` (Cyberpunk rules ~280–321, the shared lift ~74, the press scale ~104, `overflow` ~10), `ProjectCard.tsx` (~294 button), `scripts/qa/cyberpunk-shell.mjs`

**Interfaces:**
- Produces:
  - `ButtonLayers({ children })`, which renders `aria-hidden` base and circuit spans plus a plate span wrapping the children, in Cyberpunk only
  - `magnetOffset(pointer: {x,y}, rect: DOMRect, max: number): {x:number; y:number}` (pure; clamped to ±max, proportional to the distance from the center)
  - `useMagnetic(ref)`
  - `usePulse(ref)`
- Variant mapping (I1, I2, §7.2): primary and light get the plate; secondary and ghost get the frame; the secondary acquire turns yellow.

- [ ] Step 1: Write the tests:
  - `magnet.test.ts`: the center gives `{0,0}`, a corner is clamped to `max`, and `max 0` gives `{0,0}`
  - QA:
    - **button focus parity:** for each `[data-cp-acquire="button"]`, the bracket `::before` opacity and color after real mouse hover equal those after keyboard focus, and focus also shows a solid outline
    - **no hit-target move:** the anchor rect is identical at rest, hovered 1 px inside its edge, and pressed; `elementFromPoint` there is the element or inside it
    - **touch and reduced motion:** the plate transform is `none` and `--cp-mag-x` is unset
    - **forced colors:** the bracket border is solid
    - **active vs focus:** the colors differ
    - **Pixel:** no `[data-cp-acquire]` or `[data-cp-layer]`
    - **one pulse:** `data-cp-pulse` appears on press and is gone after 400 ms

  Expected: FAIL.
- [ ] Step 2: Implement the layers, magnet, pulse, and seating press (plate `translate: 0 var(--cp-press-depth)`, the icon nudging 3 px). Cancel the shared lift, press scale, and hover `filter` in Cyberpunk scope; set `overflow: visible` in Cyberpunk; delete the old Cyberpunk hover/active rules. Expected: PASS.
- [ ] Step 3: Run frame captures at 1280 and 390 (rest, hover, focus, press), the Pixel checks, `npm test`, and `qa:csp`.
- [ ] Step 4: Commit `feat(cyberpunk): seat-and-lock buttons`.

### Task 5: Controls, links, Dive brackets, and the decode helper (4a)

**Files:**
- modify `DisplayControls`, `SoundPrompt`, `src/styles/cyberpunk-base.css` (`a:not([class])`), `SiteFooter`, `CertificationList` (non-button links), `Gate.tsx` (Dive gets `cpHooks(...,'dive')`, Skip gets `'control'`)
- create `src/lib/decode.ts` and `decode.test.ts`

**Interfaces:**
- Produces `decode(el: HTMLElement, opts:{ signal: AbortSignal; duration?: number }): Promise<void>`. It overlays an `aria-hidden` copy at the same width, scrambles it using `scrambleText`, removes it, and never touches the real text. It resolves at once under reduced motion.

- [ ] Step 1: Write the tests:
  - `decode.test.ts`: test the pure frame function `decodeFrame(text, t)`, which returns the real text at `t = 1` and has the same length at every `t`
  - QA:
    - controls focus parity and no move
    - the link acquire shows a thicker underline (computed `text-decoration-thickness` grows) on hover and focus alike
    - Dive shows brackets on focus, has no `[data-cp-layer]`, and the existing dive QA still passes (no shard jump: start offset ≤ 4 px, scripted and real mouse)
    - the skip link is unchanged

  Expected: FAIL.
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: Run the Pixel checks and the full `qa:cyberpunk`.
- [ ] Step 4: Commit `feat(cyberpunk): acquire states for controls, links, and the Dive button`.
- [ ] Step 5: Record validation Run 30 (Phase 4a) in `docs/validation.md` and update the ownership doc; commit `docs(validation): record Phase 4a`.

### Task 6a: The page branch (pure refactor; Review Focus 5)

**Files:** create `src/pages/PixelPage.tsx`, `src/pages/CyberpunkPage.tsx`; modify `src/App.tsx`, `src/lib/useReveal.ts`, QA.

**Interfaces:**
- `App` renders `isCyberpunk ? <CyberpunkPage/> : <PixelPage/>`. `Gate` and `Companion` stay at today's tree level, outside both pages, so Pixel's sibling indexes don't change.
- `CyberpunkPage` is still today's page in this task.
- **Reveals after a switch:** `useReveal`, `useSpotlight`, and `useInterfaceSounds` move into each page (or take `design` as a dependency), so a page that mounts after a switch has its `[data-reveal]` targets observed.

- [ ] Step 1: Write the QA test (it fails now): switch Cyberpunk → Pixel and Pixel → Cyberpunk mid-page, at the skills section. Afterwards:
  - no `[data-reveal]:not([data-revealed])` is above the fold
  - the visible section is kept
  - Pixel has no `data-cp-*`
  - focus stays on the design button
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: Run the Pixel snapshot and state fingerprint (0), `npm test`, and the full `qa:cyberpunk`.
- [ ] Step 4: Note for Clive in the task report: switching designs now remounts the page, so the Skills tab choice and the name animation reset on a switch. Pixel without a switch is unchanged.
- [ ] Step 5: Commit `refactor: render each design as its own page`.

### Task 6b: The reader rail and strip (SR1–SR3)

**Files:** create `src/components/ReaderRail/ReaderRail.tsx` and `.module.css`, `src/pages/CyberpunkPage.module.css`; modify `CyberpunkPage.tsx`, `src/styles/cyberpunk-base.css` (scroll-margin ~47–56), `src/styles/global.css` (smooth scroll off under reduced motion), `scripts/qa/cyberpunk-shell.mjs` (rewrite the header-nav and dot-line checks for Cyberpunk; keep Pixel's).

**Interfaces:**
- Consumes `useSectionSync`, `nodeStates`/`currentNode`/`syncLabel`, `sections`, `derived`, `cpHooks`.
- Produces:
  - `CyberpunkPage`: a `header` (`ReaderRail`), `main#main` (keeping `SoundPrompt`), and the footer
  - `ReaderRail`: the card slot (filled in Task 7), Résumé and Email actions, `nav[aria-label="Sections"]` with node links (`aria-current="location"`), the sync readout, and DisplayControls
  - below 56rem, a sticky strip with a "Nodes" button (`aria-expanded`, `aria-controls`; Esc closes it and returns focus)

  The existing sections render inside `main` unchanged for now.

- [ ] Step 1: Write the QA tests (they fail now):
  - Cyberpunk at 1280: one `header`, one `nav[aria-label=Sections]`, one `h1`; the rail `rect.top` = 0 after scrolling 2000 px
  - every ancestor of the rail has computed `overflow` `visible` or `clip` (the sticky guard)
  - at 390, and at **320 × 200** (1280 × 800 at 400% zoom, via `Emulation.setDeviceMetricsOverride`): no horizontal overflow
  - at 390: the `#projects` deep link puts its heading below the strip, not under it
  - at height 460 (below `30rem`): the strip is static
  - Nodes menu: keyboard open, Esc, and focus return
  - reduced motion: computed `scroll-behavior` is `auto`
- [ ] Step 2: Build the rail and strip, and switch the scroll-margin to the rail or strip. Expected: PASS.
- [ ] Step 3: The UI Designer reviews the 1280, 900, and 390 captures (suggestions to Clive); Clive decides; apply only the approved changes.
- [ ] Step 4: Run the Pixel checks, `npm test`, `qa:csp`, and the companion suite.
- [ ] Step 5: Commit `feat(cyberpunk): the Shard Reader rail`.

### Task 6c: Section arrival scan (SR7)

**Files:** modify `src/styles/cyberpunk-interactions.css` (or a reader stylesheet), QA.

- [ ] Step 1: QA (fails now): the first time a section is revealed in Cyberpunk, a scan animation runs on it; on scrolling back it doesn't run again; none under reduced motion or forced colors; Pixel has no scan.
- [ ] Step 2: Implement it, keyed off `useReveal`'s `data-revealed`. Expected: PASS.
- [ ] Step 3: Run the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): a one-time scan as each section arrives`.

### Task 7: The rail card and the gate retarget (SR2, SR9; Review Focus 1, 4)

**Files:**
- modify `src/components/IdentityCard/IdentityCard.tsx` and `.module.css` (add `variant="rail"`: no tilt, a static decorative port with the seated shard, the dock attribute `data-dock-target`, and the stats/location row outside `[data-identity-name]`)
- modify `Gate.tsx` (~140–142: `[data-dock-target] [data-identity-portrait]` and `[data-dock-target] [data-identity-name]`, scoped so the gate dialog's own copies never match), `dive.ts` and `dive.test.ts`, `ReaderRail.tsx`, and QA
- **Docking rule:** the sticky rail is always on screen, so `shouldDock` always passes. The dock decision is explicit: `matchMedia('(min-width: 64rem)')` (holds at any zoom), passed into `planDive` as `canDock`. The 56–64rem compact rail shows a card the gate must not dock onto.

**Interfaces:**
- Consumes the `stats` from `derived`, and `useManilaTime` (extracted in Task 2).
- Produces a dock target with three name lines only.

- [ ] Step 1: Write the tests (they fail now):
  - unit (`dive.test.ts`): `planDive(false, false, true)` ends with `release`; `planDive(false, true, true)` ends with `handoff, landing`
  - QA at 1280: the dive ends with the rail card name block having 3 children and no inline `opacity`/`transform`, and focus on `#main`
  - QA at 1023 px and at 900 px (the compact rail): the dive takes the release path (stages end with `release`) and leaves nothing behind
  - a mid-scroll dive, then clicking rail node `#skills`: `aria-current` is on skills
  - existing gate checks (Skip at every stage, reduced motion, forced colors) still pass
- [ ] Step 2: Implement. The hero `IdentityCard` stays in place until Task 8, because it holds the page's `h1`. Expected: PASS.
- [ ] Step 3: Run frame captures of the dock at 1280 and the release at 900 and 390; the UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): dock the gate onto the rail card`.

### Task 8: The reader hero and themed buttons (I5, I7)

**Files:** create `src/components/ReaderHero/ReaderHero.tsx` and `.module.css`; modify `src/content/cyberpunk.ts` (+test), `CyberpunkPage.tsx`, QA.

**Interfaces:**
- Produces `ReaderHero`: `section#top` with `KineticName` as the `h1#hero-heading`, the profile tag, `profile.headline`, and two `ButtonLink`s:
  - "Access completed gigs" with visible plain words "View projects" (→ `#projects`)
  - "Extract personnel shard" with visible plain words "Download résumé (PDF)" (→ the résumé download, or "Contact me" → `#contact`)
- Labels live in `cyberpunk.ts`; `decode()` runs on press of these two only.

- [ ] Step 1: Write the tests (they fail now):
  - unit: the hero labels exist in `cyberpunk.ts`
  - QA: each accessible name contains its visible text; on press, the real label text is unchanged, the decode copy is `aria-hidden` and gone within 400 ms; no decode under reduced motion; one `h1`
- [ ] Step 2: Implement, and remove the hero `IdentityCard` from `CyberpunkPage` in the same change, so the page always has exactly one `h1`. The variant itself is deleted in Task 15. Expected: PASS.
- [ ] Step 3: The UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): the reader hero with themed actions`.

### Task 9: Identity section (`#about`; spec §7.1)

**Files:** create `src/components/IdentitySection/IdentitySection.tsx` and `.module.css`; modify `CyberpunkPage.tsx`, QA.

- [ ] Step 1: QA (fails now): `#about` exists in Cyberpunk with `profile.about` paragraphs and the focus chips; the stats appear only on the rail card (count `dd` values that equal `stats` values in `main`: 0).
- [ ] Step 2: Implement it as a prose column in the shell's panel language. Expected: PASS.
- [ ] Step 3: Run the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): the identity section`.

### Task 10: Gig archive (SR4; Review Focus 3)

**Files:** create `src/components/GigArchive/GigArchive.tsx`, `GigRow.tsx`, `ProjectionViewport.tsx`, `.module.css`, `src/lib/readingBand.ts` (+test); modify `CaseStudyDialog.tsx` (accepts a morph source element), QA.

**Interfaces:**
- Produces:
  - `pickReading(entries: {id:string; top:number; bottom:number}[], viewportH:number): string | null`, a pure function using the band `-45% 0 -50% 0`
  - `GigRow` (a plain button opening `CaseStudyDialog`, plus the existing live and code links)
  - `ProjectionViewport({ project })`: `aria-hidden`, `alt=""`, one fixed-size `img`, `decode()` before the swap, a scan plus a 200 ms chromatic resolve, not rendered under 64rem
- Morph source: the clicked row's image if visible, otherwise the viewport image only when it shows that gig.

- [ ] Step 1: Write the tests (they fail now):
  - unit: `pickReading` picks the row crossing the band
  - QA:
    - every row opens its dialog with the right title
    - the viewport is `aria-hidden` and its `src` changes after scrolling to the third gig
    - under 64rem no viewport is rendered, and no network request matches the viewport's own image URL (CDP `Network.requestWillBeSent`)
    - after the viewport swaps to gig 3, opening gig 1's dialog shows gig 1
    - forced colors: no scan layer
    - reduced motion: instant swap
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: Run frame captures of the swap; the UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): the gig archive with a projection viewport`.

### Task 11: Secure comms console

**Files:** create `src/components/CommsConsole/CommsConsole.tsx` and `.module.css`; modify `CyberpunkPage.tsx`, QA.

- [ ] Step 1: QA (fails now): `#contact` in Cyberpunk shows the channel rows Email, LinkedIn, and GitHub (and résumé if present) as real links with the same hrefs as Pixel. After `npm run build`, a test greps `dist/` and fails if the full email address appears as one string.
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: Run the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): the secure comms console`.

### Task 12: Loadout (SR5, SR10)

**Files:** create `src/components/Loadout/Loadout.tsx` and `.module.css`; modify `src/content/cyberpunk.ts` (+test: `loadoutSlots`), `CyberpunkPage.tsx`, QA.

**Interfaces:**
- Produces `loadoutSlots: Record<string, string>`, keyed by `skillGroups[].title`:

  | Skill group | Slot name |
  |---|---|
  | Frontend | Optical interface |
  | Backend | Neural architecture |
  | Databases | Memory core |
  | Testing & quality | Diagnostics suite |
  | UI/UX & responsive | Visual cortex |
  | Tools & AI | Utility implants |

- [ ] Step 1: Write the tests (they fail now):
  - unit: every `skillGroups` title has a slot, and no slot is unused
  - QA:
    - six slots, each showing the themed and plain names and its skills with the projects that use them (the same data as `SkillsMatrix`)
    - no percentages (no `%` in the loadout text)
    - the assisted marker is shown as an icon plus text
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: The UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): the loadout schematic`.

### Task 13: Personnel log and verification log (SR6)

**Files:** create `src/components/PersonnelLog/*`, `src/components/VerificationLog/*`; modify `CyberpunkPage.tsx`, QA.

- [ ] Step 1: QA (fails now):
  - `#resume` shows education and organizations plus the résumé download
  - `#certifications` is a `table` with a caption, headers Issuer, Credential, Issued, and Verify, one row per published item, Verify links with the same hrefs as Pixel, and the exam vs course badge split kept
  - text contrast ≥ 4.5:1 for cells
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: The UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): personnel and verification logs`.

### Task 14: Deferred interactions on the new pieces (I8 and the card, nav, and tab families)

**Files:** modify `GigRow`, `VerificationLog` rows, `ReaderRail` nodes, `Loadout` slots, `IdentityCard` (rail portrait refraction), `cyberpunk-interactions.css`, QA.

- [ ] Step 1: QA (fails now):
  - focus parity and no move for `card` (rows), `nav` (rail nodes and Nodes menu), and `tab` (slots, if interactive)
  - rows use `:has(:focus-visible)`, not `:focus-within`
  - refraction is present on the rail portrait; absent in forced colors and under `prefers-contrast: more`; static 1 px under reduced motion
- [ ] Step 2: Implement. Expected: PASS.
- [ ] Step 3: The UI Designer reviews; then the Pixel checks.
- [ ] Step 4: Commit `feat(cyberpunk): acquire states for rows, rail nodes, and slots`.

### Task 15: Cleanup, verification, review, and records

**Files:**
- delete the Cyberpunk-only code no longer used: SiteHeader's Cyberpunk branch, `SyncRail` (if unused), the `IdentityCard` hero variant, and the old Cyberpunk hero styles
- modify the ownership doc, `docs/validation.md`, and QA

- [ ] Step 1: Remove dead code; `npm run lint` must stay clean, with no unused exports.
- [ ] Step 2: Run the full verification:
  - `npm test`, lint, `tsc -b`, build
  - `qa:cyberpunk`, `qa:csp`, companion
  - the Pixel snapshot and state fingerprint (0)
  - a keyboard-only pass
  - frame captures at 1280, 900, and 390
- [ ] Step 3: Fresh Code Reviewer subagent on `aa6e8e5..HEAD`; report the findings to Clive and fix only the approved ones (each RED → GREEN).
- [ ] Step 4: Record validation Runs 31+ and the ownership doc; do the AEGIS closeout (session record, Open Items, daily note, read-back) and give Clive a Codex handoff prompt for the roadmap re-cut (Phases 4–6 merged into the Shard Reader work).
- [ ] Step 5: Commit `docs(validation): record the Shard Reader`.
