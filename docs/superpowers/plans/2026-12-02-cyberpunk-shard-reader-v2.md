# Cyberpunk Shard Reader v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Cyberpunk sidebar frame with a hero hologram card and a right-edge node line, give every section a photo backdrop, and rebuild each section's content as its own interaction (dossier, hologram archive, implant chip, data tape, badge wallet, terminal).

**Architecture:**
- All work is Cyberpunk-only, under `CyberpunkPage` and `html[data-design="classic"]`. Pixel's tree is never touched.
- Each section becomes one focused component folder under `src/components/`, reading only from `src/content`.
- Shared motion and geometry helpers live in `src/lib` as pure, unit-tested functions; components stay thin.
- The approved mockups in `.superpowers/brainstorm/` are the visual reference, not code to paste.

**Tech Stack:** React 19, TypeScript, Vite, CSS Modules, Vitest, CDP-driven QA (`scripts/qa/cyberpunk-shell.mjs` with `--only` groups).

**Spec:** `docs/superpowers/specs/2026-12-02-cyberpunk-shard-reader-v2-design.md`, which amends `docs/superpowers/specs/2026-11-29-cyberpunk-shard-reader-design.md`. Where they differ, v2 wins.

## Global Constraints

- **Pixel:** its look, DOM and behavior never change. The Pixel appearance snapshot must show 0 differences after every task.
- **No new runtime dependencies.** CSP unchanged (`font-src 'self'`, images self-hosted). No WebGL.
- **No perpetual motion, no scroll-jacking.**
- **Reduced motion:** final states, instant.
- **Forced colors:** no decorative layers.
- **Content:** every animated text is in the DOM from the start. Every reveal has a keyboard and focus path. Hidden panels are `inert`.
- **Contrast:** text contrast ≥ 4.5:1, including over every photo.
- **Layout:** no horizontal overflow at 320 px or 400% zoom.
- **Facts:** only from `src/content`; no new facts. Copy wording is provisional and is settled in Clive's review (V12).
- **Fonts:** Chakra Petch (already self-hosted as "Chakra Petch UI") for hologram text, titles and labels.
- **Assets:** original art only. The photos are the six approved `layout-v3` Unsplash photos, credited in `public/scenes/CREDITS.md`. No Cyberpunk 2077 or Edgerunners material.
- **Copy:** US English. Match the existing UI copy casing.
- **Content drives everything:** adding a project, skill or credential is only a new entry in `src/content` (plus its screenshot in `public/projects/`). No component hardcodes a count, a "GIG 04", a position table sized for 4, or a list of slugs. Shard numbers, traces, viewer pages, bus entries, tape ticks and wallet chips are all derived from the arrays (Clive, 2026-12-02).
- **Section ids stay:** `#about`, `#projects`, `#skills`, `#resume`, `#certifications`, `#contact`.
- **Git:** stage by path only. Never stage `.claude/`, `package*.json`, `reports/` or `research_notes/`. No stash, checkout --, reset or clean. Never push.
- **QA:** while fixing, run only the affected `--only` groups. Run the full `qa:cyberpunk` once per task, before its final commit. The Pixel state fingerprint, `qa:companion` and `qa:csp` run at milestones (after Tasks 3, 7, 12) or when a file Pixel renders changes.

## Review Focus

1. **A load that isn't at the top of the page while the gate shows** (deep link, restored scroll): the gate releases in place, never docking onto an off-screen card. Test in Task 2.
2. **Fast input during viewer motion** (Next spam, switching projects mid-assembly, Esc mid-open): the viewer ends in one consistent state, focus is correct, and nothing stays half-visible. Test in Task 7.
3. **A bright photo region behind text:** every section's text measures ≥ 4.5:1 against its rendered backdrop. Test in Task 1.
4. **Growth:** 10 projects, 40 skills and 20 credentials stay usable, through "+N more", filters and counters. Test fixtures only, never shipped content. Tests in Tasks 8 and 10.
5. **Resize or rotate while the rack or viewer is open:** traces redraw, the emitter hand-off rect is re-measured, and no element is stranded off-screen. Tests in Tasks 5 and 7.
6. **A new project with different data** (more projects, an optional field missing, a long title): it appears everywhere automatically and nothing breaks or overflows. Tests in Tasks 5, 6 and 8, plus the "how to add a project" check in Task 12.

