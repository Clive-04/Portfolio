# Cyberpunk "Shard Reader" page: design

**Status:** direction chosen by Clive, 2026-11-29 ("A: Shard Reader"); this document is awaiting his approval.
**Branch:** `feature/cyberpunk-interactions` (local).
**Inputs:**
- UI Designer subagent: three directions, recommended A (suggestions only)
- UX Architect subagent: component architecture, layout, migration, pitfalls (suggestions only)
- Full-page captures comparing Cyberpunk and Pixel (2026-11-29)
- The gate spec (`2026-11-28-cyberpunk-gate-design.md`) and the Phase 4 spec (`2026-11-29-cyberpunk-interactions-design.md`, re-scoped to 4a)

## 1. Intent and why

Clive: *"make sure that the design of the web is unique and not similar to the pixel's page, like a fresh cinematic or immersive design that can only be seen on cyberpunk instead of direct copy of pixel page."*

Evidence that it is a copy today:
- At 1280 px, every section sits at almost the same position and height in both designs (Projects 1706 vs 1718 px; Skills 3235 vs 3266 px).
- Both use the same shared `Section` component, order, and grids, only recolored.

The Shard Reader gives Cyberpunk its own structure and continues the gate's story. The card forms, the shard seats in its port, the camera moves in, and then **the card stays docked with the shard seated while the page reads it out**, section by section.

## 2. Decisions

| # | Decision | Source |
|---|---|---|
| SR1 | Cyberpunk takes the **Shard Reader** page structure. Pixel's page is untouched. | Clive, 2026-11-29 |
| SR2 | **Reader rail** (desktop): the docked identity card (name, role, status, Manila and local time, key stats), section nodes (replacing the header nav and the right-edge dot line), the sync readout, and always-visible **Résumé** and **Email** actions. The design/theme controls also live in the rail. | UI Designer, chosen with A |
| SR3 | **Phone and narrow screens:** the rail becomes a sticky slim strip at the top (small card, name, a "Nodes" menu button); content is one column. | UI Designer, chosen with A |
| SR4 | **Gig archive:** full-width project rows beside one sticky **projection viewport** that shows the screenshot of the gig being read. The swap is a scan line and a ~200 ms chromatic resolve: the signature moment after the gate. Each row still opens the existing case-study dialog. | UI Designer, chosen with A |
| SR5 | **Loadout:** six named implant slots, one per skill group, each listing the projects that use it, with no percentages. | Roadmap, UI Designer |
| SR6 | **Identity** (`#about`): a short prose column; About's stats and location move onto the rail card only (never shown twice). **Personnel log** (`#resume`): education and organizations. A **verification log** for certifications (issuer, date, Verify link) and a **comms console** for contact. All facts unchanged. | UI Designer, chosen with A; split refined by Claude Code after the builder check |
| SR7 | **Motion:** one scan per section on arrival, the viewport swap, and the rail sync. Nothing perpetual, no scroll-jacking, no WebGL. | Roadmap motion language |
| SR9 | **Narrow screens: dissolve in place.** Below 64rem the gate dissolves where it is (the existing release path) instead of docking into the strip's small card. Desktop docks onto the rail card. | Clive, 2026-11-29 |
| SR10 | **The sixth loadout slot is "Visual cortex"** (UI/UX & responsive). The full slot set: Optical interface (Frontend), Neural architecture (Backend), Memory core (Databases), Diagnostics suite (Testing & quality), Visual cortex (UI/UX & responsive), Utility implants (Tools & AI). Plain labels stay visible beside the themed names (D1). | Clive, 2026-11-29 |
| SR11 | **The rail card is a hologram only, and smaller.** It supersedes SR2's "static decorative port with the shard seated": no side port and no seated shard in the rail. The portrait photo is 104px tall in the full rail and 88px in the compact rail (56–64rem), centered on the same axis as the name, role, status, and time. The corner brackets shrink (12px arms, 14px lit) and the card gap steps down to `space-3`. The gate keeps its own port and shard. | Clive, 2026-11-30 (UI Designer's proposal approved) |
| SR8 | **Order:** Phase 4a buttons and focus first; then the Shard Reader in steps (frame and rail, gig archive, comms, loadout, logs, phone pass); then the card, nav, and tab interactions on the new pieces. | Claude Code's proposal; Clive chose A on that basis |

