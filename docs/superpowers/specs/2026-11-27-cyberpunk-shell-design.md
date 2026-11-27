# Cyberpunk shell (roadmap Phase 2): design

- **Date:** 2026-11-27
- **Status:** draft for Clive's approval
- **Plan:** AEGIS `02-Projects/Portfolio/Portfolio Cyberpunk Redesign Roadmap.md`
- **Builds on:** Phase 0/1 (commits `5c9ea30`…`4e4948a`), `docs/design/design-mode-ownership.md`

## 1. Intent

The portfolio has two designs. **Pixel** is the default, so recruiters land there. **Cyberpunk** (stored as `classic`) is the expressive alternative, reached only through "Switch to Cyberpunk". Clive wants Cyberpunk to feel genuinely Cyberpunk, original and not a copycat, and specifically **not a page of cards**. In the end it should feel 3D: an entry gate with his holographic profile, a "dive into the net", and sections that move in depth as you scroll.

Phase 2 builds the **static shell** that all of that later sits on: navigation, section framing, type, color roles, surfaces and control states. Per the roadmap, the site must read clearly as Cyberpunk **with every animation off**.

## 2. Decisions made with Clive (2026-11-27)

| # | Decision | Source |
|---|---|---|
| D1 | **Vocabulary: "C with plain anchors."** Themed names lead everywhere (nav, section headings); the plain word is always visible beside or under them, smaller. | Clive, after recommendation |
| D2 | **No fixed sidebar or top navbar.** Navigation is a **thin line with dots** on the **right edge**. Hovering a dot shows a hologram label. | Clive (dots, hover label); right edge Clive |
| D3 | **Entry gate (Phase 3, not this phase).** A full-screen gate with his holographic profile and a "Dive into the net" button, then a shard-inserting-into-socket animation, then the portfolio. Shown on **every new visit** (once per browser session), never twice per visit. | Clive |
| D4 | **Display font: Chakra Petch**, installed as `@fontsource/chakra-petch@5.3.0` (OFL-1.1). Same pattern and version as the two existing font packages. | Clive approved font and dependency |
| D5 | **Color roles, option B.** Red = structure (telemetry, keylines, grid, dot line, hazard stripes). Yellow = actions and "you are here". Cyan = rare: hologram moments and "selected". | Clive |
| D6 | **"Not just cards."** Each section becomes its own in-world interface, built around a focal object instead of card grids. Direction accepted; the section rebuilds themselves are Phases 5–6 (see §9). | Clive |
| D7 | **Build approach C.** One shared component tree with Cyberpunk-only additions now. Later, per-section Cyberpunk layout components only where the structure truly differs, fed from the same content files. | Clive |
| D8 | Research findings (Cyberpunk 2077 UI and motion) apply to the plan (§3). | Clive |
| D9 | **Headings: Cyberpunk term first, plain anchor short.** In Cyberpunk every section heading leads with the Cyberpunk term, and the plain word under it is the **short nav label** ("Projects", "Contact"), not the longer Pixel titles ("Selected projects", "Let's work together"). Pixel keeps its titles. | Clive: "wordings short, major headings from Cyberpunk terminologies" |
| D10 | **Hero in Phase 2: minimal recolor.** Same layout, new colors and fonts, Classic literals removed. The real hero moment is the Phase 3 gate. | Clive |
| D11 | **Active-section bug: fix in Cyberpunk only.** The dot line tracks "at the top" itself; Pixel behavior stays exactly as today. A Pixel fix can be its own later task. | Clive |
| D12 | **Status chips: themed + plain**, e.g. "CONTRACT CLOSED · Completed", "GIG ACTIVE · In progress". | Clive |
| D13 | **Per-section arrival animations (later phases)**, non-violent: implants for Skills, no weapons anywhere (§9). | Clive |

Earlier approved decisions still hold (`design-mode-ownership.md`): cyan focus ring; one red for warning and error, told apart by icon, label, and surface; `classic` stays the stored value; Pixel unchanged; sound off by default; reduced motion respected; no copyrighted game assets.

