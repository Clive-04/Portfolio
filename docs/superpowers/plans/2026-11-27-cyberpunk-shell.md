# Cyberpunk Shell (Phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Cyberpunk design (stored as `classic`) its own static shell. That means a status strip, a right-edge dot line with hologram labels, a phone node menu, themed section headings, status chips, Chakra Petch type, red-structure color roles, and a backdrop. All remaining Classic literals move under the Cyberpunk scope, and Pixel shows 0 differences after every task.

**Architecture:** Approach C from the spec: one shared component tree. Cyberpunk-only **markup** renders only when `usePreferences().design === 'classic'`, so Pixel's DOM is unchanged. Cyberpunk-only **styling** lives under `:global(html[data-design="classic"])` in component modules, or in new scoped files `cyberpunk-font.css` and `cyberpunk-base.css`. Logic that can be pure (vocabulary, node states, scroll progress) lives in small modules tested by `node --test`. Browser behavior is tested by a dependency-free DevTools-protocol script, like the existing `scripts/qa/*.mjs`.

**Tech Stack:** React 19, TypeScript 7, Vite 8, CSS Modules, Node's built-in test runner. One new dependency: `@fontsource/chakra-petch@5.3.0`.

**Spec:** `docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md` (decisions D1–D13). Ownership rules: `docs/design/design-mode-ownership.md`.

## Global Constraints

- Stored and runtime design values stay `classic` and `pixel`; never write `cyberpunk`.
- **Pixel:** after every task, `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 <new capture>` must report **0 differences** in all 4 states. Never edit `pixel-tokens.css`, `pixel-font.css`, or any `data-design="pixel"` rule.
- Cyberpunk-only markup is rendered only when `design === 'classic'`. Never render it and hide it in Pixel.
- Cyberpunk-only styles are scoped to `html[data-design="classic"]`. In token and base files only, `html:not([data-design])` is also allowed (no-script fallback).
- Exactly one new dependency, `@fontsource/chakra-petch@5.3.0`, pinned (no `^`). Nothing else.
- CSP unchanged (`vercel.json` untouched): no inline `<style>`, no external origins, fonts self-hosted.
- **Vocabulary (exact):**
  - About → `Identity shard`
  - Projects → `Gig archive`
  - Skills → `Cyberware loadout`
  - Résumé → `Personnel shard`
  - Certifications → `Verified credentials`
  - Contact → `Secure comms`
  - Status words: `completed` → `Contract closed`, `in-progress` → `Gig active`, `planned` → `Queued by fixer`
  - Status strip tag: `CLV-04 // NETRUNNER PROFILE`
- **Color roles (D5):**
  - red `#ff304f` = structure (telemetry, keylines, grid, dot line)
  - yellow `#f5e900` = actions and "you are here"
  - cyan `#00f0ff` = hologram labels, focus ring, and "selected" only
  - never red text on a red-tinted surface
- **Motion in this phase:** only hover/focus transitions ≤ `var(--cp-duration-fast)` (140 ms), all instant under `prefers-reduced-motion: reduce`. No section animations, glitch, flicker, or blinking.
- **Accessibility:**
  - every text pair ≥ 4.5:1 (large ≥ 3:1)
  - nothing hover-only; focus ring is cyan, 3px, on an unclipped element
  - only one navigation landmark exposed per breakpoint
  - the skip link stays the first focusable element
- **Commits:** local only, Conventional Commits, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push. Never stage `.claude/`.

## Review Focus

1. **Long themed names on narrow phones.** At 320px, "VERIFIED CREDENTIALS" and "CYBERWARE LOADOUT" must wrap inside the menu and headings, never cause horizontal scroll. Test: Task 10, `cyber 320px: no horizontal overflow`.
2. **Deep link on load.** Opening `/#projects` in Cyberpunk must mark the Projects dot current immediately. Test: Task 10, `deep link marks its node current`.
3. **Switching design mid-page.** Pixel → Cyberpunk while scrolled must show the dot line with the right current node, and Cyberpunk → Pixel must remove it, with exactly one `nav` landmark exposed after each switch. Test: Task 10, `design switch keeps one exposed nav`.
4. **Focused dot near a viewport edge.** The first and last dots' hologram labels must stay fully inside the viewport when focused. Test: Task 10, `focused labels stay in viewport`.
5. **Forced colors.** Dots, the current node, and focus rings stay visible with Windows High Contrast emulation. Test: Task 10, `forced colors: dots and focus visible`.

---

## File map

