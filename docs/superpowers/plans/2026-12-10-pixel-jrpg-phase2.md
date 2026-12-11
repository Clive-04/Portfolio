# Pixel JRPG Phase 2 — RPG Hero + Adventurer Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Pixel hero into an RPG title screen with the hologram portrait, remove TechMarquee, and replace the About bento with an "Adventurer sheet".

**Architecture:** Two new Pixel-only components replace inline hero JSX and `AboutBento`:
- `PixelHero` (`src/components/PixelHero/`)
- `AdventurerSheet` (`src/components/AdventurerSheet/`)

The Manila day/night rule is a pure helper in `src/lib/useManilaTime.ts`, with a unit test. Old hero CSS in `src/App.module.css`, `AboutBento` and `TechMarquee` are deleted once nothing references them.

**Tech Stack:** Vite + React 19 + TypeScript + CSS Modules. Tests: `node --test "src/**/*.test.ts"`.

**Spec:**
- AEGIS `02-Projects/Portfolio/Portfolio Pixel 16-bit JRPG Redesign Plan.md` (Phase 2).
- The UI Designer proposal of 2026-12-10, whose values are copied into the tasks below.

## Global Constraints

- Pixel only. Every rule sits under `:global(html[data-design="pixel"])`. Cyberpunk (`data-design="classic"`) output must not change.
- Each new `.module.css` file joins `MODULE_FILES` in `src/styles/designIsolation.test.ts`. Each deleted one leaves the list.
- Colors come from existing tokens in `src/styles/pixel-tokens.css` only. No new hex values. `--pixel-cyan` and `--pixel-sky` are never used as text color.
- Fonts:
  - "Pixelify Sans UI" at weight 400 for display text and labels, never below 1rem for readable text.
  - Plus Jakarta Sans for long body copy and small labels.
- PixelIcon sizes are 16, 32 or 48 only. Use existing bitmaps only; no new icons.
- Touch targets ≥ 44px. No new tab stops. Under reduced motion there is no animation and no transition.
- Companion contract, unchanged:
  - The hero quest badge keeps `data-companion-anchor="start" data-companion-place="beside" data-companion-early data-companion-act`.
  - The sheet tiles keep `data-companion-anchor="about"`, with their current `data-companion-place` values and the `data-companion-act` on the bio.
  - Keep `data-reveal` and `data-spotlight` where they are today.
- The heading stays `<h1 id="hero-heading">` via `KineticName`. Section `#top` keeps `aria-labelledby="hero-heading"`.
- Never stage `package.json` or `package-lock.json` (pre-existing, unrelated change). US English. Copy casing matches the site: sentence case.

## Review Focus

1. **A 360px phone.** No horizontal overflow; the order is badge, name, banner, headline, actions, portrait, stats. Owner: Task 1, browser check.
2. **Manila midnight and 6:00/18:00 boundaries.** 05:59 is night, 06:00 day, 17:59 day, 18:00 night. Owner: Task 2 test.
3. **Touch device (`hover: none`).** The portrait shows full color with no tint. Owner: Task 1 CSS.
4. **Companion still greets at the quest badge and sits on the sheet.** Owner: Task 2, `npm run qa:companion`.
5. **Night theme contrast.** Ribbon, badge and dialogue box use the measured token pairs. Owner: both tasks, browser check in Night.

---

### Task 1: PixelHero + remove TechMarquee

**Files:**
- Create: `src/components/PixelHero/PixelHero.tsx`, `src/components/PixelHero/PixelHero.module.css`
- Modify: `src/pages/PixelPage.tsx` (hero JSX becomes `<PixelHero />`; drop `<TechMarquee>`, `marqueeItems` and the imports neither needs)
- Modify: `src/App.module.css`. Delete every hero rule whose class no longer appears in any `.tsx`: `.hero`, `.heroInner`, `.heroText`, `.status*`, `.heroTitle`, `.eyebrow`, `.headline`, `.portrait`, `.orbit*`, `.photoFrame`, `.photo`, `.heroStat*`, and the hero entrance keyframes. Grep each class before deleting it. `.main`, `.actions` and every class used by `SharedParts.tsx` or `CyberpunkPage.tsx` stay.
- Delete: `src/components/TechMarquee/`, `marqueeItems` in `src/content/derived.ts` and its assertions in `src/content/derived.test.ts`.
- Modify: `src/styles/designIsolation.test.ts`, adding `PixelHero.module.css`.

**Interfaces:**
- Produces: `export function PixelHero(): JSX.Element`. It reads `profile` and `stats` itself and renders `<section id="top" aria-labelledby="hero-heading">`. It renders `<HeroActions />` from `src/pages/SharedParts.tsx`.

