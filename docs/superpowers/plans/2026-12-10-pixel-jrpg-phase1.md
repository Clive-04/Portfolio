# Pixel JRPG Phase 1 (Sky Canvas + Top HUD) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Pixel design a living Day/Night pixel sky behind the whole page, float the sections as opaque RPG windows over it, and replace the fixed left sidebar with a collapsible top RPG HUD.

**Architecture:** Sky logic (scaling, palettes, scene generation, stepping, reactions) lives in a pure, tested module `src/lib/sky.ts`; a thin `PixelSky` component owns the `<canvas>`, the animation loop, input listeners, and the reduced-motion static frame. A new `PixelHud` component replaces `SiteHeader` on `PixelPage` only; it keeps the brand link and companion slot shape the companion engine already reads, so `src/components/Companion/*` does not change. Window panels are CSS-only, scoped to `html[data-design="pixel"]`.

**Tech Stack:** Vite + React 19 + TypeScript, CSS Modules, Canvas 2D, `node --test` (Node 24 strips types).

**Spec:** AEGIS `02-Projects/Portfolio/Portfolio Pixel 16-bit JRPG Redesign Plan.md` (decisions locked 2026-12-07) + UI Designer proposal (2026-12-10), whose values are copied into the tasks below.

## Global Constraints

- Touch nothing Cyberpunk: `CyberpunkPage`, `cyberpunk-*.css`, `data-design="classic"` rules. `npm test` (incl. `src/styles/designIsolation.test.ts`) must pass.
- Every new Pixel rule in a CSS Module is scoped with `:global(html[data-design="pixel"])`; add each new `.module.css` to `MODULE_FILES` in `designIsolation.test.ts`.
- Panels, text and controls use only the existing tokens in `src/styles/pixel-tokens.css`. Only the canvas may use the sky palettes below (incl. greens).
- `Pixelify Sans UI` stays weight 400; never set `font-variation-settings` on it.
- Touch targets ≥ 44px. Full keyboard access. WCAG AA for all text.
- `prefers-reduced-motion: reduce`: static sky frame, no parallax, no click effects, instant HUD open/close, no glow pulse.
- Original art only; no copied game sprites/logos.
- Companion engine contracts kept: `header` is full-width (rect width ≥ 90% of window); `header a[href="#top"]` holds the mark with `[data-companion-slot]` inside and the name `<span>` as its last child; `aria-expanded="true"` inside `header` appears ONLY when the phone menu is tap-opened.
- US English, match existing UI copy casing (sentence case labels: "About", "Projects"...).
- No push, no merge to `main` without Clive's explicit OK.

## Review Focus

1. Window resize / DPR change while the sky runs → canvas re-scales without blur or stretched pixels (test: `skyScale`/`backingSize` cases; browser: resize check in Task 5).
2. Day ↔ Night switch while animating (diamond wipe) → sky palette and actors swap on the next frame, no reload (test: `createScene` per theme; browser check in Task 5).
3. Hidden tab → loop stops when hidden and resumes on return (browser check in Task 5).
4. Clicks on panels, links, HUD → no sparkle; only sky gutters react (test: `isSkyClick`).
5. Keyboard user tabbing through HUD → HUD expands via `:focus-within`, focus ring visible over sky, Esc closes phone menu and returns focus (browser check in Task 5).

---

### Task 1: Sky model (`src/lib/sky.ts`)

**Files:**
- Create: `src/lib/sky.ts`
- Test: `src/lib/sky.test.ts`

**Interfaces:**
- Consumes: `ColorTheme` from `src/lib/preferences.ts`.
- Produces:
  - `skyScale(width: number, height: number): number` → `clamp(2, floor(min(w/320, h/180)), 6)`
  - `backingSize(width: number, height: number, scale: number): { w: number; h: number }` → `ceil(w/scale) × ceil(h/scale)`
  - `SKY_PALETTES: Record<ColorTheme, SkyPalette>`
  - `LAYER_FACTORS = { sky: 0, orb: 0.02, far: 0.06, hills: 0.12, near: 0.2, ridge: 0.3, fireflies: 0.45 } as const`
  - `parallaxOffset(factor: number, cursor: { x: number; y: number } | null, view: { w: number; h: number }, scrollY: number): { x: number; y: number }` (logical px)
  - `createScene(theme: ColorTheme, w: number, h: number, seed: number): Scene`
  - `stepScene(scene: Scene, dtMs: number, pointer: { x: number; y: number } | null): void` (mutates; positions wrap)
  - `addEffect(scene: Scene, x: number, y: number): void` (Day sparkle / Night shooting star; max 3 live)
  - `isSkyClick(target: Element | null): boolean` → true only for `html`, `body`, `main` (canvas is `pointer-events: none`, so gutters hit these)
  - `Scene` holds `theme`, `w`, `h`, `clouds`, `birds`, `stars`, `fireflies`, `effects`, `horizon` (precomputed ridge heights per column)

