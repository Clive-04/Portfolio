# Design-mode ownership

The site has two designs, set on `<html data-design="…">` before first paint by `public/theme-init.js` and kept in sync by `src/lib/PreferencesProvider.tsx`:

| Stored / runtime value | Visible name | Status |
|---|---|---|
| `pixel` | Pixel (Day and Night) | Default design. Retained as-is; not being redesigned. |
| `classic` | **Cyberpunk** (since 2026-11-27) | Being replaced by the Cyberpunk redesign (Netrunner terminal + Corpo dossier). |

`classic` is never renamed in storage or state: saved preferences and the startup script depend on it. The visible name comes from `DESIGN_LABELS` in `src/lib/preferences.ts`. The plan lives in the AEGIS vault: `02-Projects/Portfolio/Portfolio Cyberpunk Redesign Roadmap.md`.

## Ownership model

Every style belongs to exactly one of three owners. Before changing a rule, decide which one it is.

| Owner | Where it lives | Selector rule | Examples |
|---|---|---|---|
| **Shared structure and behavior** | `src/styles/tokens.css` (`:root`), `src/styles/global.css`, unqualified rules in component modules | No design selector. Must look and behave right in **both** designs. | Spacing and type scale, weights, motion timing, layout widths, box-sizing, focus-ring *mechanics*, `.visually-hidden`, View Transition keyframes, scroll reveal, reduced-motion kill switch, dialog scroll lock. |
| **Cyberpunk-only presentation** | `src/styles/cyberpunk-tokens.css`; from Phase 2, `:global(html[data-design="classic"])` rules in component modules | `html[data-design="classic"]` (plus `html:not([data-design])` in the token file only, as the no-script fallback) | Palette, `--cp-*` semantic tokens, scanlines, grid, depth, Cyberpunk motion curves. |
| **Pixel-only presentation** | `src/styles/pixel-tokens.css`, `src/styles/pixel-font.css`, `:global(html[data-design="pixel"])` rules in component modules (274 today) | `html[data-design="pixel"]` | Day/Night palettes, Pixelify headings, stepped corners, hard shadows, sidebar layout, companion, sound. |

### Rules for later phases

1. New Cyberpunk styling goes under `:global(html[data-design="classic"])`, never into an unqualified rule.
2. Never edit a value in `pixel-tokens.css`, `pixel-font.css`, or a `data-design="pixel"` rule, except a surgical fix for a verified Pixel bug.
3. Only add a shared (unqualified) rule if it is truly the same in both designs. If Pixel would need to undo it, it is Cyberpunk-only.
4. Pixel must never read a `--cp-*` token. Cyberpunk must never mention Pixel.
5. Run the Pixel regression checklist below after every phase.

## How the isolation works now (Phase 1)

- **Tokens.** `tokens.css` `:root` holds only values both designs share. Every presentation token (colors, gradients, grain, glows, spotlight, shadows, radii, tracking, `color-scheme`) moved, unchanged, to `cyberpunk-tokens.css` under `html[data-design="classic"]`. Before the move, Pixel already overrode every one of those tokens, so Pixel reads exactly the same values as before. The snapshot comparison confirmed this: 0 differences.
- **Cyberpunk foundation.** `cyberpunk-tokens.css` defines the palette and semantic `--cp-*` tokens: surfaces, text, action states, holographic data, warning and error, borders and keylines, focus, hard and luminous shadows, scanlines and grid, 3D depth and layers, motion durations and easing, and typography roles. Pixel sees all of them as unset.
- **First visible use.** In Cyberpunk, the keyboard focus ring is now cyan (`--color-focus: var(--cp-focus-color)`), so focus never looks like a yellow hover or active state. The browser theme color is the Cyberpunk void (`#050608`). Everything else in Cyberpunk keeps the original Classic look until Phase 2.
- **Fallbacks.**
  - With no `data-design` attribute (startup script blocked), the page still gets the complete dark token set.
  - `prefers-reduced-motion: reduce` zeroes Cyberpunk durations, depth, and tilt.
  - `prefers-contrast: more` and `forced-colors: active` drop scanlines, grid, and glows. Forced colors also drops the hard shadows.
  - The Cyberpunk effects are plain CSS gradients and custom properties, with no `@supports`-gated features yet.