| File | Responsibility | Task |
|---|---|---|
| `src/content/cyberpunk.ts` (new) | Cyberpunk vocabulary: status words, profile tag, node code | 1 |
| `src/content/sections.ts` | add `cyber` per section + `sectionCyber()` | 1 |
| `src/content/cyberpunk.test.ts` (new) | vocabulary tests | 1 |
| `src/lib/syncNodes.ts` (new) | pure dot-line logic: current node, states, progress, label | 1 |
| `src/lib/syncNodes.test.ts` (new) | logic tests | 1 |
| `src/styles/cyberpunk-font.css` (new) | Chakra Petch `@font-face` (500, 700; latin, latin-ext) | 2 |
| `docs/credits.md` | font credit | 2 |
| `src/styles/cyberpunk-tokens.css` | red roles, font token, repoint layer 2 | 3 |
| `src/styles/cyberpunk-base.css` (new) | Cyberpunk-scoped global rules: backdrop, type roles, links, visited | 3 |
| `src/styles/global.css` | import the two new style files | 2, 3 |
| `src/styles/designIsolation.test.ts` | new guards (font file, base file, red contrast, literal inventory) | 2, 3, 9 |
| `src/components/SiteHeader/SiteHeader.tsx` + `.module.css` | status strip, phone node rows, render SyncRail | 4, 6 |
| `src/components/SyncRail/SyncRail.tsx` + `.module.css` (new) | desktop dot line | 5 |
| `src/components/Section/Section.tsx` + `.module.css` | Cyberpunk kicker + two-part h2 | 7 |
| `src/components/ProjectCard/ProjectCard.tsx`, `Badge/Badge.module.css` | themed status chips | 8 |
| other component `.module.css` files, `src/App.module.css` | literal cleanup, primitives, hero recolor | 9 |
| `scripts/qa/cyberpunk-shell.mjs` (new), `scripts/qa/csp-check.mjs` (new), `package.json` | browser checks, CSP production check | 10 |
| `docs/design/design-mode-ownership.md`, `docs/validation.md` | records | 11 |

**Pixel snapshot step**, used by every task and written once here as "Run the Pixel snapshot check":
```bash
npm run qa:snapshot -- capture qa-baselines/2026-11-27-pixel-after-task-<N>
npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 qa-baselines/2026-11-27-pixel-after-task-<N>
```
Expected: 4 lines `Passed … 0 differences`. Requires the dev server (`preview_start` name `dev`, port 5173). Any difference means stop and fix before committing.

---

### Task 1: Cyberpunk vocabulary and dot-line logic

**Files:**
- Create: `src/content/cyberpunk.ts`, `src/content/cyberpunk.test.ts`, `src/lib/syncNodes.ts`, `src/lib/syncNodes.test.ts`
- Modify: `src/content/sections.ts`

**Interfaces:**
- Produces (`src/content/cyberpunk.ts`):
  - `export const CYBER_PROFILE_TAG = 'CLV-04 // NETRUNNER PROFILE'`
  - `export const cyberStatus: Record<ProjectStatus, string>`
  - `export function nodeCode(position: number): string`: 0-based → `"NODE 01"`
- Produces (`src/content/sections.ts`): each entry gains `cyber: string`; `export function sectionCyber(id: SectionId): string`
- Produces (`src/lib/syncNodes.ts`):
  - `export type NodeState = 'passed' | 'current' | 'upcoming'`
  - `export function currentNode(activeId: string | null, atTop: boolean): string | null`
  - `export function nodeStates(ids: readonly string[], current: string | null): NodeState[]`
  - `export function isAtTop(firstSectionTop: number, viewportHeight: number): boolean`
  - `export function scrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number`
  - `export function syncLabel(progress: number): string`

- [ ] **Step 1: Write the failing tests**

`src/content/cyberpunk.test.ts`:
```ts
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CYBER_PROFILE_TAG, cyberStatus, nodeCode } from './cyberpunk.ts'
import { sections, sectionCyber } from './sections.ts'

describe('Cyberpunk vocabulary', () => {
  it('names every section with the approved term', () => {
    assert.deepEqual(
      sections.map((s) => [s.id, s.cyber]),
      [['about', 'Identity shard'], ['projects', 'Gig archive'], ['skills', 'Cyberware loadout'],
       ['resume', 'Personnel shard'], ['certifications', 'Verified credentials'], ['contact', 'Secure comms']],
    )
    assert.equal(sectionCyber('projects'), 'Gig archive')
  })
  it('keeps the short plain labels as anchors', () => {
    assert.deepEqual(sections.map((s) => s.label), ['About', 'Projects', 'Skills', 'Résumé', 'Certifications', 'Contact'])
  })
  it('maps every project status to a themed word', () => {
    assert.deepEqual(cyberStatus, { completed: 'Contract closed', 'in-progress': 'Gig active', planned: 'Queued by fixer' })
  })
  it('formats node codes and the profile tag', () => {
    assert.equal(nodeCode(0), 'NODE 01')
    assert.equal(nodeCode(5), 'NODE 06')
    assert.equal(CYBER_PROFILE_TAG, 'CLV-04 // NETRUNNER PROFILE')
  })
})
```
`src/lib/syncNodes.test.ts`:
```ts
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { currentNode, isAtTop, nodeStates, scrollProgress, syncLabel } from './syncNodes.ts'

const ids = ['about', 'projects', 'skills'] as const
describe('syncNodes', () => {
  it('has no current node at the hero, even if a section was active before (D11)', () => {
    assert.equal(currentNode('contact', true), null)
    assert.equal(currentNode('projects', false), 'projects')
    assert.equal(currentNode(null, false), null)
  })
  it('marks passed, current, and upcoming nodes', () => {
    assert.deepEqual(nodeStates(ids, 'projects'), ['passed', 'current', 'upcoming'])
    assert.deepEqual(nodeStates(ids, null), ['upcoming', 'upcoming', 'upcoming'])
    assert.deepEqual(nodeStates(ids, 'unknown'), ['upcoming', 'upcoming', 'upcoming'])
  })
  it('is at the top while the first section starts below mid-screen', () => {
    assert.equal(isAtTop(500, 800), true)
    assert.equal(isAtTop(400, 800), false)
    assert.equal(isAtTop(-50, 800), false)
  })
  it('clamps scroll progress to 0..1 and survives short pages', () => {
    assert.equal(scrollProgress(0, 2000, 800), 0)
    assert.equal(scrollProgress(600, 2000, 800), 0.5)
    assert.equal(scrollProgress(5000, 2000, 800), 1)
    assert.equal(scrollProgress(0, 500, 800), 0)
  })
  it('formats the sync readout as a whole percent', () => {
    assert.equal(syncLabel(0.364), 'SYNC 36%')
    assert.equal(syncLabel(1), 'SYNC 100%')
  })
})
```