Values (from the designer, verbatim):
- Day palette: sky bands `#2f7fd6 #4e9be6 #74b6ef #a6d6f6`, cloud `#fffdf3`, cloud shade `#cfe3f4`, far hills `#7fb0c8`, ridge/foliage `#3f8a5e`, birds `#17324d`.
- Night palette: sky bands `#0b1430 #16224a #2a2f63 #4a3a6e`, moon/bright stars `#fff6d8`, dim stars `#9fb4e0`, far hills `#1c2a4a`, ridge `#0f1a2c`, windows/fireflies `#ffd45a`.
- Horizon: far hills 40px + near ridge 28px, ≤ 22% of canvas height; village roofs, treeline bumps (no windmill); 6–8 lit windows at Night.
- Day: 6 clouds (3 far @ 3 px/s, 3 near @ 6 px/s, drift left, wrap); flock of 3 birds @ 18 px/s every 12–20 s, 2 wing frames @ 250 ms.
- Night: stars = `round(w*h/900)`, 15% twinkle (2 frames, 1.6–4 s period); moon upper right; 14 fireflies @ 4 px/s in lower 40%, blink 1.2–2.4 s.
- Cursor parallax: `(cursor − center)/center × 8 × factor/0.45`; scroll: `−min(scrollY, 2000)/2000 × 24 × factor` on y.
- Hover: clouds within 32px nudge 4px away; fireflies within 40px flee @ 30 px/s for 600 ms.
- Effects: Day 8-pixel plus sparkle, radius 12, 4 frames / 320 ms; Night shooting star down-left 120px / 700 ms, 6px tail; max 3.

- [ ] **Step 1: Write failing tests** in `src/lib/sky.test.ts` (same style as `src/lib/particles.test.ts`):
  - `skyScale(1440, 900) === 4`, `skyScale(390, 844) === 2` (clamped low), `skyScale(3840, 2160) === 6` (clamped high); `backingSize(1440, 900, 4)` deep-equals `{ w: 360, h: 225 }`.
  - `parallaxOffset(0.45, {x: 1440, y: 450}, {w: 1440, h: 900}, 0).x === 8`; `parallaxOffset(0, …)` is `{0,0}`; `parallaxOffset(0.3, null, view, 4000).y === -7.2`.
  - `createScene('day', 360, 225, 1)`: 6 clouds, 0 stars, 0 fireflies; `createScene('night', 360, 225, 1)`: `stars.length === 90`, 14 fireflies, 0 clouds; same seed → deep-equal scenes.
  - `stepScene` for 10 000 ms keeps every cloud/firefly inside `[−cloud width, w]` / canvas bounds (wrap works).
  - Pointer at a firefly: after `stepScene(scene, 100, pointer)` its distance to the pointer grows.
  - `addEffect` ×4 → `effects.length === 3`; after `stepScene(scene, 800, null)` → 0.
  - `isSkyClick` with stub objects `{ tagName: 'MAIN' }` → true, `{ tagName: 'A' }` → false, `null` → false.
- [ ] **Step 2: Run** `node --test src/lib/sky.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/sky.ts` with the interfaces above. Use a seeded mulberry32 (copy the 8-line generator pattern from `src/lib/particles.ts`; do not export a new shared util).
- [ ] **Step 4: Run** `node --test src/lib/sky.test.ts` → PASS; `npm run lint` → 0 warnings.
- [ ] **Step 5: Commit** `feat(pixel): add sky scene model for the JRPG canvas`

### Task 2: `PixelSky` canvas component

**Files:**
- Create: `src/components/PixelSky/PixelSky.tsx`, `src/components/PixelSky/PixelSky.module.css`, `src/components/PixelSky/draw.ts`
- Modify: `src/pages/PixelPage.tsx` (render `<PixelSky />` first inside the fragment), `src/styles/designIsolation.test.ts` (`MODULE_FILES`)