---

### Task 1: Section photo backdrops (V3, §5.2)

**Files:**
- Create:
  - `scripts/assets/grade-photos.py` (one-off dev tool; not run in CI)
  - `public/scenes/{identity,archive,loadout,personnel,credentials,comms}.webp`
  - `public/scenes/CREDITS.md`
  - `src/content/scenes.ts` (+ `scenes.test.ts`)
  - `src/components/SectionScene/SectionScene.tsx` and `.module.css`
- Modify:
  - `src/pages/CyberpunkPage.tsx`: wrap each section in `SectionScene`
  - QA: new group `scenes`

**Interfaces:**
- Produces:
  - `scenes: Record<SectionId, { src: string; alt: ''; credit: { photographer: string; url: string } ; scrim: number }>`
  - `<SectionScene id={SectionId} eager?: boolean>{children}</SectionScene>`

- [ ] **Step 1:** Download the six photos named in the v2 spec V3. Use the Unsplash URLs in `.superpowers/brainstorm/1517-1796059019/content/layout-v3.html` and its credits table; Clive approved these six only. Grade each with `grade-photos.py` (Pillow via `py -3`; if Pillow is missing, report BLOCKED, never `pip install` silently): a gradient map to the tokens `--cp-structure`, `--cp-cyan`, `--cp-signal`. Output 800 px wide WebP files, each under 200 KB. Write `CREDITS.md` with photographer, URL and "Unsplash License".
- [ ] **Step 2: Failing tests.**
  - Unit: every `SectionId` has a scene, and every `src` file exists under `public/`.
  - QA `scenes`:
    - each section's text contrast is ≥ 4.5:1, sampled against the rendered backdrop (Review Focus 3)
    - under 64rem, only the photos of sections in or near the viewport have loaded
    - forced colors shows no photo
- [ ] **Step 3: Implement `SectionScene`.**
  - An `aria-hidden` backdrop image: `loading="lazy"` unless `eager`, which the hero uses.
  - A CSS effects layer: scanlines, fog, and a scrim with opacity from `scrim`.
  - A pointer parallax of at most 8 px, off on touch and under reduced motion.