- [ ] **Step 2: Run to verify they fail.** Run `npm test`. Expected: both new files fail (modules not found, `cyber` undefined).

- [ ] **Step 3: Implement**
  - Add `cyber` to each entry of `sections` in `src/content/sections.ts`, with the values above. Add `sectionCyber`, mirroring `sectionMotif`.
  - Create `src/content/cyberpunk.ts`. It imports `ProjectStatus` from `./types.ts` and has no React import.
  - Create `src/lib/syncNodes.ts`. `isAtTop` returns `firstSectionTop > viewportHeight * 0.5`. `scrollProgress` returns 0 when `scrollHeight - viewportHeight <= 0`. `syncLabel` uses `Math.round(progress * 100)`.
  - Both modules stay import-free of the DOM so Node can test them.

- [ ] **Step 4: Run.** `npm test` → all pass (164 + new). `npm run lint` → exit 0.

- [ ] **Step 5: Commit**
```bash
git add src/content/cyberpunk.ts src/content/cyberpunk.test.ts src/content/sections.ts src/lib/syncNodes.ts src/lib/syncNodes.test.ts
git commit -m "feat(cyberpunk): add vocabulary and dot-line logic"
```

---

### Task 2: Chakra Petch font

**Files:**
- Modify: `package.json`, `package-lock.json` (via npm), `src/styles/global.css`, `docs/credits.md`, `src/styles/designIsolation.test.ts`
- Create: `src/styles/cyberpunk-font.css`

**Interfaces:**
- Produces: font family name **`"Chakra Petch UI"`**, weights 500 and 700. Task 3 points `--cp-font-display` at it.

- [ ] **Step 1: Write the failing test** (append to `designIsolation.test.ts`):
```ts
describe('cyberpunk-font.css', () => {
  it('declares only Chakra Petch UI at weights 500 and 700, self-hosted', () => {
    const css = read('cyberpunk-font.css')
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1])
    assert.ok(faces.length >= 4)
    for (const face of faces) {
      assert.match(face, /font-family:\s*"Chakra Petch UI"/)
      assert.match(face, /font-weight:\s*(500|700);/)
      assert.match(face, /font-display:\s*swap/)
      assert.doesNotMatch(face, /https?:/)
    }
  })
  it('is never used by the pixel design', () => {
    assert.doesNotMatch(read('pixel-tokens.css'), /Chakra/)
  })
})
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL (file missing).

- [ ] **Step 3: Install and declare**
  - Run `npm install --save-exact @fontsource/chakra-petch@5.3.0`. Confirm `package.json` shows `"@fontsource/chakra-petch": "5.3.0"`.
  - Create `cyberpunk-font.css` the same way as `pixel-font.css`: four `@font-face` blocks for latin and latin-ext × 500/700, with `src: url("../../node_modules/@fontsource/chakra-petch/files/<file>.woff2")` and the `unicode-range` copied from the package's `latin-500.css`, `latin-ext-500.css`, `latin-700.css`, `latin-ext-700.css`. Header comment: OFL 1.1, Cyberpunk design only.
  - Import it in `global.css` after `cyberpunk-tokens.css`.
  - Add a Fonts row to `docs/credits.md`: Chakra Petch, Cyberpunk design display text, Fontsource `@fontsource/chakra-petch` 5.3.0, upstream The Chakra Petch Project Authors (m4rc1e/Chakra-Petch), OFL 1.1, 2026-11-27.

- [ ] **Step 4: Run** `npm test` → pass; `npm run build` → pass (the woff2 files are emitted as separate assets, not `data:` URIs); Pixel snapshot check → 0 differences.

- [ ] **Step 5: Commit**
```bash
git add package.json package-lock.json src/styles/cyberpunk-font.css src/styles/global.css docs/credits.md src/styles/designIsolation.test.ts
git commit -m "build(fonts): self-host Chakra Petch for the Cyberpunk design"
```

---

### Task 3: Color roles, token repoint, and Cyberpunk base styles

**Files:**
- Modify: `src/styles/cyberpunk-tokens.css`, `src/styles/global.css`, `src/styles/designIsolation.test.ts`
- Create: `src/styles/cyberpunk-base.css`

**Interfaces:**
- Produces new tokens:
  - `--cp-structure: var(--cp-signal-red)`
  - `--cp-structure-dim: rgb(255 48 79 / 0.25)`
  - `--cp-hazard: #5a0f1c` (decorative only)
  - `--cp-font-display: "Chakra Petch UI", var(--font-sans)`