**Interfaces:**
- Consumes: everything Task 1 produces; `usePreferences().colorTheme`.
- Produces: `PixelSky(): JSX.Element` (no props); `drawScene(ctx: CanvasRenderingContext2D, scene: Scene, offsets: Record<keyof typeof LAYER_FACTORS, {x:number;y:number}>, nowMs: number): void` in `draw.ts`.

- [ ] **Step 1: Implement** `draw.ts`: paints layers back-to-front per `LAYER_FACTORS`, sky as 4 horizontal bands, horizon anchored to canvas bottom, every coordinate `Math.round`ed.
- [ ] **Step 2: Implement** `PixelSky.tsx`: `<canvas aria-hidden="true">`; on mount and on `resize` compute `skyScale`/`backingSize`, set backing size, CSS size = backing × scale, `imageSmoothingEnabled = false`; recreate scene on `colorTheme` change (seed fixed, e.g. 7). `requestAnimationFrame` loop; stop on `document.hidden`, restart on `visibilitychange`. Listeners on `window`: `pointermove` (passive; feeds parallax + hover), `pointerdown` (calls `addEffect` only when `isSkyClick(event.target)`), `scroll` (passive). Reduced motion (`matchMedia('(prefers-reduced-motion: reduce)')`, live): draw one static frame, attach no pointer/scroll handlers, no loop.
- [ ] **Step 3: CSS** `.sky { position: fixed; inset: 0; z-index: 0; pointer-events: none; image-rendering: pixelated; }` scoped to pixel. `html` background stays `--color-bg` (no-canvas fallback).
- [ ] **Step 4: Verify** `npm run lint`, `npm test` → pass. Dev server (`preview_start` "dev") → canvas present, crisp at 1440×900 (backing 360×225), Day and Night both draw, console 0 errors, CSP 0 violations.
- [ ] **Step 5: Commit** `feat(pixel): living day/night sky canvas behind the page`

### Task 3: Sections as opaque RPG windows

**Files:**
- Modify: `src/components/Section/Section.module.css`, `src/App.module.css` (hero), `src/components/SiteFooter/SiteFooter.module.css`, `src/styles/pixel-tokens.css` (only if a new pixel token is needed, e.g. `--pixel-window-shadow`)

**Interfaces:** none (CSS only). Every rule scoped `:global(html[data-design="pixel"])`.

Values (designer): section background transparent; `.inner` (and hero inner / footer inner) = window: background from the tone (`--color-bg` plain/hero, `--color-band` band, `--color-ink` ink), `border: var(--pixel-frame) solid var(--color-border-strong)`, `box-shadow: inset 0 0 0 2px var(--color-surface)`, `clip-path: var(--pixel-step)`; the hard shadow `filter: drop-shadow(6px 6px 0 var(--pixel-shadow))` goes on the unclipped section, Night uses `#34558f`. Max-width 72rem, side margin 24px (12px < 36rem), padding 32px (20px < 36rem), 48px vertical gap between windows. Ink windows: border Day `#17324d`, Night `#7f93b8`, inner ring `--color-on-ink-accent` 2px. Hero gets a 4px `--gradient-rule` strip on top. Re-point `--gradient-hero/band/ink` usage so they paint the window, not the full-bleed section.

- [ ] **Step 1: Implement** the rules above. Do not change any section's markup.
- [ ] **Step 2: Verify** `npm test` (isolation) pass; browser: sky visible between windows, Day + Night, phone 390px no horizontal overflow, text contrast unchanged (same surfaces).
- [ ] **Step 3: Commit** `feat(pixel): float sections as opaque RPG windows over the sky`

### Task 4: `PixelHud` replaces the sidebar on PixelPage

**Files:**
- Create: `src/components/PixelHud/PixelHud.tsx`, `src/components/PixelHud/PixelHud.module.css`
- Modify: `src/pages/PixelPage.tsx` (swap `<SiteHeader>` for `<PixelHud name={profile.name} />`), `src/styles/global.css:236-246` (drop the pixel `padding-inline-start: var(--sidebar-width)` rule; set pixel `--header-height: 5.5rem` (88px) at all widths), `src/styles/designIsolation.test.ts` (`MODULE_FILES`)
- Leave `SiteHeader` files in place (now unused by both pages); removing them is a Phase 6 cleanup item.