## 3. Principles taken from the research (D8)

Sources: the CD Projekt Red UI artist's and motion designer's portfolios, a SIGGRAPH talk abstract, UX critiques, and player reactions. We take **principles, not assets**: no game logo, no exact panel shapes, no hexagon perk trees, no fonts or sounds from the game.

1. **Red is the system color, on purpose.** The game used red to express a hostile system. Its own weak spot was red text on red tints. *Rule:* red frames things; body text stays cold white (`#e8f1f2`) or steel (`#8d9aa3`). Never put red text on a red-tinted surface.
2. **Cyan is rare and means "active/selected".** *Rule:* cyan only for hologram labels, the focus ring, and "selected" states.
3. **Yellow means "do this / you are here".** *Rule:* yellow only for primary actions and the current-location marker.
4. **Screens are built around a focal object, not grids.** This guides the Phase 5–6 rebuilds (§9). In Phase 2: no new card grids. Existing card-like pieces are restyled toward rows, readouts, and framed objects where CSS alone can do it.
5. **Small, consistent framing.** Thin keylines, small clipped corners, tiny uppercase codes, a top status strip.
6. **Slight HUD perspective is the cheap, honest 3D.** In Phase 2 only static depth: layered surfaces, hard shadows, and at most a very slight perspective on the status strip. Real 3D motion comes in later phases.
7. **Motion: light, subtle, and only in response to the visitor.** No always-on ghosting, flicker, or blinking. Glitch effects only on a few major actions, under about 0.25 s, never repeating on their own. Navigation never moves under the cursor. **Phase 2 adds only short hover and focus transitions** (≤ `--cp-duration-fast`, 140 ms); everything else is later.

## 4. Scope

### In scope (Phase 2)
1. **Status strip** (top of page, in flow, scrolls away).
2. **Dot line navigation** (desktop) with hologram labels and a sync indicator.
3. **Phone shell** (static, complete): status strip with a Menu button opening the node list.
4. **Section framing:** node kicker, themed heading with plain anchor.
5. **Surface primitives:** carbon panel, technical keyline, clipped corner, telemetry label, status chip, hazard stripe, ledger row.
6. **Typography hierarchy** with Chakra Petch.
7. **Static backdrop:** red grid plus faint scanlines.
8. **Control states:** default, hover, keyboard focus, pressed, disabled, visited.
9. **Color repoint** of the transitional Classic tokens to `--cp-*` roles (D5).
10. **Move every remaining Classic literal** (~32, inventory in `design-mode-ownership.md`) under `html[data-design="classic"]` or onto `--cp-*` tokens, component by component.

11. **Hero, minimal recolor (D10):** the existing hero layout in Cyberpunk colors and fonts. Its Classic literals (hero dot grid, translucent hero panels, dashed placeholder in `App.module.css`) move under the Cyberpunk scope or onto `--cp-*` tokens. No new hero structure.

### Out of scope (later phases; do not start)
- The gate, the holographic profile, the boot/dive animation, and shard insertion (Phase 3).
- Section-assembly scroll animations and 3D depth motion (Phase 4).
- Rebuilding sections into ledger, loadout, comms, or journal structures (Phases 5–6).
- Project data shards and the dossier dialog redesign (Phase 5).
- Cyberpunk sound and companion (Phase 7).
- WebGL of any kind.

### Non-goals
- No change to Pixel's look or behavior (0 snapshot differences, §8).
- No change to portfolio facts or evidence. Only Cyberpunk-only labels are added (D1).

### Anti-goals (a failure even if it "works")
- A recruiter in Cyberpunk mode can't tell where Projects or Contact are.
- Anything only discoverable by hover, or unusable by keyboard or touch.
- Red text on red, or any text pair below WCAG AA.
- Constant motion, flicker, or blinking.
- Looking like a generic "neon cyberpunk template" or a copy of the game's menus.

## 5. Design