- `--cp-grid` lines retinted to `rgb(255 48 79 / 0.05)`.
- Layer-2 repoint (exact):

| Token | New value |
|---|---|
| `--color-bg` | `--cp-surface-page` |
| `--color-surface` | `--cp-surface-panel` |
| `--color-surface-muted`, `--color-band` | `--cp-surface-raised` |
| `--color-border` | `--cp-border-subtle` |
| `--color-border-strong` | `--cp-border-strong` |
| `--color-border-control` | `--cp-border-control` |
| `--color-text` | `--cp-text-primary` |
| `--color-text-muted`, `--color-slate` | `--cp-text-muted` |
| `--color-accent` | `--cp-action` |
| `--color-accent-hover` | `--cp-action-hover` |
| `--color-accent-soft` | `--cp-action-soft` |
| `--color-on-accent` | `--cp-on-action` |
| `--color-mist` | `--cp-structure` |
| `--color-ink` | `--cp-surface-panel` |
| `--color-ink-raised` | `--cp-surface-raised` |
| `--color-on-ink` | `--cp-text-primary` |
| `--color-on-ink-muted` | `--cp-text-muted` |
| `--color-on-ink-accent` | `--cp-action` |
| `--color-tag-bg` | `--cp-surface-raised` |
| `--color-tag-border` | `--cp-border-control` |
| `--color-tag-text` | `--cp-text-primary` |
| `--color-status-done-*` | text `--cp-text-muted`, bg `--cp-surface-raised` |
| `--color-status-progress-*` | text `--cp-action`, bg `--cp-action-soft` |
| `--color-status-pending-*` | text `--cp-text-muted`, bg `transparent` |
| `--glow-accent` | `rgb(245 233 0 / 0.35)` |
| `--spotlight` | `rgb(255 48 79 / 0.06)` |
| all `--gradient-*` | flat `linear-gradient(<its base color>, <its base color>)` |
| `--texture-grain*` | `none` |
| radii | `--radius-sm: 2px`, `--radius-md`/`--radius-lg`/`--radius-xl: 0`, `--radius-full: 0` |
| `--shadow-sm/md/lg` | `var(--cp-shadow-hard)` / same / `var(--cp-shadow-hard-lg)` |

- `cyberpunk-base.css`, every selector starting `html[data-design="classic"]`:
  - body backdrop: `::before` fixed, `pointer-events:none`, `--cp-grid` at size `--cp-grid-size` plus `--cp-scanlines`, `z-index:-1`
  - `h1` in `--cp-font-display` 700
  - plain links: cold white text with a red underline; hover underline yellow; `:visited` steel text with a `--cp-structure-dim` underline

- [ ] **Step 1: Write the failing tests** (extend `designIsolation.test.ts`):
  - **Contrast, structure red:** in the existing contrast test, add `'--cp-structure'` to the texts checked on all three surfaces (≥ 4.5).
  - **Required tokens:** add `'--cp-structure', '--cp-structure-dim', '--cp-hazard'` to the required list.
  - **New `describe('cyberpunk-base.css')`:** every selector matches `CYBERPUNK_SCOPE`; the file never mentions `pixel`.
  - **New test, layer 2 has no Classic teal:** inside `cyberpunk-tokens.css`, none of `#2ec4b0|#5fd3c3|#0b1615|46 196 176` remains. Use `assert.doesNotMatch`.

- [ ] **Step 2: Run** `npm test`. Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement** the token changes above and create `cyberpunk-base.css`. Import it in `global.css` after `cyberpunk-font.css`. Under `prefers-contrast: more` and `forced-colors: active`, the base file's backdrop uses the already-tokenized `none` values (no new media rules needed).

- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` → pass. Pixel snapshot check → 0 differences. Open `http://localhost:5173` with `portfolio:design=classic` and confirm in a screenshot: void background, faint red grid, yellow primary buttons, no teal anywhere in the header or hero.

- [ ] **Step 5: Commit**
```bash
git add src/styles/cyberpunk-tokens.css src/styles/cyberpunk-base.css src/styles/global.css src/styles/designIsolation.test.ts
git commit -m "feat(styles): repoint Cyberpunk tokens to red-structure roles"
```

---

### Task 4: Status strip

**Files:**
- Modify: `src/components/SiteHeader/SiteHeader.tsx`, `src/components/SiteHeader/SiteHeader.module.css`

**Interfaces:**
- Consumes: `CYBER_PROFILE_TAG` (Task 1), `usePreferences` (existing).
- Produces: CSS class `.tag` (telemetry tag) in `SiteHeader.module.css`.