**Interfaces:**
- Consumes: `sections`, `SectionId` (`src/content/sections.ts`); `useSectionSync(ids)` → `{ activeId }`; `PixelIcon`; `DisplayControls`.
- Produces: `PixelHud({ name }: { name: string }): JSX.Element`. DOM contract: `<header>` (full width, fixed, transparent, `pointer-events: none`, children `auto`, height 64px, z-index 20; canvas 0, panels 1, skip link 30) → skip link `href="#main"` → brand `a[href="#top"]` (mark 44×44 with initials + `<span data-companion-slot>`, then name `<span>` last) → `<nav aria-label="Main">` with 6 links `href="#<id>"`, `aria-current="location"` on the active one → phone-only `<button aria-expanded aria-controls>` "Menu"/"Close" → `<DisplayControls />` inside a HUD wrapper (row layout styled from `PixelHud.module.css` via `.controls > *` wrapper rules; no new DisplayControls prop).

Values (designer):
- Collapsed desktop (≥56rem): brand plate left (16px inset, 8px from top); icon plate centred: 6 links 44×44, 24px bitmap, 4px gap, 6px padding (~302×56). Tablet (36–56rem): icon plate right-aligned. Phone (<36rem): one plate 8px–8px: mark 44 + 6 icons + 44 Menu toggle; name visually hidden (not `display:none`).
- Expanded desktop/tablet on `:hover` and `:focus-within`: plate becomes full-width bar (16px margins, 64px tall); links show icon + label (Pixelify 16px, 44px tall, 12px padding); DisplayControls at right after a 2px keyline. Open = `clip-path` inset reveal `steps(4)` 160ms; close 120ms with 150ms hover-out delay. Reduced motion: instant.
- Phone: opens only on toggle tap; sheet below plate: 2-column labels, 48px rows, then DisplayControls row. Close on Esc (focus back to toggle), outside tap, link click.
- Active glow: Day bg `#ffd3b6`, border 2px `#b73d33`, `box-shadow: 0 0 0 2px #fff6d8, 0 0 0 4px #f3c847`; Night bg `#2a3f6e`, border 2px `#72a7ff`, `box-shadow: 0 0 0 2px #101a33, 0 0 0 4px #ffd45a, 0 0 12px rgb(255 212 90 / .45)`; 4×4 pip under the icon; outer ring pulses 4→6px `steps(2)` 1.2s (none under reduced motion).
- Focus ring in the HUD: `outline: 2px solid var(--color-text); box-shadow: 0 0 0 4px var(--color-bg)`.
- Plates use the Task 3 window look (opaque, stepped corners).

- [ ] **Step 1: Implement** `PixelHud.tsx` per the DOM contract; collapsed labels stay in the accessible name (visually hidden text inside each link).
- [ ] **Step 2: Implement** `PixelHud.module.css` (DisplayControls row layout via the wrapper; DisplayControls files unchanged unless a wrapper rule cannot reach — then the smallest pixel-scoped rule in `DisplayControls.module.css`).
- [ ] **Step 3: Update** `global.css` and `PixelPage.tsx`.
- [ ] **Step 4: Verify** `npm run lint`, `npm test`, `npm run build` pass. Browser at 1440, 800, 390 widths, Day + Night: active icon follows scroll; hover and Tab both expand; phone toggle opens/closes, Esc returns focus; jump links land below the HUD; companion still tours and docks into the HUD mark.
- [ ] **Step 5: Commit** `feat(pixel): collapsible top RPG HUD replaces the sidebar`

### Task 5: Phase verification

- [ ] Before any Task 1 code: on `main`, `npm run dev` + `npm run qa:snapshot -- capture <scratch>/before`. After Task 4: `capture <scratch>/after` + `compare` → differences only in Pixel layout/header/sky (expected), none in Cyberpunk (`QA_DESIGNS=classic` compare = no diff).
- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run test:dist`, `npm run qa:csp` → all pass.
- [ ] Browser: Review Focus items 1–5; reduced motion (static sky, instant HUD); axe on Pixel Day/Night → 0 violations.
- [ ] `npm run qa:companion` once (background, ~30 min) → record pass count; header-dependent failures get fixed in PixelHud, not the engine.
- [ ] Record the run in `docs/validation.md`; Code Reviewer pass; AEGIS closeout.