**Layout** (one window, same window treatment as Phase 1's hero: `.heroInner` look moves here):
- **≥56rem:** grid `minmax(0,1fr) 17.5rem`, gap 2.5rem, `align-items: center`.
  - Left column: quest badge, `KineticName` h1, title ribbon, headline, `HeroActions`.
  - Right column: portrait.
  - The stats `<dl>` spans both columns, with a 2px `--color-border-strong` top rule.
- **40–55.99rem:** `minmax(0,1fr) 13rem`, gap 1.5rem.
- **<40rem:** one column in the order badge, name, ribbon, headline, actions, portrait (centered, 10rem wide; 9rem at ≤360px), stats.

**Parts:**
- **Quest badge, `<p>`:**
  - `--pixel-yellow` fill, `--pixel-on-yellow` text, 2px `--color-border-strong` border, `clip-path: var(--pixel-step)`, min-height 32px.
  - Content: a 16px `star` PixelIcon (decorative), then "Quest" in Pixelify 1rem, a 2px divider span (`aria-hidden`), then "Open to internships" in Pixelify 1rem.
  - It carries the companion attributes from Global Constraints.
- **Name:** h1 `clamp(2.5rem, 7vw, 4.5rem)`, `--color-text`, no outline or text-shadow. Under it, a 6rem × 4px `--gradient-rule` bar.
- **Title ribbon:**
  - A wrapper with `filter: drop-shadow(0 4px 0 var(--pixel-shadow))`.
  - Inner `<p>` with `profile.title`: `--pixel-vermilion` fill, `--pixel-on-vermilion` text, Pixelify 1.125rem, padding 6px 16px.
  - `clip-path: polygon(0 0,100% 0,calc(100% - 8px) 50%,100% 100%,0 100%,8px 50%)`. At ≤360px, `clip-path: none` so it wraps as a plain bar.
- **Headline:** Plus Jakarta Sans, `max-width: 38ch`.
- **Portrait:**
  - Uses `profile.hologram` (src, alt, width, height from `profile.ts`; `fetchPriority="high"`). Never upscaled: max width 15rem, inside a 12px pad.
  - Not focusable.
  - Layers:
    1. Wrapper with `filter: drop-shadow(6px 6px 0 var(--pixel-window-shadow))`.
    2. Inner box with `clip-path: var(--pixel-step)`, `border: var(--pixel-frame) solid var(--color-border-strong)`, `box-shadow: inset 0 0 0 2px var(--color-surface)`.
    3. Four 4px `--pixel-yellow` corner rivets, drawn as one `::before` with background squares.
    4. Backdrop of hard 8px bands with no smooth gradient (Day `--color-accent-soft` / `--color-surface-muted`, Night `--color-surface-muted` / `--color-ink-raised`), plus a 6px `--color-border-strong` floor strip at the bottom that the cut-out stands on.
    5. At ≤360px, no rivets and no bands: a plain `--color-accent-soft` fill.
  - **Tint:**
    - The img gets `filter: grayscale(1) contrast(1.15)`.
    - A sibling overlay span (`aria-hidden`) on the same box carries `mask` and `-webkit-mask`: `var(--portrait-mask) center / contain no-repeat`. `--portrait-mask: url(<profile.hologram.src>)` is set through the React `style` prop.
    - Overlay background: `var(--color-accent)` with `mix-blend-mode: color`, plus a `radial-gradient(var(--halftone-ink) 1px, transparent 1.6px) 0 0 / 4px 4px` layer. Opacity 0.5.
  - **Reveal:** on portrait wrapper `:hover`, the img gets `filter: none` and the overlay `opacity: 0`, with `transition: 200ms steps(4)`.
  - `@media (hover: none)` shows the revealed state permanently. `prefers-reduced-motion: reduce` sets `transition: none`.
- **Stats:**
  - The existing `stats` `<dl>` markup, with the icon inside `<dt>`.
  - Three cells with 2px `--color-border` dividers.
  - Value: Pixelify 1.75rem. Label: Plus Jakarta Sans 0.8125rem, 600, uppercase, `--tracking-label`, `--color-text-muted`.
  - Icon: 32px PixelIcon, hidden at ≤360px.

- [ ] **Step 1:** Build `PixelHero` and its CSS. Swap it into `PixelPage`, remove TechMarquee and `marqueeItems`, and delete the dead hero CSS and the TechMarquee folder.
- [ ] **Step 2:** Run `npx oxlint --deny-warnings`, `npm test` and `npx tsc -b`. Expected: exit 0, all tests pass.
- [ ] **Step 3:** Browser checks with `npm run dev`, Pixel design:
  - Day and Night at 1440, 1024, 800 and 360 wide.
  - `document.documentElement.scrollWidth === clientWidth` at each width.
  - Hover the portrait and see color.
  - Classic design: the hero is unchanged (IdentitySection renders).
- [ ] **Step 4:** Commit: `feat(pixel): RPG hero with hologram portrait; drop TechMarquee`.

### Task 2: Manila day helper + AdventurerSheet

**Files:**
- Modify: `src/lib/useManilaTime.ts`, adding `manilaHour` and `isManilaDaytime`.
- Test: `src/lib/useManilaTime.test.ts` (create, or extend it if it exists).
- Create: `src/components/AdventurerSheet/AdventurerSheet.tsx`, `src/components/AdventurerSheet/AdventurerSheet.module.css`
- Modify: `src/pages/PixelPage.tsx` (`#about` renders `<AdventurerSheet profile={profile} />`)
- Delete: `src/components/AboutBento/`, once no file imports it. Update `designIsolation` `MODULE_FILES`: add the AdventurerSheet CSS, remove the AboutBento CSS.

**Interfaces:**
- Produces:
  - `export function manilaHour(date: Date): number` returns 0–23 via `Intl.DateTimeFormat('en-US', { timeZone: CLOCK_ZONE, hour: 'numeric', hourCycle: 'h23' })`.
  - `export function isManilaDaytime(hour: number): boolean` is true for 6 ≤ hour < 18.
  - `export function AdventurerSheet({ profile }: { profile: Profile }): JSX.Element`.
- Consumes: `useManilaTime()`, which re-renders every 30s. The sheet calls `manilaHour(new Date())` during render, so no hook change is needed.

- [ ] **Step 1: Write the failing tests**

```ts
test('manilaHour converts UTC to Manila (UTC+8)', () => {
  assert.equal(manilaHour(new Date('2026-12-10T00:30:00Z')), 8)
  assert.equal(manilaHour(new Date('2026-12-10T16:00:00Z')), 0)
})
test('isManilaDaytime boundaries', () => {
  assert.equal(isManilaDaytime(5), false)
  assert.equal(isManilaDaytime(6), true)
  assert.equal(isManilaDaytime(17), true)
  assert.equal(isManilaDaytime(18), false)
  assert.equal(isManilaDaytime(0), false)
})
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL, because the helpers are not exported yet.
- [ ] **Step 3:** Implement both helpers. Run `npm test` again. Expected: PASS.
- [ ] **Step 4: Build `AdventurerSheet`**

It is one grid inside the Section's window. Desktop is 12 columns with gap 1.25rem; below 40rem it is one column.
- **Header row (full width):**
  - A `<dl>` of three badges: **Class**: `profile.title`; **Base**: `${profile.location}, PH`; **Status**: "Open to internships".
  - Badges: `--color-tag-bg`, 2px `--color-tag-border`.
  - `<dt>`: Plus Jakarta Sans 0.75rem uppercase, `--color-text-muted`. `<dd>`: Pixelify 1rem.
  - Badges wrap; at ≤360px they stack one per line.
  - No levels, XP or HP.
- **Dialogue box, `<article>`, columns 1–7.** It carries the bio's current attributes: companion anchor/place/act, `data-reveal`, `data-spotlight`.
  - `--color-ink` fill, `--color-on-ink` text, 3px `--color-border-strong` frame, `clip-path: var(--pixel-step)`.
  - Nameplate "Clive" (`profile.shortName`) overlaps the top edge by -14px (-10px at ≤360px). Cobalt `--pixel-cobalt` fill, `--color-on-accent` text, Pixelify 1rem. The nameplate sits outside the clipped box so it isn't cut.
  - `profile.about` paragraphs in Plus Jakarta Sans 1rem / 1.65, all visible.
  - A "▼" marker (`aria-hidden`) at bottom right, 12px, `--color-on-ink-accent`. It blinks with `steps(2)` 1s infinite only under `prefers-reduced-motion: no-preference`, and is hidden at ≤360px.
- **Right stack, columns 8–12:**
  - **"Current quest" card:** a `briefcase` 32px icon, the label "Current quest", then `profile.lookingFor`.
  - **Manila card:**
    - A `sun` or `moon` 32px icon from `isManilaDaytime(manilaHour(new Date()))`. The sun is `--pixel-yellow` on a `--color-accent-soft` chip; the moon is `--pixel-violet`.
    - Text: "Manila · <time>{useManilaTime()}</time> · Daytime|Nighttime".
    - Not `aria-live`. It follows the real Manila hour, not the site theme.
  - Each card keeps its current companion attributes and `aria-label`.
- **"Equipped skills" (full width):**
  - A `<ul role="list">`, four in a row and 2×2 below 40rem.
  - Each `<li>` holds a 56px square well (`--color-surface-muted`, 2px `--color-border-strong`, `box-shadow: inset 0 0 0 2px var(--color-surface)`) containing a 32px PixelIcon from the existing `focusIcons` map, with the label beside it in Pixelify 1rem. No buttons.
- **Tiles:** keep the existing hover/`:focus-within` lift (`--hover-shift`, `--shadow-hover`) under `(hover: hover)` and `prefers-reduced-motion: no-preference`.

- [ ] **Step 5:** Run lint, `npm test` and `npx tsc -b` (exit 0). Then run `npm run qa:companion` with its output saved to a file, and don't edit files while it runs. Expected: same pass count as Phase 1 (81/81). The EPERM cleanup crash after the checks is known.
- [ ] **Step 6:** Browser checks: Day and Night at 1440, 800 and 360. No overflow. The Manila card shows the right icon for the current Manila hour.
- [ ] **Step 7:** Commit: `feat(pixel): Adventurer sheet replaces the About bento`.