- [ ] **Step 1: Implement**
  - In `SiteHeader`, read `design` from `usePreferences()`. When `design === 'classic'`, render `<span className={styles.tag} aria-hidden="true">{CYBER_PROFILE_TAG}</span>` between the brand link and the toggle. Render nothing extra in Pixel.
  - CSS under `:global(html[data-design="classic"])`:
    - `.header` is `position: static` (in flow, scrolls away) with a 1px `--cp-structure` bottom keyline; `[data-scrolled]` styles neutralized; `.progress` `display:none`.
    - `.mark` is a yellow fill with void text, `clip-path: var(--cp-clip-corner)` at 7px notch, Chakra Petch.
    - `.brandName` in `--cp-font-display` 700.
    - `.tag` is monospace, `--cp-tracking-telemetry`, uppercase, `--cp-structure`; hidden below 56rem.
    - The design button in the strip uses the ghost style (spec §5.10).
    - The skip link remains first; the toggle stays visible below 56rem.

- [ ] **Step 2: Verify**
  - `npm test`, `npm run lint`, `npm run build` → pass.
  - Pixel snapshot check → 0 differences.
  - Screenshot Cyberpunk at 1280×800 and 390×844 in the browser pane: strip shows CB mark, name, tag (desktop only), "Switch to Pixel"; it is not sticky when scrolled.

- [ ] **Step 3: Commit**
```bash
git add src/components/SiteHeader/SiteHeader.tsx src/components/SiteHeader/SiteHeader.module.css
git commit -m "feat(header): add the Cyberpunk status strip"
```

---

### Task 5: Dot line (SyncRail)

**Files:**
- Create: `src/components/SyncRail/SyncRail.tsx`, `src/components/SyncRail/SyncRail.module.css`
- Modify: `src/components/SiteHeader/SiteHeader.tsx`, `src/components/SiteHeader/SiteHeader.module.css`

**Interfaces:**
- Consumes: `sections`, `sectionCyber`, `nodeCode` (Task 1); `currentNode`, `nodeStates`, `isAtTop`, `scrollProgress`, `syncLabel` (Task 1).
- Produces: `export function SyncRail({ activeId, atTop }: { activeId: string | null; atTop: boolean }): JSX.Element | null`. It returns `null` unless `design === 'classic'`.
- Produces (SiteHeader): an `atTop` boolean state, the single source for "no current node at the hero" (D11). It is recomputed in SiteHeader's existing rAF scroll update with `isAtTop(document.getElementById(sections[0].id)!.getBoundingClientRect().top, window.innerHeight)`.
- DOM contract (Task 10 relies on these):
  - `<nav aria-label="Sections" data-sync-rail>`
  - one `<a href="#id" data-node="id" data-state="passed|current|upcoming">` per section
  - `aria-current="location"` on the current node only
  - link text: `<span>{cyber}</span> <span>({label})</span>`, giving the accessible name "Gig archive (Projects)"
  - hologram label wrapper `[data-holo]` as a **sibling** of the dot element, not a child
  - readout `<p aria-hidden="true" data-sync>` showing `syncLabel(progress)`

- [ ] **Step 1: Implement SyncRail**
  - Progress: from `scrollProgress(...)` in one rAF-throttled scroll/resize listener. Progress is written as `--sync` on the rail element via `style.setProperty`, not React state, so scrolling never re-renders. The readout text updates in the same callback via `textContent`.
  - `current = currentNode(activeId, atTop)`; states from `nodeStates(sections.map(s => s.id), current)`.
  - CSS (module, under `:global(html[data-design="classic"])`):
    - fixed, `right: var(--space-4)`, vertically centered, about 60vh tall, `z-index: var(--cp-layer-hud)`
    - shown only `@media (min-width: 56rem) and (pointer: fine)`, otherwise `display:none`
    - dots are 10px diamonds (rotated square); passed = red fill, current = yellow fill with `var(--cp-glow-action)`, upcoming = steel outline
    - track is a 2px `--cp-border-subtle` line; fill is `--cp-structure`, height `calc(var(--sync) * 100%)`
    - `[data-holo]` hidden by default; shown when the link is `:hover`, `:focus-visible`, or `[aria-current]`. It sits left of the dot, has a cyan 1px keyline with `--cp-data-soft` fill, themed name in `--cp-font-display` 700 uppercase, plain label in steel, and transitions opacity and translate over `var(--cp-duration-fast)`.
    - focus ring: `outline: var(--cp-focus-width) solid var(--cp-focus-color)` on the unrotated link wrapper
  - In `SiteHeader`, add the `atTop` state (see Interfaces), set inside the existing rAF `update()`. Render `<SyncRail activeId={activeId} atTop={atTop} />` after the header element's inner div. Pixel never reads `atTop`.
  - At ≥ 56rem in Cyberpunk, hide the header's `<nav aria-label="Main">` with `display:none` so only one nav is exposed. Below 56rem it stays the phone menu's nav.
  - Reuse `scrollProgress` in SiteHeader's existing progress update (replace the inline math; same result).

- [ ] **Step 2: Verify**
  - `npm test`, `npm run lint`, `npm run build` → pass.
  - Pixel snapshot check → 0 differences (SyncRail renders nothing in Pixel).
  - In the browser pane, with the pane visible, Cyberpunk at 1280×800:
    - Tab reaches the dots after the strip.
    - A focused dot shows its label with a cyan ring.
    - Scrolling moves the yellow dot and the red fill.
    - At the hero, no dot is current.
    - Back to top from the footer gives no current dot.