## 3. Goals, non-goals, anti-goals

**Goals**
- Cyberpunk can't be mistaken for Pixel: different structure, not just paint.
- One continuous story from gate to page.
- Recruiters can always reach Projects, Résumé, and Email in one click.

**Non-goals**
- Sound and the Cyberpunk companion (Phase 7).
- Replay (Phase 8).
- WebGL.
- New portfolio facts.

**Anti-goals**
- Pixel's look, DOM, or behavior changes.
- Content that only exists in the viewport or on hover.
- Scroll-jacking, or pinned screens that slow recruiters down.
- Unreadable text over effects.
- A rail that covers content or breaks at 200–400% zoom.

## 4. Approaches considered

- **A. Shard Reader:** chosen.
- **B. Descent** (each section a deeper pinned layer): rejected; it takes over the scroll and slows recruiters past Projects.
- **C. Fixer's Board** (letterboxed film frame): rejected; a visual reframe that could still read as the same page.

## 5. Design (architecture from the UX Architect, adopted as Claude Code's calls)

### 5.1 Page branching

- `App` renders `isCyberpunk ? <CyberpunkPage/> : <PixelPage/>`, then `<Companion/>` and `<Gate/>` once, outside both pages, at today's tree level, so Pixel's sibling indexes stay intact.
- `PixelPage` is today's JSX moved unchanged. The Pixel snapshot keys elements by tag and sibling index, so moving JSX between components is safe. **Adding any element to Pixel's tree is not.**
- Shared data (`published`, certification splits, `stats`, `email`, marquee items) moves from `App.tsx` into `src/content/derived.ts` and is imported by both pages.
- **Reused:**
  - `Section` (its Cyberpunk heading branch)
  - `ButtonLink`, `DisplayControls`, `SiteFooter`
  - `KineticName` (the page's single `h1`, in the reader hero)
  - `syncNodes.ts`
- **Extracted without changing Pixel:**
  - `useSectionSync()` (from `SiteHeader`'s scroll logic) for both the header and the rail
  - `CaseStudyDialog` (out of `ProjectCard`)
- **New, Cyberpunk-only:**
  - `ReaderRail` (the banner)
  - `ReaderHero`
  - `GigArchive` (`GigRow`, `ProjectionViewport`)
  - `Loadout`
  - `PersonnelLog`
  - `VerificationLog`
  - `CommsConsole`
- All six section ids stay (`#about`, `#projects`, `#skills`, `#resume`, `#certifications`, `#contact`), so deep links and sections data stay valid.

### 5.2 The gate lands on the rail

- The gate's handoff now lands on the **rail card**, not the hero.
  - `IdentityCard` gains `variant="rail"`: no pointer tilt, and a static, decorative port with the shard seated.
  - Name, role, and status stay the only children of its name block, because the dive animates every child.
  - The dock target gets its own attribute; today's selectors look for `main [data-identity-…]`, and the rail sits outside `main`.
  - At 64rem and wider the rail is sticky, so the gate can always dock. Below 64rem the gate uses the existing in-place release (SR9).
- The hero no longer contains an IdentityCard.

### 5.3 Layout

- **Grid:** `grid-template-columns: var(--rail-w) minmax(0, 1fr)`.
  - The rail is `position: sticky; top: 0; height: 100dvh; overflow-y: auto; overscroll-behavior: contain`. Sticky, not fixed, so it never overlaps content.
  - No `overflow: hidden` on the rail's or viewport's ancestors (it kills sticky); use `overflow-x: clip`.
- **Breakpoints:**
  - ≥ 64rem: an 18rem rail with a projection viewport.
  - 56–64rem: a compact 13rem rail, no viewport (rows only).
  - < 56rem: the sticky top strip with a "Nodes" menu (`aria-expanded`, Esc closes, focus returns).
- **Zoom and short screens:**
  - At `(max-height: 34rem)` the rail drops its portrait.
  - At `(max-height: 30rem)` the strip is not sticky (WCAG 1.4.10).
  - 200% and 400% zoom use the strip.
- **Landmarks and order:** skip link → `header` (rail: card, Résumé and Email, `nav "Sections"`, sync, controls) → `main` → `footer`. One banner, one nav, one `h1`.
- **Scroll margin:** about 1rem with the rail, and the strip height plus 1rem on narrow screens. This replaces the current header-height rule.
- **Reduced motion:** smooth scrolling is off.

### 5.4 Scroll sync

- Rail nodes use the existing node states (`aria-current="location"`) and are plain hash links.
- Progress is written to a CSS variable without re-rendering React.
- A second observer on the gig rows, with the same reading band, drives the viewport.
- Section scans key off the existing reveal attribute. Under reduced motion there's no scan, and swaps are instant.

### 5.5 Projection viewport

- Decorative only: `aria-hidden="true"`, `alt=""`. Every row and the dialog carry the real image and alt text.
- One fixed-size `<img>`. The next image is decoded before the swap, so there's no flash.
- Under 64rem it isn't rendered, so no image downloads.
- Forced colors: no scan or chromatic layers, a `CanvasText` border.
- The case-study morph uses the viewport image as its source only when it shows the gig being opened; otherwise it uses the row.

### 5.6 Interactions (from Phase 4)

- Phase 4a's buttons, controls, links, focus, and magnet apply as specified.
- The deferred card, nav, and tab families (and portrait refraction, I8) land on gig rows and log rows, rail nodes, loadout slots, and the rail card's portrait.

## 6. Verification

Every step ends with:
- `npm test`
- the Pixel snapshot comparison = 0 differences (plus the Phase 4a hover/focus fingerprint)
- `qa:cyberpunk` updated for the new structure

New checks:
- one banner, one nav "Sections", one `h1`
- the rail stays at `top: 0` after scrolling
- no horizontal overflow at 320 px and at 400% zoom
- after a dive, the rail card's name block has its three lines and no leftover inline styles, and focus lands on `#main`
- every gig row opens its dialog
- the viewport is `aria-hidden`, changes after scrolling, and downloads nothing under 64rem
- the Nodes menu opens and closes with the keyboard, and Esc returns focus
- each hero action's accessible name contains its visible text
- forced-colors outlines are solid
- text contrast is at least 4.5:1

Also: `qa:csp`, the companion suite, frame captures at 1280, 900, and 390, a keyboard-only pass, and Clive watching it live.

Shell checks that assume the header nav or the dot line in Cyberpunk get rewritten at the frame step, not deleted silently.

## 7. Builder check (Frontend Developer subagent, 2026-11-29)

Clive answered two questions: SR9 (dissolve in place on narrow screens) and SR10 ("Visual cortex"). The roadmap's "Network uplink (Deployment)" isn't used, because there's no deployment group; Vercel, Render, and Docker stay under Tools & AI.

Claude Code settled four questions as calls:
1. **About:** `#about` is its own short Identity section after the hero. Its stats and location appear on the rail card only. The personnel log is the Résumé (SR6 as amended).
2. **Order:** the same as today: hero, Identity (`#about`), Gig archive (`#projects`), Loadout (`#skills`), Personnel log (`#resume`), Verification log (`#certifications`), Secure comms (`#contact`). The rail makes every section one click away.
3. **The case-study dialog** keeps its current look in this work. A Cyberpunk "dossier" restyle is a later, separate step (with its own Pixel checks).
4. **Hero buttons:** the themed buttons and the decode are built in the new `ReaderHero`, not on today's hero, so nothing is built twice. The reader hero holds the `h1` name, the headline, the profile tag, and the two buttons. The tech marquee isn't used in Cyberpunk; the same technologies appear in the Loadout. Once the rail card lands, `IdentityCard`'s hero variant is removed.

## 8. Left to the builder

- Exact rail width tokens, the strip height, and the scan and chromatic keyframes.
- Which stats appear on the rail card (from existing `stats` only).
- How the hero's themed buttons show their plain words (visible text, per WCAG 2.5.3).
- The order of components within each step.