- [ ] **Step 4:** Run `npm test`, `npm run qa:cyberpunk -- --only scenes`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(cyberpunk): section photo backdrops`.

### Task 2: Hero hologram card and gate docking from the top only (V1, §5.1)

**Files:**
- Modify:
  - `src/components/ReaderHero/*`: holds the hologram card (portrait, name, role, status)
  - `src/components/IdentityCard/*`: `variant="hero"` becomes the dock target
  - `src/components/Gate/Gate.tsx` and `src/lib/gate.ts` (+test)
  - `src/pages/CyberpunkPage.tsx`, `CyberpunkPage.module.css`: remove the sidebar grid
  - QA groups `gate`, `dive`, `railcard`: rewrite to the hero target
- Test: `src/lib/gate.test.ts`

**Interfaces:**
- Produces: `canDock(width: number, scrollY: number): boolean`, true only when `width >= 1024` (64rem) and `scrollY <= 1`. It replaces the media-query-only check.
- The `[data-dock-target]` attribute moves to the hero card.

- [ ] **Step 1: Failing tests.**
  - Unit: `canDock(1280, 0) === true`, `canDock(1280, 400) === false`, `canDock(800, 0) === false`.
  - QA:
    - a fresh load at the top docks onto the hero card, and the card has its three name lines and no inline styles
    - a fresh load of `/#projects` (gate showing) releases in place (Review Focus 1)
- [ ] **Step 2: Implement.**
  - The card reserves its size so a font or photo shift can't move it.
  - The card is measured with tilt off.
  - Change the layout to full-width content. The rail markup leaves the page; `ReaderRail` stays in the repo until Task 12.
- [ ] **Step 3:** Run `npm test`, `npm run qa:cyberpunk -- --only gate,dive,railcard,hero`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the hologram card docks in the hero`.

### Task 3: Right-edge node line, top bar and docked actions (V1, V2, §5.1). MILESTONE

**Files:**
- Create: `src/components/NodeLine/NodeLine.tsx` and `.module.css`
- Modify:
  - `src/pages/CyberpunkPage.tsx`
  - `src/lib/useSectionSync.ts` (reused, not rewritten)
  - QA groups `rail` and `strip`: rewrite as `nodes` and `topbar`

**Interfaces:**
- Consumes: `useSectionSync(ids, onProgress)` and `sections` from `src/content/sections.ts`.
- Produces: `<NodeLine />`. It is the page's only `nav aria-label="Sections"`. It holds six hash links with `aria-current="location"` and a progress fill driven by the CSS variable `--cp-progress`.

- [ ] **Step 1: Failing QA tests.**
  - One `h1`, one nav "Sections", and no element with a scrollbar in the frame.
  - The current node follows scrolling.
  - Labels show on `:focus-visible`.
  - Résumé and Email sit under the line, each ≥ 44 px.
  - Under 56rem a top bar with a "Nodes" menu: `aria-expanded`, Esc closes it and focus returns.
  - At `(max-height: 30rem)` and at 400% zoom it uses the top bar.
- [ ] **Step 2:** Implement. Move the sync readout and the display controls from `ReaderRail` into the node line and the top bar.
- [ ] **Step 3:** Run `npm test`, the full `qa:cyberpunk` once, the Pixel snapshot and fingerprint, `qa:companion`, and `npm run build && npm run qa:csp`. Expected: all PASS, Pixel 0.
- [ ] **Step 4:** Commit: `feat(cyberpunk): a right-edge node line replaces the sidebar`.

### Task 4: Identity dossier (V4, V5)

**Files:**
- Modify:
  - `src/components/IdentitySection/*`: rebuild as the dossier
  - QA group `identity`
- Create: `src/lib/countUp.ts` (+test)

**Interfaces:**
- Produces: `countUp(to: number, t: number): number`, an eased integer for `t` in 0..1 (`t = 0` gives 0, `t = 1` gives `to`).
- The readouts read `profile`, `stats`, `profile.focus` and `profile.education` only.

- [ ] **Step 1: Failing tests.**
  - Unit: `countUp`.
  - QA:
    - seven readouts are reachable by Tab, and each shows its context line on focus
    - "Read full profile" toggles `aria-expanded`, and its content is inert while closed
    - the arrival runs once at 30% in view and finishes in ≤ 1.8 s
    - reduced motion shows the final state at once
    - the portrait has no red duotone: the mean of its hue sample is not red-dominant
- [ ] **Step 2:** Implement from `content-identity-v3.html`. The arrival is CSS-delayed per element, and `decode` settles on a timer fallback.
- [ ] **Step 3:** Run `npm test`, `--only identity,scenes`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the identity dossier`.

### Task 5: Archive rack, page emitter and conduits (V6, V6a, V6f)

**Files:**
- Create:
  - `src/components/HoloArchive/ShardRack.tsx`, `PageEmitter.tsx`, `HoloArchive.module.css`
  - `src/lib/conduits.ts` (+test)
- Modify:
  - `src/pages/CyberpunkPage.tsx`: `GigArchive` is replaced
  - QA group `archive`: rewrite

**Interfaces:**
- Produces:
  - `routeConduits(ports: Point[], emitter: Point): string[]`: one SVG path per port, with right-angle routing and no two paths crossing
  - `<ShardRack onOpen(slug, from: HTMLElement)>`
  - `<PageEmitter ref>`: exposes `getRect(): DOMRect`

- [ ] **Step 1: Failing tests.**
  - Unit: `routeConduits` with 4 and with 10 ports: no crossings, and each path starts at its port and ends at the emitter.
  - QA:
    - the closed rack is shown at load and nothing auto-opens (V6a)
    - shards are buttons, and ↑ and ↓ move between them
    - hover or focus lights that shard's trace and shows a ghost preview with `aria-hidden`
    - after a resize, the traces redraw to the new port positions (Review Focus 5)
    - with a 7-project fixture: 7 shards numbered GIG 01–07, 7 traces, the rack and emitter fit without overflow at 1280 and 375 (Review Focus 6)
    - at 375 the emitter sits above the rack
- [ ] **Step 2:** Implement from `content-archive-holo-v7.html` (the rack and page part only). Reuse `isOnScreen` from `src/lib/onScreen.ts`.
- [ ] **Step 3:** Run `npm test`, `--only archive`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the shard rack wired to an emitter`.

### Task 6: Hologram viewer, layered panels and paging (V6c, V6e, V6h)

**Files:**
- Create:
  - `src/components/HoloArchive/HoloViewer.tsx`, `HoloPanel.tsx`
  - `src/lib/panelLayout.ts` (+test)
  - `src/content/caseStudy.ts` (+test)
- Modify: QA group `projection`, which becomes `viewer`

**Interfaces:**
- Consumes: `projects` and `ShardRack`'s `onOpen`.
- Produces:
  - `caseStudyPages(p: Project): { id: 'img'|'overview'|'problem'|'built'|'features'|'stack'|'proof'|'limits'; label: string }[]`, 8 pages in V6c order
  - `panelPose(index: number, front: number, count: number): { x: number; y: number; z: number; rotY: number; dim: number; blur: number }`, where the front panel is `{0,0,0,0,0,0}`
  - `<HoloViewer open slug onClose onSwitch(slug)>`, a native `<dialog>` opened with `showModal()`

- [ ] **Step 1: Failing tests.**
  - Unit: `caseStudyPages` order and labels; `panelPose` puts the front at zero and pushes the others back (z < 0) with wrap-around.
  - QA `viewer`:
    - clicking a shard opens the dialog, focus lands on the title, and the background is inert
    - ◂ ▸, ← →, the index and clicking a side panel all bring that panel to the front
    - only the front panel is in the tab order
    - the live region says "Panel 3 of 8: What I built"
    - the Projects control and Prev/Next switch project, resetting to page 1
    - ✕, Esc and the backdrop close it, and focus returns to the shard
    - front-panel body text is 19 px Chakra Petch at ≥ 4.5:1
    - Pixel's `CaseStudyDialog` is untouched (Pixel snapshot)
    - with a 7-project fixture, the Projects control lists all 7 and Prev/Next wrap from 07 to 01; a project with no live link, no limitations or no screenshot still renders its pages (missing pages are skipped, never empty) (Review Focus 6)
- [ ] **Step 2:** Implement the static layout and the paging; the motion comes in Task 7. Phone: the card stack. Reduced motion or forced colors: one flat panel.
- [ ] **Step 3:** Run `npm test`, `--only viewer,archive`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the layered hologram viewer`.

### Task 7: Viewer motion, one continuous open, switch and close (V6g). MILESTONE

**Files:**
- Create: `src/lib/holoTimeline.ts` (+test)
- Modify: `HoloViewer.tsx`, `PageEmitter.tsx`, `src/styles/cyberpunk-base.css` (`scrollbar-gutter: stable`)

**Interfaces:**
- Produces:
  - `openTimeline(reduced: boolean): { step: 'packet'|'flare'|'glide'|'veil'|'cone'|'panels'|'bars'; start: number; end: number }[]`
    - full motion: total ≤ 1500 ms, with each step overlapping the next
    - reduced motion: every step is `{start: 0, end: 0}`
  - `closeTimeline` is the reverse of `openTimeline`.
- An in-flight timeline can be cancelled: a new open, switch or close cancels the running one and snaps to its end state.

- [ ] **Step 1: Failing tests.**
  - Unit: totals, overlaps and the reverse.
  - QA:
    - the viewer's emitter starts within 2 px of the page emitter's rect (no jump)
    - the page doesn't shift sideways on open
    - the shard's trace stays lit while open
    - closing returns the emitter to the page rect and focus to the shard
    - pressing Next 10 times and Esc during assembly ends closed and consistent, with focus on the shard (Review Focus 2)
    - after a resize while open, the hand-off rect is re-measured on close (Review Focus 5)
- [ ] **Step 2:** Implement from `content-archive-holo-v7.html`, with shared easing tokens and no endless animation.
- [ ] **Step 3:** Run `npm test`, the full `qa:cyberpunk` once, the Pixel snapshot and fingerprint, `qa:companion`, and `qa:csp`. Expected: all PASS, Pixel 0.
- [ ] **Step 4:** Commit: `feat(cyberpunk): one continuous hologram open and close`.

### Task 8: Loadout implant chip with project bus (V7)

**Files:**
- Create:
  - `src/components/Loadout/Loadout.tsx`, `ImplantChip.tsx`, `ProjectBus.tsx`, `.module.css`
  - `src/lib/loadoutLinks.ts` (+test)
- Modify: `CyberpunkPage.tsx`; new QA group `loadout`

**Interfaces:**
- Produces: `loadoutLinks(groups: SkillGroup[], projects: Project[]): { sector: string; skills: Skill[]; projectSlugs: string[] }[]`. The six sectors use the SR10 names in SR10 order; each skill's `projects` array drives the links.

- [ ] **Step 1: Failing tests.**
  - Unit: sector names and order, and links both ways.
  - QA:
    - selecting a sector, skill or project lights its links and puts one concise summary in the live region
    - the bus shows the first 8 projects (6 at 375), then "+N more"
    - with a 10-project, 40-skill fixture, nothing overflows and the counts are right (Review Focus 4)
- [ ] **Step 2:** Implement from `content-loadout.html` A and `content-loadout-scale.html`.
- [ ] **Step 3:** Run `npm test`, `--only loadout`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the implant chip loadout`.

### Task 9: Personnel data tape (V8)

**Files:**
- Create: `src/components/DataTape/DataTape.tsx` and `.module.css`, `src/lib/tape.ts` (+test)
- Modify: `CyberpunkPage.tsx` (`#resume`); new QA group `tape`

**Interfaces:**
- Produces: `tapeEntries(profile, certifications): { kind: 'education'|'org'|'now'|'cert-tick'; date: string; label: string; href?: string }[]`, sorted by date. Certification ticks link to `#certifications`.

- [ ] **Step 1: Failing tests.**
  - Unit: order, and that the ticks carry `href: '#certifications'`.
  - QA:
    - the slider has `aria-valuetext` naming the entry
    - arrow keys and tick clicks move the playhead
    - reduced motion jumps straight to the entry
- [ ] **Step 2:** Implement from `content-personnel.html` A, with the credential ticks.
- [ ] **Step 3:** Run `npm test`, `--only tape`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the personnel data tape`.

### Task 10: Holo badge wallet (V9)

**Files:**
- Create: `src/components/BadgeWallet/BadgeWallet.tsx` and `.module.css`
- Modify: `CyberpunkPage.tsx` (`#certifications`); new QA group `wallet`

**Interfaces:**
- Consumes: `published` from `src/content/derived.ts`, and the `kind`, `skills`, `credentialId` and `url` fields on `Certification`.

- [ ] **Step 1: Failing QA tests.**
  - Arrow keys, Home and End move through the fan; Enter and Space flip; Esc flips back.
  - Focus lands on the real Verify link after a flip.
  - The filter by kind shows counts, and the counter reads "01 / 09".
  - Under reduced motion there's no 3D, and the faces swap.
  - With a 20-credential fixture it stays usable (Review Focus 4).
- [ ] **Step 2:** Implement from `content-credentials-v2.html`.
- [ ] **Step 3:** Run `npm test`, `--only wallet`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the holo badge wallet`.

### Task 11: Terminal handshake comms (V10)

**Files:**
- Modify: `src/components/CommsConsole/*` (rebuild as the terminal) and QA group `comms`

- [ ] **Step 1: Failing QA tests.**
  - Running a channel prints the handshake, then the real address with Open and Copy.
  - Copy confirms on screen and in a polite live region.
  - The address text is in the DOM before the animation runs.
  - Reduced motion prints at once.
- [ ] **Step 2:** Implement from `content-comms.html` A.
- [ ] **Step 3:** Run `npm test`, `--only comms`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(cyberpunk): the terminal handshake`.

### Task 11b: Section transitions and one section per window (V13, V14)

**Reference:** `.superpowers/brainstorm/1985-1796372796/content/section-transitions-v2.html` (approved). Build the real version in the site; do not paste the mockup.

**Files:**
- Create: `src/lib/sectionStack.ts` (+test), `src/styles/cyberpunk-stack.css`.
- Modify: `CyberpunkPage.tsx`, `SectionScene`, `Loadout`, `IdentitySection`, `BadgeWallet`, `DataTape` (fit rules only), `NodeLine` (jumps), `src/lib/deepLink.ts`; QA group `stack`.

**Interfaces:**
- Produces: `holdFor(sectionHeight: number, viewportHeight: number, hold: number): { top: number; extra: number }`, the sticky top and the extra scroll distance per section (tall sections get a negative top).
- Produces: `fits(viewport: { w: number; h: number }): boolean`, true when the one-window layout applies (height ≥ ~600 px and readable sizes hold).

- [ ] **Step 1: Failing tests.**
  - Unit: `holdFor` and `fits` at the sizes the mockup used.
  - QA `stack`:
    - at 1280×800 and 1440×900, every section's height equals the viewport and doesn't change after clicking skills chips, the profile drawer, wallet filters and flips, tape marks or comms channels
    - at 1280×600 and 375×812, the tall fallback works (it scrolls, then recedes)
    - the outgoing section's scale and opacity change as the next one rises, and scrolling stays native (no `preventDefault` on wheel or touch)
    - each section's entrance plays once
    - node-line jumps and a fresh `/#contact` load land on the right section
    - Tab never lands in a covered or receded section
    - reduced motion and forced colors give a plain page
    - no horizontal overflow at 320 px
- [ ] **Step 2: Implement.** Scroll-driven animations first, with the passive fallback. The Identity full profile becomes an in-section drawer (Esc, focus return). The Skills panel scrolls internally. The wallet scales with the height.
- [ ] **Step 3: Verify.** Run `npm test`, the full `qa:cyberpunk` once, the Pixel snapshot and the state fingerprint. Pixel must be untouched.
- [ ] **Step 4: Commit.** `feat(cyberpunk): stacked section transitions, one section per window`.

### Task 12: Cleanup, verification, review and records. MILESTONE

**Files:**
- Delete the Cyberpunk-only code that is now unused:
  - `GigArchive`, `SyncRail`'s Cyberpunk branch
  - `ProjectCard`'s Cyberpunk branch
  - Already removed in Task 3: `ReaderRail` and `IdentityCard`'s rail variant
  - Shard's `gateHook`
- First check with Grep that each one has no remaining importer.

- [ ] **Step 1: Cleanup.** Delete the unused code, then run `npm test`, lint, `tsc -b`, `build`, `test:dist`, the full `qa:cyberpunk`, the Pixel snapshot and fingerprint, `qa:companion` and `qa:csp`. Expected: all PASS, Pixel 0.
- [ ] **Step 1b: Growth check.** Write `docs/adding-content.md`: how to add a project, skill or credential (the fields, the screenshot size and format, what appears where). Prove it by temporarily adding a fifth sample project in a test fixture: the rack, viewer, loadout bus and Pixel page all pick it up with no component edits. Never ship the sample.
- [ ] **Step 2: Frames.** Capture each section at 1280, 900 and 390. The UI Designer reviews them, and Clive sees the findings.
- [ ] **Step 3: Final review.** Run the whole-branch review with the most capable model. Show the findings to Clive and fix only what he approves.
- [ ] **Step 4: Records.**
  - Update the AEGIS vault: the session record, Open Items, the daily note, a read-back.
  - Write a Codex handoff prompt.
- [ ] **Step 5:** Clive's copy review (V12), then the finishing-branch menu. Never push without his OK.

---

## Amendment tasks, 2026-12-04 (spec §9, V15–V23)

Run Tasks 13–21 in order, before Task 12 steps 3–5. Every Global Constraint applies, as do the per-task routine and Pixel never changing. Each task's QA groups run while working. The full `qa:cyberpunk`, the Pixel snapshot and the fingerprint run once at the end of each task.

### Task 13: Refresh to top and a lighter hold (V15)

**Files:**
- Modify: `src/lib/sectionStack.ts` (+test), `src/lib/deepLink.ts`.
- QA group: `stack`.

- [ ] **Step 1: Failing checks.**
  - Unit: `HOLD` is 0.14.
  - QA `stack`: scroll halfway down and reload with no hash. The page lands at `scrollY` 0, and Identity's entrance (window 1 after Task 16; until then, the first window's) replays.
  - QA `stack`: a reload with `#contact` still lands on Contact.
- [ ] **Step 2: Implement.**
  - Set `history.scrollRestoration = 'manual'` in Cyberpunk only, and scroll to 0 on load when there's no hash.
  - Set `HOLD = 0.14`.
- [ ] **Step 3: Verify, then commit.** Commit message: `fix(cyberpunk): start at the top on refresh, lighter section hold`.

### Task 14: Entrances for every section (V16)

**Files:**
- Modify: `HoloArchive`, `Loadout`, `DataTape` (replaced in Task 18, so keep it minimal), `BadgeWallet`, `CommsConsole` (CSS plus one shared hook).
- Create: `src/lib/useEntrance.ts` (+test). Reuse Identity's once-only "plays when 30% in view" logic if it can be lifted. Ask if it can't.
- QA group: `stack`, with a new check per section.

**Interfaces:**
- Produces: `useEntrance(ref, threshold = 0.3): 'pre' | 'go' | 'done'`. It runs once per load. Under reduced motion it returns `'done'` at once.

- [ ] **Step 1: Failing checks.** For each of the five sections: before it's in view, its `data-phase` is `pre`. After it's 30% or more in view, the phase is `go`, and it reaches `done` within 1.2 s. Scrolling away and back replays nothing. Reduced motion means `done` at once, with no animations.
- [ ] **Step 2: Implement.** One entrance per section, in its own style, using transform and opacity only:
  - the rack slides in shard by shard
  - the core powers on
  - the wallet cards fan in
  - the comms terminal is skipped until Task 20 (it keeps its handshake)
- [ ] **Step 3: Verify, then commit.** Commit message: `feat(cyberpunk): section entrances`.

### Task 15: Identity: slower entrance, live seconds, readable details on hover (V17)

**Files:**
- Modify: `IdentitySection.tsx`, `IdentitySection.module.css`.
- Modify: `src/lib/useManilaTime.ts`. Add an opt-in `{ seconds: true }`. Pixel's `AboutBento` call stays unchanged.
- QA group: `identity`.

- [ ] **Step 1: Failing checks.**
  - The entrance takes about 1.6× its old length (update the 1.8 s limit).
  - The clock text changes within 1.1 s with no reload.
  - Hovering or focusing an item makes its detail text at least 14 px with contrast of at least 4.5:1, and moves it. Under reduced motion it doesn't move.
  - Unit: `useManilaTime({ seconds: true })` formats with seconds and lines up with the second.
- [ ] **Step 2: Implement, then verify.** Pixel's clock stays the same, so the snapshot shows 0 differences.
- [ ] **Step 3: Commit.** Commit message: `feat(cyberpunk): identity pacing, live clock, readable details`.

### Task 16: Remove the hero; the gate docks on Identity (V18)

**Files:**
- Delete: `src/components/ReaderHero/*` and the hero-only `IdentityCard variant="hero"` code (Grep for importers first).
- Modify: `CyberpunkPage.tsx`, `IdentitySection` (the name becomes `h1`, and the portrait is the dock port), `src/components/Gate/*` and `src/lib/gate.ts` (the dock target), `SectionScene` (no `top` scene), `deepLink.ts`.
- QA groups: `gate`, `stack`, `scenes`, `identity`. Retarget hero checks to Identity; never delete a check without a replacement.

**Interfaces:**
- Consumes: `canDock(wide: boolean, scrollY: number)`, unchanged.

- [ ] **Step 1: Failing checks.**
  - 6 windows, with Identity first.
  - One `h1`, and it's the Identity name.
  - On a first visit at 1280, the gate shard docks into the Identity portrait.
  - Under 64rem it releases in place.
  - The scenes count is 6.
- [ ] **Step 2: Implement, then verify.** Run the full suite, Pixel and the fingerprint.
- [ ] **Step 3: Commit.** Commit message: `feat(cyberpunk): remove the hero, gate docks on identity`.

### Task 17: Loadout details panel redesign (V19)

- [ ] **Step 1: Research.** Run a web search (standard mode) for cyberware, implant and loadout UI patterns. Take ideas only, no assets. Summarize 3 directions in a few lines each.
- [ ] **Step 2: Mockups.** Make 2–3 right-panel mockups in the visual companion, with the left core shown as built and real content. Clive picks one.
- [ ] **Step 3: Write the pick into spec V19, then build it.**
  - It's content-driven: a 6th category or a new skill needs only a content entry.
  - It keeps the internal scroll and fade from `477a18b`.
- [ ] **Step 4: Verify** with QA group `loadout`, the full suite and Pixel, then commit with `feat(cyberpunk): loadout details panel v2`.

### Task 18: Personnel shard from the mockup (V20)

**Files:**
- Create: `src/components/PersonnelShard/*`.
- Delete: `DataTape` and `tapeEntries` once nothing imports them.
- Modify: `CyberpunkPage.tsx`. The QA group `tape` becomes `personnel`.

- [ ] **Step 1: Failing checks.**
  - The year marks span the earliest to latest dates in `src/content`.
  - There's one tick per credential date.
  - There's one card per record. Adding a record to the content adds a card (use the `growth` fixture).
  - The cards stagger in once.
  - It fits one window at 1280×800.
- [ ] **Step 2: Implement** to match the mockup's layout. Sizes keep text at 16 px or more and targets at 44 px or more.
- [ ] **Step 3: Verify, then commit** with `feat(cyberpunk): personnel shard timeline`.

### Task 19: Credentials swipe and side-card navigation (V21)

**Files:**
- Modify: `BadgeWallet.tsx`, `BadgeWallet.module.css`.
- QA group: `wallet`.

- [ ] **Step 1: Failing checks.**
  - There's no Prev/Flip/Next bar.
  - Clicking the right card moves forward, and clicking the left card moves back.
  - Clicking the center card flips it.
  - A pointer drag of 60 px or more moves one step in that direction; a vertical drag still scrolls the page (`touch-action: pan-y`).
  - The arrow keys move, and Enter or Space flips.
  - The side cards are buttons named "Previous: <title>" and "Next: <title>", 44 px or more.
- [ ] **Step 2: Implement, then verify** with the full suite and Pixel.
- [ ] **Step 3: Commit** with `feat(cyberpunk): wallet swipe and side-card navigation`.

### Task 20: Secure Comms from the mockup, with clickable rows (V22)

**Files:**
- Modify: `CommsConsole.tsx` and its CSS.
- QA group: `comms`.

- [ ] **Step 1: Failing checks.**
  - The boot lines play once.
  - There's one row per channel in `src/content`.
  - Each row is an `a` or a `button` with an icon, the address and an "open ›" cue, and is 44 px or more.
  - Hovering shows the corner brackets (`data-cp-acquire`), and focus is visible.
  - Copy feedback still works.
  - Reduced motion shows everything at once.
- [ ] **Step 2: Implement, then verify.**
- [ ] **Step 3: Commit** with `feat(cyberpunk): comms terminal from the mockup`.

### Task 21: Sound effects (V23)

- [ ] **Step 1: Inventory.** List every clickable element in Cyberpunk and its role group. Write the table into spec V23, and Clive approves it.
- [ ] **Step 2: Failing checks.**
  - Unit: `soundFor` maps each Cyberpunk role to a distinct sound name.
  - QA: with sound off, nothing plays.
  - With sound on, clicking one element per group triggers that group's sound (spy on `playSound`).
- [ ] **Step 3: Implement** Cyberpunk sound names in `src/lib/sound.ts` and `soundFor.ts`. Pixel's mapping is unchanged, so the snapshot and fingerprint show 0 differences.
- [ ] **Step 4: Verify, then commit** with `feat(cyberpunk): interface sounds`.

### Task 22: Gig Archive polish (V24, added 2026-12-06; runs after Task 20 and before Task 21)

**Files:**
- Modify: `src/components/HoloArchive/{ShardRack,HoloViewer,PageEmitter}.tsx` and their CSS.
- QA groups: `archive`, `viewer`, `cover`.

- [ ] **Step 1: Confirm and mock up.** Confirm with Clive which animation "link" means. Make 2–3 mockups of the larger hover preview and the button-free hologram with real content. Clive picks one; write the pick into spec V24.
- [ ] **Step 2: Failing checks.**
  - Hover or focus on a shard shows the larger preview, with no layout shift.
  - The link animation plays once per open (transform, opacity or stroke only); reduced motion shows the end state.
  - The viewer has no button bar. Next and previous project, next and previous panel, and close all work by pointer, touch, keyboard (arrows, Esc) and screen reader, and focus returns to the shard on close.
- [ ] **Step 3: Implement** the picked design.
- [ ] **Step 4: Verify** with the lighter per-task checks (the task's QA groups and the Pixel snapshot), then commit with `feat(cyberpunk): gig archive polish`.