- **Guards.** `src/styles/designIsolation.test.ts` checks four things:
  - `tokens.css` has no presentation tokens.
  - Every `cyberpunk-tokens.css` selector is scoped to `classic` (or the no-script fallback).
  - `pixel-tokens.css` never reads `--cp-*` and only targets Pixel.
  - The foundation tokens exist, the fallbacks are in place, and the Cyberpunk text pairs meet WCAG AA (controls and focus 3:1).

  `src/lib/preferences.test.ts` runs the real `theme-init.js` to prove it accepts only `classic` and `pixel`.

## Decisions approved by Clive (2026-11-27)

1. **Focus ring is cyan** (`--cp-focus-color`, `#00f0ff`), so keyboard focus never looks like the yellow hover and active states.
2. **Warnings and errors share signal red** (`#ff304f`), so the difference must never rest on color alone. Phase 2 implements:

   | | Warning | Error |
   |---|---|---|
   | Icon | Triangle (⚠ shape) | Octagon with ✕ |
   | Label | Starts with "Warning:" | Starts with "Error:" |
   | Surface | Dark panel, dashed or hazard-striped red keyline, red text | Solid red fill, void text (5.59:1) |

3. **Display font is chosen in Phase 2.** Until then: Plus Jakarta Sans for display and body, system monospace for data. Any new font must be self-hosted (CSP `font-src 'self'`), either as an `@fontsource` package (a new dependency that needs approval) or as OFL `.woff2` files in the repo, credited in `docs/credits.md`.
4. **Phase 1 stays visually minimal.** Only the focus ring and the browser theme color use the new palette. Components are repointed to `--cp-*` in Phase 2.
5. **No `<noscript>` notice for now.** Without JavaScript the page is blank. A short notice would be new visible copy, so it is tracked as a separate accessibility/SEO item, not Cyberpunk work.
6. **Baselines stay out of git.** Neither the PNGs (about 2.2 MB) nor the fingerprints (about 7.6 MB) are committed. The Phase 0 baseline can be rebuilt from commit `5efa19e` (procedure below; verified 2026-11-27 with 0 differences).

## Cyberpunk shell (Phase 2, 2026-11-28)

Built from `docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md`; the plan and its ledger of decisions are in `docs/superpowers/plans/2026-11-27-cyberpunk-shell.md`.

**Where Cyberpunk lives:**

| Piece | File | Notes |
|---|---|---|
| Vocabulary | `src/content/cyberpunk.ts`, `cyber` field in `src/content/sections.ts` | Themed names, status words, the profile tag, node codes |
| Dot-line logic | `src/lib/syncNodes.ts` | Pure functions; tested with `npm test` |
| Tokens | `src/styles/cyberpunk-tokens.css` | Red structure, yellow action, cyan hologram/focus; component tokens point at `--cp-*` |
| Font | `src/styles/cyberpunk-font.css` | Chakra Petch 500/700, self-hosted; Pixel never downloads it |
| Page-wide rules | `src/styles/cyberpunk-base.css` | Backdrop, display type, link states, scroll margins |
| Dot line | `src/components/NodeLine/` | Cyberpunk page only (the old `SyncRail` was removed in Task 12) |
| Status strip, phone menu | `SiteHeader.tsx` / `.module.css` | Markup gated on `design === 'classic'` |
| Headings, chips | `Section.tsx` | Same gating (`ProjectCard.tsx` is Pixel only now) |

**Breakpoints.** The dot line shows only at `(min-width: 56rem) and (pointer: fine)`. Phones and every touch screen use the menu button (`(max-width: 55.99rem), (pointer: coarse)`), with the strip pinned at the top. The current node's label stays on screen only from 104rem, where it can't cover content.

**Classic literals.** None remain in shared component rules. `designIsolation.test.ts` ("no Classic literal remains in an unscoped component rule") enforces it. One rule is allowlisted on purpose: the pine wash over project screenshots (`ProjectCard.module.css .cover::after`). Pixel forces it to `opacity: 0`, so it never shows there, but removing it would still change Pixel's computed style. Cyberpunk overrides it.

Other shared pieces to watch:

- **`global.css`** owns shared behavior: the spotlight background, link underline motion, scroll reveal, View Transition timing, and the reduced-motion kill switch. These mechanics stay shared. Cyberpunk-specific variants (for example a scan pass instead of a fade-up) need `html[data-design="classic"]` selectors.
- **`DisplayControls`, `SiteHeader` markup, and `Companion`** are one component tree for both designs. Cyberpunk-only elements (sync rail, node labels) should render conditionally on `design === 'classic'` or be hidden by scoped CSS. Do not fork the tree.
- **Sound** is one choice for both designs, off by default. Cue names are shared; `src/lib/cyberCues.ts` gives Cyberpunk its own version of them plus a few cues timed to animations the visitor starts (one per action; nothing plays for motion that happens on its own), picked from `html[data-design]` when a cue plays.

## Entry gate and identity card (Phase 3, 2026-11-28)

Built from `docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md`; the plan and its ledger of decisions are in `docs/superpowers/plans/2026-11-28-cyberpunk-gate.md`.

**Where it lives (all Cyberpunk only):**

| Piece | File | Notes |
|---|---|---|
| Gate rules | `src/lib/gate.ts` | `shouldShowGate`, the session flag `portfolio:gate-seen`; tested with `npm test` |
| Pre-paint flag | `public/theme-init.js` | Sets `data-gate="pending"` only for `classic`; same rule as `shouldShowGate` (a test keeps them in sync) |
| Pre-paint cover | `src/styles/cyberpunk-base.css` | `html[data-design="classic"][data-gate="pending"] body::after`; hides itself after 3 s even if React never mounts |
| Gate dialog | `src/components/Gate/Gate.tsx`, `Gate.module.css` | Renders `null` while closed, so Pixel's DOM never contains it |
| Dive | `src/components/Gate/dive.ts` | Neural insertion and handoff (spec §8, §9.4, §9.5): eject, align (zoom and pan to the side port), insert, locked, read, pulse (zoom out), dissolve, handoff, landing onto the rail card (`[data-dock-target]`, from `(min-width: 64rem)`, passed in as `canDock`); below 64rem a release in place (SR9). The flying 3D shard, its clip wrapper, sparks, ring, and canvas exist only during a dive; one undo list removes every temporary change on any exit, including an error |
| 3D shard | `src/components/Gate/Shard.tsx`, `Shard.module.css` | Six CSS 3D faces (glass front and back, glass edges, carbon cap, brass contacts); size via `--shard-w/-l/-d` (24 × 60 × 5; `dive.ts` `SHARD_W`/`SHARD_L` must match). Gradient ids are per copy (`useId`). Hidden in forced colors |
| Side port | `IdentityCard.tsx` (gate variant), `IdentityCard.module.css` `.sidePort` | A machined 3D housing (`.portWorld` turned toward the viewer, `.portHousing` with front plate, top, bottom, end plate around a slit cut to the shard (26 × 7), lip, key notch, throat, screws, status light) jutting out of the card's left side on a lit frame rail (`.portMount`). The port element is the slit's center. Folded at rest, extended from Dive on; during a dive the flying shard is a child of `[data-gate-world]`, so the housing hides the inserted part (spec §9.6). `data-state` idle, open, seating, locked, reading. The rail variant draws the same housing static (`data-rail-port`, `data-state="locked"`, the shard seated, no `data-gate-*` hooks). Hidden in forced colors |
| Boot | `Gate.tsx` (`data-booting`), `src/lib/settle.ts` | The arrival waits for the photo and display font (at most 2.5 s) |
| Choreography math | `src/components/Gate/choreography.ts` | Side-port insertion path, the camera's zoom and pan (`cameraFor`), handoff deltas, text scale, opening radius, glyph scramble; pure and tested |
| Text reconstruction | `src/components/IdentityCard/reconstruct.ts` | Scan-band reveal of the card's lines through `aria-hidden`, inert copies; the real text is never rewritten. Used on the gate's arrival and the rail card's landing |
| Particle and tilt math | `src/lib/particles.ts`, `src/lib/tilt.ts` | Pure; tested |
| Identity card | `src/components/IdentityCard/` | Used by the gate and the Cyberpunk hero (`variant="hero"`, the gate's dock target); the rail variant was removed in v2 Task 3. Pixel keeps its own hero markup |
| Hologram photo | `public/identity/clive-hologram.png`, `profile.hologram` | Pixel's `photo` and `og-image` are unchanged |
| Gate opening | `Gate.module.css` (`.veil`, `@property --gate-aperture`, `.dialog[data-aperture]`) | The page is revealed through a hole that grows from the card; the View Transition rules were removed in the refinement |

**Attributes.**
- On `<html>`: `data-gate` is `pending` (before React), `open` (dialog shown), or absent. It's never set in Pixel (QA check `pixel never shows gate or cover`). `data-dive` no longer exists.
- On the dialog: `data-stage` names the current beat, and `data-aperture` marks the opening.
- Name collisions: `data-reveal` belongs to the site's scroll-reveal system, which hides anything carrying it. Don't reuse it for gate state.

**Motion modes.** Reduced motion and forced colors (Windows High Contrast) both get the plain 200 ms fade: no shard, zoom, particles, bands, or scramble. While a dive beat runs (`.dialog[data-stage]`), the gate doesn't scroll, so the zoom can't bring in scrollbars.

**Reference only.** `cybercore-css` in `package.json` is Clive's reference package. Don't import or use it.

**Guard rules.** `designIsolation.test.ts` still requires every `cyberpunk-base.css` selector to be scoped to Cyberpunk; it skips `@keyframes` steps (`from`, `to`), which are not element selectors.

## Interaction layer, "seat and lock" (Phase 4a, 2026-11-29)

Spec: `docs/superpowers/specs/2026-11-29-cyberpunk-interactions-design.md` (the re-scope box at the top wins). The card, nav, and tabs families, the themed hero buttons, and their decode come later, with the Shard Reader page.

| Piece | Owner | Notes |
|---|---|---|
| Hooks | `src/lib/cpHooks.ts` | `cpHooks(design, kind)` returns `{ 'data-cp-acquire': kind }` in Cyberpunk and `{}` in Pixel, so Pixel's DOM gets no attributes. Kinds used so far: `button`, `control`, `link`, `dive` |
| Brackets and families | `src/styles/cyberpunk-interactions.css` | Every rule starts with `html[data-design="classic"]`.<ul><li>The brackets own `::before`, in cyan by default and yellow for `button`, `control`, and `dive`. Links get none.</li><li>**Controls** draw their frame on `::after`: it turns yellow on acquire, insets on press, and follows the element's radius. A control with no frame at rest sets `--cp-control-frame: transparent`.</li><li>**Hooked links** get the underline trace (1px → 3px) and the confirm segment.</li></ul> |
| Buttons | `ButtonLink` (+ `ButtonLayers`), `ButtonLink.module.css`, `src/lib/useMagnetic.ts`, `src/lib/usePulse.ts` | Base, circuit, and plate layers in Cyberpunk only; the magnet and press move only the plate |
| Controls | `DisplayControls` (design switch), `SoundPrompt` (Pixel-only today, so its hook adds nothing), `CertificationList` Verify pills, gate Skip intro and Switch to Pixel | Brackets, yellow frame, inset press; no layers or magnet. Each component sets its own border to transparent in Cyberpunk, because the frame comes from `::after`. Verify keeps its pill. Certificate cards no longer lift on hover in Cyberpunk (I6) |
| Text links | `cyberpunk-base.css` (`a:not([class])`), `SiteFooter` Back to top (`link` hook + `usePulse`) | The underline thickens on hover (fine pointers) and focus alike. On press one segment runs along it: `data-cp-pulse` on hooked links, `:active` on plain ones. It is dropped under reduced motion and forced colors |
| Dive | `Gate.tsx` (`cpHooks(design, 'dive')`) | Brackets only (I11): no layers, press-drop, magnet, or decode. Its existing 1px press translate is kept |
| Decode helper | `src/lib/decode.ts` | `decode(el, { signal, duration? })` overlays an `aria-hidden`, inert copy and never changes the real text. A second decode on the same label aborts the running one and restores only the original opacity. `decodeFrame` is pure and tested. Nothing calls it yet |

**Unchanged:** the skip link (QA compares its focused look with a signature recorded before Task 5).

## Pixel regression checklist

Run after every phase. Automated parts first, then the interactions.

### Automated

1. `npm run lint`, `npm test`, `npm run build`: all pass.
2. With `npm run dev` running:
   - `npm run qa:snapshot -- capture qa-baselines/<date>-pixel-after-<phase>`
   - then `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 qa-baselines/<date>-pixel-after-<phase>`
   - Every state must report **0 differences**: Pixel Day and Night, desktop 1280×800 and mobile 390×844, reduced motion. Any difference must be explained and approved before moving on.
3. Pixel state fingerprint (dev server running): `npm run qa:snapshot -- states qa-baselines/<date>-pixel-states-after-<task>`, then `npm run qa:snapshot -- compare-states qa-baselines/2026-11-29-pixel-states-before-phase4 qa-baselines/<date>-pixel-states-after-<task>`. It records rest, real hover, forced focus, and forced pressed styles (element, its pseudo-elements and descendants) for every link, button, tab and summary in main, header and footer, in all four Pixel states, each under reduced motion and no-preference (8 combos), with the phone menu opened for a second pass on mobile. **0 differences** required; it exits non-zero otherwise. An element the pointer cannot reach gets forced `:hover` instead; the per-combo counts of forced-hover and not-rendered elements are printed so blind spots stay visible.
4. `npm run qa:companion`: all checks pass. This covers the companion route and docking, scroll reveals, and axe in Day, Night, and Cyberpunk.
5. `npm run qa:cyberpunk` (dev server running): the Cyberpunk shell checks, including "pixel: no Cyberpunk markup".
6. `npm run build && npm run qa:csp`: the production build under the real `vercel.json` headers, including "Pixel never downloads Chakra Petch".

The compare step skips elements that are `display: none` in **both** captures, since they draw nothing. It still reports any change to `display` itself, so a hidden element that starts showing, or the reverse, is caught.

**Rebuilding the Phase 0 baseline** if `qa-baselines/` is lost. The snapshot tool must come from the current checkout, because `5efa19e` predates it.

1. Check out the pre-redesign code: `git worktree add --detach <temp-dir> 5efa19e`, then `npm ci` in `<temp-dir>`.
2. Start it on a spare port: `npm --prefix <temp-dir> run dev -- --port 5175 --strictPort`.
3. From this checkout, run `QA_URL=http://localhost:5175/ npm run qa:snapshot -- capture qa-baselines/<date>-pixel-before-phase1-rebuilt`.
4. Stop the server, then `git worktree remove <temp-dir>`.

The compare step ignores the page's own `http://localhost:<port>` origin, so a rebuild served on another port compares cleanly.

`qa-baselines/` is git-ignored (fingerprints are about 2 MB each). The Phase 0 references are in `qa-baselines/2026-11-27-pixel-before-phase1/` (four PNG screenshots plus fingerprints) and `qa-baselines/2026-11-27-cyberpunk-phase1/`. Project-card screenshots appear empty in full-page captures because the images are lazy-loaded; this is consistent between runs and does not affect the fingerprint.

### Interactions (Day and Night, desktop and mobile)

| # | Interaction | Expected |
|---|---|---|
| 1 | Navigation and active section | Sidebar (desktop ≥ 56rem) or phone menu links jump to each section; the current section shows the selected state while scrolling. |
| 2 | Day/Night switching | Diamond wipe from the pressed button; choice persists across reload; no color fade underneath. |
| 3 | Cyberpunk/Pixel switching | Button reads **"Switch to Cyberpunk"** in Pixel and **"Switch to Pixel"** in Cyberpunk. `data-design` becomes `classic` or `pixel`, and `portfolio:design` is saved as the same value. Reload keeps the choice. |
| 4 | Sound prompt and preference | Prompt appears once on a first Pixel visit; dismissing it is remembered; sound stays off until turned on; the switch announces "Sound, switch, off/on". |
| 5 | Companion route and docking | Walks the section route, speaks the lines, docks in the sidebar, and returns with no overlap on links or controls (`npm run qa:companion`). |
| 6 | Project cards | Hover/focus lift and keyline; Live / Code links open; "View case study" opens the dialog. |
| 7 | Case-study dialog | Opens with a View Transition; focus moves inside; Previous/Next slide between studies; Esc and Close return focus to the card; background does not scroll. |
| 8 | Contact actions | Email (mailto), LinkedIn, GitHub, and résumé download all work; the companion's Email press does not block clicks. |

Also check keyboard-only use (visible focus on every control, logical tab order) and reduced motion (instant changes, no travel).