All Cyberpunk-only **markup** renders only when `design === 'classic'`, read through `usePreferences()`, so Pixel's DOM is unchanged. All Cyberpunk **styling** sits under `:global(html[data-design="classic"])` or in `cyberpunk-tokens.css`.

### 5.1 Content: themed labels

`src/content/sections.ts` gets a `cyber` field per section (Cyberpunk-only vocabulary from the roadmap):

| id | label (plain) | cyber |
|---|---|---|
| about | About | Identity shard |
| projects | Projects | Gig archive |
| skills | Skills | Cyberware loadout |
| resume | Résumé | Personnel shard |
| certifications | Certifications | Verified credentials |
| contact | Contact | Secure comms |

Node numbers come from the existing section `index` ("01"…"06").

Per D9, in Cyberpunk the heading's plain anchor is this table's **label** (short), so `Section` reads the label from `sections.ts` when `design === 'classic'`. In Pixel it keeps using its `title` prop, so Pixel's DOM and accessible names are unchanged. Projects and Contact therefore read "GIG ARCHIVE / Projects" and "SECURE COMMS / Contact" in Cyberpunk only.

Status words (D12), Cyberpunk only: `completed` → "Contract closed", `in-progress` → "Gig active", `planned` → "Queued by fixer" (roadmap vocabulary). Shown as `THEMED · Plain`, e.g. "CONTRACT CLOSED · Completed". *Builder:* take the plain word from the existing badge text and the status values from the project content model; don't invent statuses.

### 5.2 Status strip (replaces the Cyberpunk top bar)

```
[CB] Clive Owen S. Benito          CLV-04 // NETRUNNER PROFILE        [Switch to Pixel]
```

- The existing `<header>` and brand link, restyled. It is **in normal flow**: not sticky, not fixed, so it scrolls away.
- **Left:** the yellow "CB" mark with a clipped corner, then the name in Chakra Petch.
- **Centre/right:** telemetry tag `CLV-04 // NETRUNNER PROFILE` in monospace, red, `aria-hidden` (decorative).
- **Right:** "Switch to Pixel", the existing `DisplayControls` button.
- Thin red keyline under the strip.
- The skip link stays the first focusable element.
- **Classic's old sticky header, reading-progress line, and CTA styling no longer apply in Cyberpunk.** The progress logic is reused by the dot line (5.3).

### 5.3 Dot line navigation (desktop, ≥ 56rem, fine pointer)

```
  ── right edge ──
        ◇  ← passed node (red, filled)
        │
        ◆  ← current node (yellow, glow)   ▸ GIG ARCHIVE      (cyan hologram label,
        │                                     Projects         shown on hover/focus)
        ◇
        │  ← line: dim keyline; fill (red) grows with scroll progress
        ◇
       SYNC 36%   (telemetry readout under the line, monospace, red)
```