- [ ] **Step 3: Commit**
```bash
git add src/components/SyncRail src/components/SiteHeader/SiteHeader.tsx src/components/SiteHeader/SiteHeader.module.css
git commit -m "feat(nav): add the Cyberpunk dot-line navigation"
```

---

### Task 6: Phone node menu

**Files:**
- Modify: `src/components/SiteHeader/SiteHeader.tsx`, `src/components/SiteHeader/SiteHeader.module.css`

**Interfaces:**
- Consumes: `sectionCyber`, `nodeCode`, `currentNode` (Task 1); SiteHeader's `atTop` state (Task 5).

- [ ] **Step 1: Implement**
  - When `design === 'classic'`, each header nav link renders `<span aria-hidden="true" className={styles.nodeCode}>{nodeCode(i)}</span><span className={styles.nodeCyber}>{cyber}</span> <span className={styles.nodePlain}>{label}</span>` instead of the PixelIcon and label. The Contact CTA renders the same node row, with no arrow and no CTA styling (spec 5.2).
  - In Pixel, the markup is exactly as today.
  - `aria-current` in Cyberpunk uses `currentNode(activeId, atTop)`, with `atTop` from Task 5's SiteHeader state. Pixel keeps `activeId` unchanged (D11).
  - CSS below 56rem in Cyberpunk:
    - panel uses carbon surface with a red top keyline
    - each row: node code in monospace red, themed name in display font uppercase, plain label in steel
    - current row has a yellow left keyline and a soft yellow fill
    - long names wrap (`overflow-wrap:anywhere` on `.nodeCyber`)
  - Escape, focus return, and close-on-select behavior unchanged.

- [ ] **Step 2: Verify**
  - `npm test`, `npm run lint`, `npm run build` → pass.
  - Pixel snapshot check → 0 differences.
  - Browser pane, Cyberpunk at 390×844 and 320×640:
    - Menu opens with six node rows.
    - Choosing a row closes the menu and lands on the section.
    - Escape closes and focuses Menu.
    - No horizontal scroll.

- [ ] **Step 3: Commit**
```bash
git add src/components/SiteHeader/SiteHeader.tsx src/components/SiteHeader/SiteHeader.module.css
git commit -m "feat(nav): show Cyberpunk node rows in the phone menu"
```

---

### Task 7: Section framing

**Files:**
- Modify: `src/components/Section/Section.tsx`, `src/components/Section/Section.module.css`

**Interfaces:**
- Consumes: `sections`, `sectionCyber`, `nodeCode` (Task 1).
- DOM contract (Task 10): in Cyberpunk, `h2#<id>-heading` has text `"<Cyber> <Label>"`, e.g. `"Gig archive Projects"`. The kicker is `<p aria-hidden="true" data-kicker>` reading `"NODE 02 ── GIG ARCHIVE"` (uppercase by CSS).

- [ ] **Step 1: Implement**
  - When `design === 'classic'`, render the kicker and `<h2 id={headingId}><span className={styles.cyberTitle}>{cyber}</span> <span className={styles.plainTitle}>{label}</span></h2>`. `label` comes from `sections` (D9: short label, not the `title` prop).
  - Do not render `.bigIndex` or `.index` in Cyberpunk. Keep `data-reveal`, `data-companion-anchor`, and `data-companion-place` on the header element.
  - In Pixel, the markup is byte-for-byte as today.
  - CSS under Cyberpunk scope:
    - kicker: monospace red telemetry
    - `.cyberTitle`: block, `--cp-font-display` 700, `--text-3xl`, uppercase, tracking 0.02em
    - `.plainTitle`: block, `--text-lg` 500, steel
    - a 56px × 2px red keyline under the heading
    - sections separated by a 1px `--cp-structure-dim` top border with an 8px red diamond marker at the left
    - `data-tone="band"` and `"ink"` backgrounds neutralized to the page surface (no alternating bands)

- [ ] **Step 2: Verify**
  - `npm test`, `npm run lint`, `npm run build` → pass.
  - Pixel snapshot check → 0 differences.
  - Browser pane: Cyberpunk headings read "GIG ARCHIVE / Projects" and "SECURE COMMS / Contact"; heading order unchanged (`read_page` shows h1 then six h2).

- [ ] **Step 3: Commit**
```bash
git add src/components/Section/Section.tsx src/components/Section/Section.module.css
git commit -m "feat(sections): add Cyberpunk node kickers and themed headings"
```

---

### Task 8: Status chips

**Files:**
- Modify: `src/components/ProjectCard/ProjectCard.tsx`, `src/components/Badge/Badge.module.css`

**Interfaces:**
- Consumes: `cyberStatus` (Task 1), `usePreferences`.
- DOM contract (Task 10): in Cyberpunk, the status badge text is `"<Themed> · <Plain>"`, e.g. `"Contract closed · Completed"`. The themed part is in `<span data-cyber-status>`.

