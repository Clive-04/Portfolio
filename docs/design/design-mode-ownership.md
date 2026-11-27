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

## Shared rules not yet separated

These unqualified component rules still carry the **original Classic** look (teal literals, film grain, soft glows). Pixel overrides each of them today, so they do not affect Pixel, but they are Cyberpunk-owned presentation sitting in shared rules. Each component's Phase 2+ reshaping should move these under `html[data-design="classic"]` (or onto `--cp-*` tokens) and then re-run the snapshot comparison.

| File | Classic literals in unqualified rules | Pixel override rules |
|---|---|---|
| `ProjectCard/CaseStudy.module.css` | 8 (teal glows, dialog backdrop, window-dot colors) | 39 |
| `App.module.css` | 6 (hero dot grid, hero panels, dashed placeholder) | 34 |
| `ButtonLink/ButtonLink.module.css` | 5 (teal sheen, hover gradient, glow) | 19 |
| `SiteHeader/SiteHeader.module.css` | 3 (translucent pine bar, CTA glow) | 39 |
| `AboutBento/AboutBento.module.css` | 3 (teal tile gradient, dot grid) | 29 |
| `ProjectCard/ProjectCard.module.css` | 3 (media scrim, band glow) | 13 |
| `SkillsMatrix/SkillsMatrix.module.css` | 2 (dot halos) | 27 |
| `CertificationList/CertificationList.module.css` | 1 (hover border) | 30 |
| `Section/Section.module.css` | 1 (outlined number stroke) | 10 |

Other shared pieces to watch:

- **`global.css`** owns shared behavior: the spotlight background, link underline motion, scroll reveal, View Transition timing, and the reduced-motion kill switch. These mechanics stay shared. Cyberpunk-specific variants (for example a scan pass instead of a fade-up) need `html[data-design="classic"]` selectors.
- **`DisplayControls`, `SiteHeader` markup, and `Companion`** are one component tree for both designs. Cyberpunk-only elements (sync rail, node labels) should render conditionally on `design === 'classic'` or be hidden by scoped CSS. Do not fork the tree.
- **Sound** plays only in Pixel today (`setSoundEnabled(prefs.sound && prefs.design === 'pixel')`). A Cyberpunk sound family (Phase 7) needs that condition revisited, and must stay off by default.

## Pixel regression checklist

Run after every phase. Automated parts first, then the interactions.

### Automated

1. `npm run lint`, `npm test`, `npm run build`: all pass.
2. With `npm run dev` running:
   - `npm run qa:snapshot -- capture qa-baselines/<date>-pixel-after-<phase>`
   - then `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 qa-baselines/<date>-pixel-after-<phase>`
   - Every state must report **0 differences**: Pixel Day and Night, desktop 1280×800 and mobile 390×844, reduced motion. Any difference must be explained and approved before moving on.
3. `npm run qa:companion`: all checks pass. This covers the companion route and docking, scroll reveals, and axe in Day, Night, and Cyberpunk.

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