- **Placement:** `position: fixed`, right edge, vertically centered, about 60% of viewport height. It's the only fixed element. It must not cover content: the main column keeps a right gutter of at least the line's width plus its focus ring at ≥ 56rem.
- **Markup:** a `<nav aria-label="Sections">` with an ordered list of the 6 native `<a href="#id">` links. The existing nav in the header (Classic links) stays for the phone menu. In Cyberpunk desktop the header nav is visually replaced by the dot line, so only one nav is exposed to assistive tech per breakpoint. *Builder:* make sure two "Main" navs are never both exposed; hidden copies must be `display:none`, not just visually hidden.
- **Accessible name of each link:** "Gig archive (Projects)", using visible text, so Label-in-Name holds whenever the label is shown.
- **Hologram label:** a sibling element of the dot (not a child of the rotated diamond, so it doesn't inherit the rotation). Shown on `:hover` **and** `:focus-visible` of the link. Cyan keyline, faint cyan fill, themed name in Chakra Petch with the plain word under it. Appears with a ≤ 140 ms opacity/translate; instant under reduced motion.
- **Current node:** the existing IntersectionObserver result sets `aria-current="location"`. The dot turns yellow with a glow, and its label stays visible while current (shows "you are here" without hover).
- **Passed nodes:** red. **Upcoming nodes:** steel outline.
- **Sync indicator:** the line's red fill height equals page scroll progress, reusing the existing rAF progress code (writes a CSS variable, no re-render). The text readout `SYNC nn%` is `aria-hidden`: decorative telemetry, since the current node already conveys position.
- **Touch or coarse pointer, or < 56rem:** the dot line is not shown; the phone shell (5.4) is used.
- **Keyboard:** Tab order is natural (skip link → strip → dot links → content). Every dot has a visible focus ring on an unclipped wrapper.

### 5.4 Phone shell (< 56rem)

- The status strip shows the CB mark, the name (truncates on narrow widths), and the existing **Menu** button. The telemetry tag is hidden.
- The menu opens the existing panel, restyled as a node list. Each row: `NODE 02` (red telemetry) / **GIG ARCHIVE** (Chakra Petch) / Projects (steel). Current row marked yellow. "Switch to Pixel" sits at the bottom.
- Same open/close behavior as today: `aria-expanded`, Escape closes and returns focus, choosing a link closes it.
- No dot line, no hover labels on phones.

### 5.5 Section framing

```
NODE 02 ── GIG ARCHIVE                  ← kicker: monospace, red, aria-hidden
GIG ARCHIVE                             ← h2 part 1: Chakra Petch 700, cold white
Projects                                ← h2 part 2: plain anchor, steel, smaller
What I built, who I built it with…      ← existing intro, Plus Jakarta Sans
```

- In Cyberpunk, `<h2>` contains **both** parts, using the short label (D9): `<span>Gig archive</span> <span>Projects</span>`, styled as two lines (uppercase via CSS). Screen readers hear "Gig archive Projects", and search engines see the plain word. In Pixel the h2 stays exactly as today (conditional rendering).
- The Classic big outlined index number and teal rule are replaced in Cyberpunk by the kicker plus a short red keyline.
- Section bands: no alternating tinted bands. Sections are separated by a thin red keyline with a small node marker at the left.
- `data-companion-anchor` attributes stay as they are (Pixel companion relies on them).

### 5.6 Surface primitives (CSS, Cyberpunk-scoped)

| Primitive | Look | Used in Phase 2 for |
|---|---|---|
| Carbon panel | `--cp-surface-panel`, 1px `--cp-border-subtle`, clipped top-right corner (`--cp-clip-corner`), short red keyline at top-left | Existing cards and panels that remain (About tiles, project cards, cert cards), restyled not restructured |
| Technical keyline | 1–2px red line, optional node marker | Section separators, strip underline |
| Telemetry label | monospace, 10–11px, `--cp-tracking-telemetry`, uppercase, red (or steel when secondary) | Kickers, codes, "GIG-01" |
| Status chip | outlined, monospace, uppercase; done = steel, active = yellow, pending = steel dashed | Project status badges, "CONTRACT CLOSED · Completed" (D12) |
| Hazard stripe | repeating diagonal `#5a0f1c` (dark blood red, decorative only) | Footer edge, Contact edge |
| Ledger row | grid row, red hairline between rows | Restyle of list-like content where CSS allows (e.g. cert list) |

**Clipped corners and focus:** `clip-path` also clips outlines, so the focus ring for clipped elements goes on an unclipped wrapper or an `::after` outside the clip.

### 5.7 Typography

| Role | Font | Size / weight | Case |
|---|---|---|---|
| Display (name, h1) | Chakra Petch | existing `--text-4xl` scale, 700 | as written |
| Section heading part 1 | Chakra Petch | `--text-3xl`, 700 | uppercase |
| Plain anchor (h2 part 2, nav sublabel) | Plus Jakarta Sans | `--text-lg`, 500, steel | as written |
| Body | Plus Jakarta Sans | unchanged | as written |
| Telemetry / data | system monospace | 10–12px, tracking 0.14em | uppercase |
| Buttons | Chakra Petch | `--text-sm`, 700, tracking 0.06em | uppercase |

- Chakra Petch weights **500 and 700**, **latin + latin-ext** only. Declared in a new `src/styles/cyberpunk-font.css`, like `pixel-font.css`.
- `font-display: swap`; files self-hosted (CSP `font-src 'self'`).
- Credit added to `docs/credits.md` (OFL-1.1).
- `--cp-font-display` points to "Chakra Petch".

### 5.8 Backdrop

- Page background `--cp-surface-page` (void).
- Fixed, non-interactive red grid at 4–5% opacity (`--cp-grid`, retinted red), plus scanlines at 3% (`--cp-scanlines`).
- Both static; both removed under `prefers-contrast: more` and `forced-colors: active` (already tokenized).
- Never behind text at a level that changes measured contrast. *Builder:* recheck contrast with the backdrop present.

### 5.9 Color repoint (D5)

The transitional `--color-*` tokens (layer 2 of `cyberpunk-tokens.css`) are repointed to `--cp-*` roles:
- **Surfaces:** void, carbon, raised.
- **Text:** cold white and steel.
- **Accent/action:** yellow, with `--color-on-accent` set to void.
- **Borders:** `--cp-border-*`; the control outline becomes `#6b7883`.
- **Focus:** cyan (already).
- **Status:** done = steel, progress = yellow, pending = steel.
- **Ink panel (contact/footer):** carbon with a red keyline.
- **Gradients:** removed (flat). **Grain texture:** none.

Red is added to `cyberpunk-tokens.css` as structural roles: `--cp-structure` (= signal red), `--cp-structure-dim` (≈ 25% red, for hairlines), and `--cp-hazard` (`#5a0f1c`, decorative only). Each new text pair gets a contrast assertion in `designIsolation.test.ts`.

### 5.10 Control states

| State | Primary button (yellow) | Secondary / ghost | Text link |
|---|---|---|---|
| Default | yellow fill, void text, clipped corner | 1px `#6b7883` outline, white text | cold white text, red underline (cyan stays rare) |
| Hover | brighter yellow `#fff45c` + small yellow glow | red outline | underline becomes yellow |
| Keyboard focus | cyan 3px ring on an unclipped wrapper, 3px offset | same | same |
| Pressed | `#c9bf00`, 1px down | red fill at 15% | — |
| Disabled | raised carbon, steel text, dashed outline, `aria-disabled` or `disabled` | same | — |
| Visited | — | — | steel with a dim red underline (my call; replaces the mockup's off-palette purple) |

Focus must give at least the same information as hover: dot labels appear on focus; card hover lifts also appear on `:focus-within`.

## 6. Accessibility and performance requirements

- Semantic HTML and native links, buttons, and dialogs preserved. The skip link stays first. Headings stay in order.
- Every text pair ≥ 4.5:1 (large text ≥ 3:1); control outlines and focus ≥ 3:1 against adjacent colors, including over the backdrop.
- Nothing requires hover. Touch devices get the phone shell.
- Reduced motion: all Phase 2 transitions instant.
- Forced colors: decorative layers off; focus and links use system colors.
- Zoom 200% and 400% reflow without horizontal scroll (existing checks).
- **Performance budget:** the only new download is the Chakra Petch subset (expect ≲ 60 kB across 4 files, Cyberpunk only). The font CSS is imported globally, but files load only when a Cyberpunk element uses the family; Pixel doesn't use it. *Builder:* verify Pixel visits don't download Chakra Petch.
- CSP unchanged: no inline `<style>` and no external origins.

## 7. Known existing issue in scope

**Active section isn't cleared at the hero.** The `SiteHeader` IntersectionObserver only ever sets an id, so after Back to top the last section stays "current". With the dot line that would show "you are here: Secure comms" on the hero.

**Decision D11:** fix it for the Cyberpunk dot line only. The dot line (and the Cyberpunk phone node list) treats "the hero is in view / scroll is above the first section" as *no current node*. The shared `activeId` and Pixel behavior are not changed.

*Builder:* the Pixel snapshots are taken at the top of the page, so they can't detect a behavior change here. Add a check that Pixel's `aria-current` behavior is unchanged after scrolling down and using Back to top: it should still behave as before.

## 8. Pixel protection and verification (per component)

After each component (strip, dot line, phone shell, section framing, primitives, each component file's literal cleanup), run:
1. `npm run lint`, `npm test`, `npm run build`.
2. With dev running: `npm run qa:snapshot -- capture qa-baselines/<date>-pixel-<component>` and `compare` against `qa-baselines/2026-11-27-pixel-before-phase1`. Must be **0 differences**; stop and fix before the next component.
3. At the end: `npm run qa:companion` (81 checks), the CSP production check (scratch script from the gate run; consider promoting it to `scripts/qa/`), a manual pass of the Pixel checklist, and a manual Cyberpunk pass at 1280 / 390 / 320 px, keyboard-only, reduced motion, forced colors.
4. New automated guards:
   - every section has a `cyber` label
   - Cyberpunk-only components render nothing in Pixel (unit-level where possible)
   - contrast for the new red roles
   - `cyberpunk-font.css` only declares Chakra Petch

## 9. Direction for later phases (recorded, not built now)

- **Phase 3, gate:** full-screen layer (same URL), holographic profile card (CSS 3D layers: portrait, scanlines, wireframe, glow), "Dive into the net". Then shard into socket, the profile dissolving into points and data streams (point-cloud and datamosh-like, after the research), reforming as the portfolio. Once per browser session, skippable, a fade under reduced motion, never for Pixel, skipped for direct `#section` links. The hero information (name, role, availability) must still exist in the page for no-JS and screen readers.
- **Phase 4, motion:** each section assembles once on arrival (scan pass or panels sliding together in depth), then holds still. Depth during transitions only.
- **Section arrival animations (approved by Clive 2026-11-27, D13; built in Phases 4–6):**

  | Section | Animation |
  |---|---|
  | Identity shard (About) | A scanner line sweeps the personnel readout; fields populate one by one; a small "ID VERIFIED" tick. |
  | Gig archive (Projects) | Contracts slide in like a fixer's board. On hover/focus, a gig code (`GIG-01`) briefly decrypts into the name (short, action-triggered, never looping). |
  | Cyberware loadout (Skills) | **Implants:** each skill category slides into its implant slot with a small click-in, a power-up line runs along the circuit, and it reads "INSTALLED". (Clive chose implants over the cyberdeck variant.) |
  | Personnel shard (Résumé) | A data shard ejects from a slot; education and organization entries print like a terminal log, one line each. |
  | Verified credentials (Certifications) | Each row gets an authentication pass; a "◆ VERIFIED" stamp lands. |
  | Secure comms (Contact) | A signal handshake: frequency bars lock, channels open one by one, Email pulses once. |

  Rules for all of them:
  - Each plays **once** on arrival, then holds still.
  - About 0.4–0.8 s per section; glitch parts under 0.25 s.
  - Content readable throughout; under reduced motion, no animation.
  - **No weapons, gore, or violence**, by Clive's request to keep the site inoffensive for a professional audience. Nothing copied from the game (no logos, gun or item models, sounds, or menu layouts).
- **Phases 5–6, section interfaces (D6):**
  - About → personnel readout.
  - Skills → implant slots ("installed in" real projects, no percentages).
  - Certifications → verification ledger.
  - Contact → comms channels.
  - Projects → **open:** journal-style (list + dossier side by side) vs contract list opening a dossier. Decide at Phase 5.

## 10. Open questions for Clive

None for Phase 2. All of the following are resolved:
- Active section (D11).
- Status chips (D12).
- Heading anchors (D9).
- Hero scope (D10).

Still open, for later phases: the Projects layout (§9).

## 11. Left to the builder

- Exact spacing, sizes, and breakpoints within the token scale.
- Component and file organization, within the ownership model.
- How the dot line's label avoids viewport edges.
- Whether the hologram label uses `:has()`, sibling selectors, or a wrapper.
- Test structure.
- Order of literal cleanup within each component file.