- [ ] **Step 1: Implement**
  - Where `ProjectCard` renders `<Badge tone={status.tone}>{status.label}</Badge>` (both places: the card cover and the case study), render `<span data-cyber-status>{cyberStatus[project.status]}</span> · {status.label}` as the children when `design === 'classic'`. Otherwise keep `status.label`.
  - Badge CSS under Cyberpunk scope: outlined, monospace, uppercase on `[data-cyber-status]` only, no radius. Tones:
    - done: steel text, `--cp-border-control` outline
    - progress: yellow text, yellow outline
    - pending: steel text, dashed outline

- [ ] **Step 2: Verify**
  - `npm test`, `npm run lint`, `npm run build` → pass.
  - Pixel snapshot check → 0 differences.
  - Browser pane: CareerTrack shows "CONTRACT CLOSED · Completed"; Pedalya shows "GIG ACTIVE · In progress".

- [ ] **Step 3: Commit**
```bash
git add src/components/ProjectCard/ProjectCard.tsx src/components/Badge/Badge.module.css
git commit -m "feat(projects): show themed status chips in Cyberpunk"
```

---

### Task 9: Primitives, hero recolor, and Classic literal cleanup

**Files:**
- Modify:
  - `src/App.module.css`
  - `src/components/ButtonLink/ButtonLink.module.css`
  - `src/components/AboutBento/AboutBento.module.css`
  - `src/components/ProjectCard/ProjectCard.module.css`
  - `src/components/ProjectCard/CaseStudy.module.css`
  - `src/components/SkillsMatrix/SkillsMatrix.module.css`
  - `src/components/CertificationList/CertificationList.module.css`
  - `src/components/Section/Section.module.css`
  - `src/components/SiteFooter/SiteFooter.module.css`
  - `src/components/SiteHeader/SiteHeader.module.css`
  - `src/styles/designIsolation.test.ts`

**Interfaces:** none new. Uses tokens from Task 3.

- [ ] **Step 1: Write the failing guard test** (in `designIsolation.test.ts`, reading module files via `new URL('../components/...', import.meta.url)` and `../App.module.css`):
```ts
const CLASSIC_LITERALS = /46 196 176|#46d3c0|#1aa391|#7ae0d2|#c9efe8|rgb\(1 121 111|rgb\(11 46 44|rgb\(17 33 31|rgb\(11 22 21|rgb\(4 32 29|rgb\(2 8 8|#f87171|#fbbf24|#34d399|176 196 222|255 255 255 \/ 0\.(08|1|14|35|4|45)\b/
it('no Classic literal remains in an unscoped component rule', () => {
  for (const file of MODULE_FILES) {
    for (const rule of rules(readModule(file))) {
      const scoped = selectors(rule.selector).every((s) => /data-design="(classic|pixel)"/.test(s))
      if (!scoped) assert.doesNotMatch(rule.body, CLASSIC_LITERALS, `${file}: ${rule.selector}`)
    }
  }
})
```
`MODULE_FILES` lists the 10 files above. Run `npm test` and expect FAIL, listing the ~32 offending rules.

- [ ] **Step 2: Clean up file by file.** For each file:
  1. Wherever an unscoped rule holds a Classic literal, either replace the literal with the equivalent token (a value Pixel overrides anyway), or move the declaration into a `:global(html[data-design="classic"])` rule. Pick whichever keeps Pixel's computed style unchanged.
  2. Add the Cyberpunk presentation for that component:
     - carbon panel with clipped corner + red top keyline for remaining cards
     - ledger rows for the certification list
     - flat surfaces, no glows except `--cp-glow-action` on primary-button hover
  3. Control states for `ButtonLink` per spec §5.10:
     - primary: yellow, hover `--cp-action-hover` + glow, pressed `--cp-action-active` + 1px down, disabled dashed
     - focus ring on an unclipped wrapper or `::after` outside the clip
     - `:focus-within` mirrors hover lift on cards
  4. **Hero (App.module.css), minimal recolor (D10):** the same layout. Remove the teal dot grid, translucent pine panels, and dashed placeholder in Cyberpunk. The name uses the display font. The status pill becomes a telemetry chip with a yellow dot. Orbit rings become thin red keylines.
  5. Run `npm test` (watch the guard's list shrink) and **the Pixel snapshot check after each file**. Fix any difference before the next file.

- [ ] **Step 3: Verify**
  - `npm test` (guard passes), `npm run lint`, `npm run build` → pass.
  - Final Pixel snapshot check → 0 differences.
  - `npm run qa:snapshot` with `QA_DESIGNS=classic` capture, inspected visually at desktop and mobile.

- [ ] **Step 4: Commit** (one commit per two or three files is fine; each must pass the snapshot):
```bash
git add <files> src/styles/designIsolation.test.ts
git commit -m "refactor(styles): move Classic literals in <components> under the Cyberpunk scope"
```

---

### Task 10: Browser QA, the Cyberpunk shell suite and production CSP check

**Files:**
- Create: `scripts/qa/cyberpunk-shell.mjs`, `scripts/qa/csp-check.mjs`
- Modify: `package.json` (scripts `qa:cyberpunk`, `qa:csp`)

**Interfaces:**
- Consumes: DOM contracts from Tasks 5, 7, 8.
- Both scripts follow `scripts/qa/companion-browser.mjs`: installed Edge/Chrome over DevTools protocol, no dependencies, print `Passed`/`Failed` per check, exit non-zero on failure.
- `csp-check.mjs` starts its own `node:http` server on `dist/` with every header from `vercel.json` (SPA fallback to `index.html`). It ports the checks from the Phase 0/1 gate run (`docs/validation.md` Run 23) and adds "Pixel visits never request a Chakra Petch file".

- [ ] **Step 1: Write `cyberpunk-shell.mjs`** with these checks (names exact). Each loads `QA_URL` (default `http://localhost:5173/`) with `portfolio:design=classic` unless stated:

| Check | Assertion |
|---|---|
| `rail: one nav exposed per breakpoint` | 1280px: `[data-sync-rail]` visible and header `nav[aria-label=Main]` `display:none`. 390px: the opposite. |
| `rail: six nodes with accessible names` | names equal `Identity shard (About)` … `Secure comms (Contact)` |
| `rail: no current node at the hero` | on load at top, no `[aria-current]` in `[data-sync-rail]` |
| `rail: scroll marks passed/current/upcoming` | after scrolling to `#skills`: states `passed,passed,current,upcoming,upcoming,upcoming` |
| `rail: Back to top clears the current node` | scroll to bottom, click footer `a[href="#top"]`, wait 1.5 s → no current |
| `focused labels stay in viewport` | Tab to the first and last dot; `[data-holo]` rect inside the viewport and opacity 1 |
| `deep link marks its node current` | load `/#projects` → projects node current |
| `design switch keeps one exposed nav` | start Pixel scrolled to Skills, click "Switch to Cyberpunk" → rail shows skills current, one exposed nav; switch back → no `[data-sync-rail]` |
| `headings: themed with short anchors` | `#projects-heading` text `Gig archive Projects`; `#contact-heading` `Secure comms Contact` |
| `chips: themed + plain` | first project badge text `Contract closed · Completed` |
| `cyber 320px: no horizontal overflow` | 320×640, menu open and closed: `scrollWidth <= clientWidth` |
| `forced colors: dots and focus visible` | emulate `forced-colors: active`; dot outlines not `none`; focused dot outline-style `solid` |
| `reduced motion: label shows instantly` | emulate reduce; focus a dot; label opacity 1 within one frame |
| `pixel: aria-current unchanged after Back to top` | Pixel, scroll to bottom, Back to top → header `aria-current` still on the last section seen (existing behavior, D11) |
| `pixel: no Cyberpunk markup` | Pixel: no `[data-sync-rail]`, `[data-kicker]`, `[data-cyber-status]` |

- [ ] **Step 2: Write `csp-check.mjs`.** Port the gate checks. Add `pixel: no Chakra Petch download` (no network request whose URL contains `chakra-petch` during a Pixel load) and `cyberpunk: Chakra Petch loads` (`document.fonts` has `Chakra Petch UI` loaded).

- [ ] **Step 3: Add npm scripts:** `"qa:cyberpunk": "node scripts/qa/cyberpunk-shell.mjs"` and `"qa:csp": "node scripts/qa/csp-check.mjs"` (the latter runs `vite build` output; document that `npm run build` must run first).

- [ ] **Step 4: Run**
  - `npm run qa:cyberpunk` (dev server running, **browser pane visible or headless**) → all Passed.
  - `npm run build && npm run qa:csp` → all Passed.
  - `npm run qa:companion` → 81 passed (Pixel companion unaffected).
  - Fix failures with `superpowers:systematic-debugging` before moving on.

- [ ] **Step 5: Commit**
```bash
git add scripts/qa/cyberpunk-shell.mjs scripts/qa/csp-check.mjs package.json
git commit -m "test(qa): add Cyberpunk shell and production CSP browser checks"
```

---

### Task 11: Final verification and records

**Files:**
- Modify: `docs/design/design-mode-ownership.md`, `docs/validation.md`
- Create: AEGIS `02-Projects/Portfolio/Updates/<date> - Cyberpunk Shell (Claude Code Handoff).md`

- [ ] **Step 1: Full verification** (use `superpowers:verification-before-completion`):
  - `npm run lint`, `npm test`, `npm run build`, Pixel snapshot check (0 differences), `npm run qa:cyberpunk`, `npm run qa:csp`, `npm run qa:companion`.
  - Manual Pixel checklist pass (8 rows; pane visible).
  - Manual Cyberpunk pass at 1280 / 390 / 320 px: keyboard-only, reduced motion, 200% zoom.

- [ ] **Step 2: Update records**
  - Ownership doc: new files and where Cyberpunk markup lives; the literal inventory table is now empty (guard test name); new QA commands.
  - `docs/validation.md`: Run 24 with exact commands and results.
  - Vault handoff via the `codex-handoff` skill: decisions D1–D13, commits, what's verified, what's next (Phase 3 gate).

- [ ] **Step 3: Commit** the repo docs: `docs(validation): record the Cyberpunk shell checks`. Ask Clive before any push.
