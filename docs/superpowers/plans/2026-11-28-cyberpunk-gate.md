# Cyberpunk Entry Gate (Phase 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Cyberpunk entry gate (holographic profile → "Dive into the net" → shard into socket → point dissolve that re-forms Clive in the hero) and rebuild the Cyberpunk hero as the matching identity card, without changing Pixel.

**Architecture:** Pure logic in small tested modules: gate rules, particle sampling, and tilt math. One `IdentityCard` component is shared by the gate and the Cyberpunk hero. A `Gate` component renders a modal `<dialog>` and, during the dive, a separate full-viewport canvas outside the dialog. Everything Cyberpunk-only renders only when `design === 'classic'`. The startup script adds a pre-paint "gate pending" cover so the page never flashes before the gate.

**Tech Stack:** React 19, TypeScript, Vite, CSS Modules, Canvas 2D, View Transitions API, Node's test runner. **No new dependency.**

**Spec:** `docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md` (decisions G1–G5, plus D3 from the shell spec).

## Global Constraints

- Pixel unchanged: after every task, `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 <capture>` → **0 differences** in all 4 states. Never edit Pixel rules or `profile.photo`.
- No new dependency, no WebGL; CSP (`vercel.json`) unchanged.
- **Session flag:** `sessionStorage['portfolio:gate-seen'] = '1'`, always through try/catch-safe helpers.
- **The gate shows only when:**
  - `design === 'classic'`
  - not seen this session
  - `location.hash` is `''`, `'#'`, `'#top'`, or `'#main'`
- **Marked seen on every exit:** dive done, skip, Esc, and "Switch to Pixel".
- **Motion values:**

  | Moment | Value |
  |---|---|
  | Materialize | ~1.2 s; `rotateY(-35deg)` → `0`; `--cp-ease-glide` |
  | Pointer tilt | max `var(--cp-tilt-max)` (6deg), fine pointer only; rAF runs only while the pointer moves, stops after 200 ms still |
  | Shard | ~0.45 s |
  | Dissolve | ~1.0 s |
  | Reform | ~0.6 s |
  | Total | ~2.1 s |
  | Reduced motion | no swing, no tilt, no canvas; ~200 ms fade |

- **Particle budget:** `min(1500, round(viewportArea / 400))`, halved when `navigator.hardwareConcurrency <= 4`.
- **Dock rule:** reform into the hero only if **≥ 50 %** of the hero identity card is in the viewport when the dive ends; otherwise dissolve in place and never change scroll.
- **Focus after exit:** back to the element focused when the gate opened (after a design switch, the design button). On a page load, `main.focus({ preventScroll: true })`.
- **Gate text:** the name is plain text (not a heading); the page keeps one `h1` (`#hero-heading`). Telemetry tag `CLV-04 // NETRUNNER PROFILE`. Buttons: "Dive into the net", "Skip intro", "Switch to Pixel".
- **Assets:** the photo is cropped to the subject plus ~8 % margin, never upscaled, and shown ≤ 320 CSS px tall. The shard and socket are original SVG.
- **Commits:** local, Conventional Commits, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push. Never stage `.claude/`.

## Review Focus

1. **Scripts blocked or a crash after the startup script ran:** the "gate pending" cover must clear on its own (≤ 3 s), so content is never hidden. Test: Task 4 `gate cover clears without React`.
2. **Reload mid-page with an empty hash:** the gate shows, and after the dive the scroll position is unchanged (no reform). Test: Task 6 `reload mid-page: dive keeps scroll`.
3. **Pressing Dive twice, or Skip during the dive:** no second canvas, no stuck overlay, focus correct. Test: Task 6 `double dive and skip mid-dive leave no overlay`.
4. **View Transitions unsupported:** the reform completes without the name morph, and the hero is visible. Test: Task 5 unit `reform falls back without View Transitions` (`supportsViewTransition` injected false) and Task 6 browser check with `document.startViewTransition` deleted.
5. **Pixel tab opened in the same session after Cyberpunk:** never shows the gate or the cover. Test: Task 6 `pixel never shows gate or cover`.

---

## File map

| File | Responsibility | Task |
|---|---|---|
| `public/identity/clive-hologram.png` (new) | Cropped cut-out photo | 1 |
| `src/content/profile.ts` | `hologram` field (Cyberpunk-only) | 1 |
| `docs/credits.md` | Photo credit | 1 |
| `src/lib/gate.ts` + test (new) | `shouldShowGate`, `shouldDock`, session flag helpers | 2 |
| `src/lib/particles.ts` + test (new) | `particleBudget`, `samplePoints` | 2 |
| `src/lib/tilt.ts` + test (new) | `pointerTilt`, `dampen` | 2 |
| `src/components/IdentityCard/` (new) | Hologram card: layers, tilt, name/role/status slots | 3 |
| `src/App.tsx`, `src/App.module.css` | Cyberpunk hero renders `IdentityCard` | 3 |
| `public/theme-init.js`, `src/lib/preferences.test.ts` | Pre-paint `data-gate="pending"` | 4 |
| `src/styles/cyberpunk-base.css` | Gate cover with 3 s self-clear | 4 |
| `src/components/Gate/` (new) | Dialog, layout, open/close rules, focus, fade exit | 4 |
| `src/components/Gate/dive.ts` + test (new) | Shard → dissolve → reform orchestration | 5 |
| `scripts/qa/cyberpunk-shell.mjs` | Gate browser checks | 6 |
| `docs/design/design-mode-ownership.md`, `docs/validation.md`, vault handoff | Records | 7 |

The Pixel snapshot check (every task) is the same as the shell plan: capture into `qa-baselines/2026-11-28-pixel-after-gate-task-<N>`, compare to `2026-11-27-pixel-before-phase1`, expect 4 × `0 differences`.

---

### Task 1: Photo asset and Cyberpunk-only content field

**Files:** Create `public/identity/clive-hologram.png`, `src/content/profile.test.ts`. Modify `src/content/profile.ts`, `src/content/types.ts` (if the profile type lives there), `docs/credits.md`.

**Interfaces:** Produces `profile.hologram: { src: string; alt: string; width: number; height: number }`.

- [ ] **Step 1: Failing test** `src/content/profile.test.ts`:
```ts
it('has a Cyberpunk-only hologram photo, separate from the Pixel photo', () => {
  assert.equal(profile.photo.src, '/profile.jpg')                   // Pixel unchanged
  assert.ok(profile.hologram.src.length > 0)
  assert.ok(profile.hologram.height <= 360 && profile.hologram.width < profile.hologram.height)
  assert.match(profile.hologram.alt, /turtleneck|sweater/i)
})
```
- [ ] **Step 2: Run** `npm test` → FAIL (`hologram` undefined).
- [ ] **Step 3: Crop and add the asset.**
  - Crop the scratchpad source (`assets/clive-cutout.png`, subject box x=147, y=260, w=219, h=316) with ~8 % margin, using headless Edge canvas (`scripts/qa/cdp.mjs` `launch()` + `toDataURL('image/png')`).
  - Write the result to `public/identity/clive-hologram.png`, with `src: '/identity/clive-hologram.png'` (like `/profile.jpg`). Don't scale up.
  - Deviation from spec §5.6's example path (`src/assets/…`): `profile.ts` must stay importable by `node --test`, which can't import a PNG module.
  - Alt text: `'Clive Owen S. Benito smiling, in a white turtleneck and glasses'`. Record the real `width`/`height` of the crop.
  - Credit row: "Clive's own photo, cut out by Clive; Cyberpunk gate and hero".
- [ ] **Step 4: Run** `npm test` → PASS; lint; build; Pixel snapshot → 0.
- [ ] **Step 5: Commit** `feat(content): add the Cyberpunk hologram photo`

### Task 2: Gate rules, particle sampler, tilt math (pure)

**Files:** Create `src/lib/gate.ts`, `src/lib/gate.test.ts`, `src/lib/particles.ts`, `src/lib/particles.test.ts`, `src/lib/tilt.ts`, `src/lib/tilt.test.ts`.

**Interfaces (produces):**
- `GATE_KEY = 'portfolio:gate-seen'`
- `shouldShowGate(input: { design: DesignMode; seen: boolean; hash: string }): boolean`
- `shouldDock(rect: { top: number; height: number }, viewportHeight: number): boolean`: visible fraction ≥ 0.5
- `readGateSeen(storage: StorageLike | null): boolean`, `markGateSeen(storage: StorageLike | null): void`, `getSessionStorage(): StorageLike | null`
- `particleBudget(viewportArea: number, cores: number | undefined): number`
- `samplePoints(alpha: ArrayLike<number>, width: number, height: number, budget: number, seed: number): Array<{ x: number; y: number }>`: only pixels with alpha ≥ 128, at most `budget`, deterministic for a seed (mulberry32)
- `pointerTilt(px: number, py: number, rect: { left: number; top: number; width: number; height: number }, max: number): { rx: number; ry: number }`: clamped to ±max
- `dampen(current: number, target: number, factor: number): number`: `current + (target - current) * factor`

- [ ] **Step 1: Failing tests** (names and asserts):
  - `shouldShowGate`:
    - `{classic, unseen, ''}` → true
    - `'#'`, `'#top'`, `'#main'` → true
    - `'#projects'` → false
    - seen → false
    - pixel → false
  - `shouldDock`:
    - `{top:0,height:400}`, vh 800 → true
    - `{top:-250,height:400}` → false (37.5 %)
    - `{top:700,height:400}` → false (25 %)
  - Session flag:
    - round-trip with a memory storage
    - `null` storage → `readGateSeen` false, `markGateSeen` doesn't throw
    - throwing storage → same
  - `particleBudget`:
    - `(1280*800, 8)` → 1500
    - `(390*844, 8)` → 823
    - `(1280*800, 4)` → 750
    - `(1280*800, undefined)` → 1500
  - `samplePoints`:
    - a 4×4 alpha with 4 opaque pixels → ≤ 4 points, all on opaque pixels
    - budget 2 → length 2
    - same seed → identical output
    - all-transparent → `[]`
  - `pointerTilt`:
    - center → `{0,0}`
    - far corner → ±max exactly
    - outside the rect → clamped
  - `dampen(0, 10, 0.2)` → 2
- [ ] **Step 2: Run** → FAIL (modules missing).
- [ ] **Step 3: Implement.** No DOM access except `getSessionStorage` (try/catch around `window.sessionStorage`). Reuse `StorageLike`, `readValue`, `writeValue` from `preferences.ts`.
- [ ] **Step 4: Run** `npm test` → PASS; lint.
- [ ] **Step 5: Commit** `feat(cyberpunk): add gate rules, particle sampling, and tilt math`

### Task 3: IdentityCard and the Cyberpunk hero

**Files:** Create `src/components/IdentityCard/IdentityCard.tsx`, `IdentityCard.module.css`, `usePointerTilt.ts`. Modify `src/App.tsx`, `src/App.module.css`.

**Interfaces:**
- Produces `IdentityCard({ variant: 'gate' | 'hero', name: ReactNode, children?: ReactNode, materialize?: boolean, portraitRef?: Ref<HTMLDivElement> })`:
  - renders the portrait stack (glow, wireframe, `<img>` from `profile.hologram` with explicit width/height, scanlines, floor light)
  - then a name block: `name`, `profile.title`, the "Open to internships" chip, then `children`
  - `data-identity-portrait` on the portrait wrapper, `data-identity-name` on the name block
- Produces `usePointerTilt(ref)`: applies `--tilt-x` / `--tilt-y` via `style.setProperty` using `pointerTilt` + `dampen`. Fine pointer only; no-op under reduced motion; the rAF loop stops 200 ms after the last move.

- [ ] **Step 1: Implement IdentityCard and the hook.**
  - Portrait layers are `aria-hidden` except the `<img>`, whose `alt` is `profile.hologram.alt`.
  - The photo is cyan-tinted via a CSS filter/blend, opacity 0.85, max-height 320px (45vh on phones).
  - `materialize` adds the swing-in keyframes (`rotateY(-35deg)` → 0, ~1.2 s, `--cp-ease-glide`); under reduced motion it's instant.
- [ ] **Step 2: Cyberpunk hero.**
  - In `App.tsx`, when `design === 'classic'`, the hero section renders `<IdentityCard variant="hero" name={<KineticName id="hero-heading" … />}>`. Children: headline paragraph + existing CTA buttons.
  - Keep the `#top` section, the `aria-labelledby="hero-heading"`, and the companion anchors.
  - Pixel renders today's markup exactly (conditional render).
  - Phase 2's hero recolor rules for removed Cyberpunk elements can go.
- [ ] **Step 3: Verify.**
  - `npm test`, lint, build pass.
  - Pixel snapshot → 0.
  - `npm run qa:cyberpunk` → all pass.
  - Headless capture `QA_DESIGNS=classic` at 1280 and 390 shows the card. The name stays the single `h1`. The headline and both CTAs are present.
- [ ] **Step 4: Commit** `feat(hero): rebuild the Cyberpunk hero as the identity card`

### Task 4: Gate shell (no dive yet): open rules, dialog, focus, fade exit, pre-paint cover

**Files:**
- Create: `src/components/Gate/Gate.tsx`, `Gate.module.css`
- Modify: `src/App.tsx` (render `<Gate />`), `public/theme-init.js`, `src/lib/preferences.test.ts`, `src/styles/cyberpunk-base.css`

**Interfaces:**
- Consumes: `shouldShowGate`, `readGateSeen`, `markGateSeen`, `getSessionStorage` (Task 2); `IdentityCard` (Task 3).
- Produces: `Gate()`, rendered once in `App`. It exposes `closeGate(reason: 'dive' | 'skip' | 'pixel')` internally.
- `data-gate` lifecycle on `<html>`:
  - `"pending"` is set by `theme-init.js`
  - `"open"` while the dialog is shown
  - removed on close

- [ ] **Step 1: Failing tests** (`preferences.test.ts`, which runs the real `theme-init.js` via the existing `runInit` helper, extended to pass a fake `sessionStorage` and `location.hash`):
  - `classic`, unseen, hash `''` → `data-gate` = `pending`
  - seen → no `data-gate`
  - `#projects` → none
  - pixel → none
  - `sessionStorage` throwing → `pending` (shows once)
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - `theme-init.js` sets `data-gate="pending"` under the rule above, in try/catch.
  - `cyberpunk-base.css`: `html[data-gate="pending"] body::after` is a fixed void cover (`z-index` above content) with `animation: gate-cover-release 0s 3s forwards` (sets `visibility: hidden`), so it self-clears. Also `html[data-gate="open"] body::after { content: none }`.
  - **Gate** shows in two cases:
    - **on mount:** if the `pending` flag is set and `shouldShowGate`, call `showModal()` and set `data-gate="open"`
    - **after a design switch:** effect on `design` changing to `classic` (not on mount) and `shouldShowGate` → open, recording `document.activeElement` as the return target
  - **Content:**
    - header: tag + "Switch to Pixel" (calls `setDesign('pixel')`, closes with reason `'pixel'`)
    - `IdentityCard variant="gate" materialize` (name as plain text)
    - socket placeholder (decorative, `aria-hidden`)
    - "Dive into the net" (initial focus), "Skip intro"
  - **Esc** (`cancel` event, `preventDefault`) and Skip → close `'skip'`. **Dive** → for now, close `'dive'` with the 200 ms fade. Task 5 replaces it with the full sequence.
  - **Close:** `markGateSeen`, fade, `dialog.close()`, remove `data-gate`, restore focus (target, or `main.focus({ preventScroll: true })`).
  - `aria-labelledby` the name element; `aria-describedby` the role.
- [ ] **Step 4: Verify.**
  - `npm test` → PASS; lint; build; Pixel snapshot → 0.
  - **Browser pane** (visible): Cyberpunk load shows the gate, no flash; Esc closes; reload in the same tab → no gate; new tab → gate.
  - Add QA check `gate cover clears without React`: navigate with scripts disabled after setting the flag via the init script, wait 3.5 s, assert the cover's computed visibility is `hidden`.
- [ ] **Step 5: Commit** `feat(gate): add the Cyberpunk entry gate with skip and focus rules`

### Task 5: The dive: shard, dissolve, reform

**Files:** Create `src/components/Gate/dive.ts`, `src/components/Gate/dive.test.ts`, `src/components/Gate/Shard.tsx`. Modify `Gate.tsx`, `Gate.module.css`.

**Interfaces:**
- `runDive(opts: { portrait: HTMLImageElement; heroPortrait: HTMLElement | null; nameFrom: HTMLElement; nameTo: HTMLElement | null; reducedMotion: boolean; supportsViewTransition: boolean; signal: AbortSignal; close: () => void }): Promise<'reformed' | 'dissolved' | 'faded' | 'aborted'>`
- `planDive(reducedMotion: boolean, canDock: boolean, hasCanvas: boolean): Array<'shard' | 'dissolve' | 'reform' | 'fade'>`: pure and tested

- [ ] **Step 1: Failing tests** (`dive.test.ts`, pure `planDive`):
  - motion + dock + canvas → `['shard','dissolve','reform']`
  - motion, no dock → `['shard','dissolve']`
  - no canvas → `['fade']`
  - reduced motion → `['fade']`
  - `reform falls back without View Transitions`: the sequence is unchanged; `runDive` uses a non-transition DOM swap when `supportsViewTransition` is false. Test the exported helper `nameSwapMode(supportsViewTransition)` → `'morph' | 'swap'`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - **Shard:** original SVG (angular yellow chip, red contacts) that animates from the Dive button to the socket (~0.45 s); the socket outline turns cyan.
  - **Dissolve:**
    1. create a fixed full-viewport `<canvas aria-hidden="true">` appended to `document.body` (outside the dialog)
    2. draw the gate `<img>` to an offscreen canvas at its on-screen rect and `getImageData`
    3. `samplePoints(alpha, w, h, particleBudget(...), seed)`, then map to viewport coordinates
    4. hide the gate portrait, then close the dialog backdrop with an opacity fade
    5. run ~1.0 s of scatter plus sideways drift
  - **Reform** (when `shouldDock(heroCardRect, innerHeight)`):
    - points tween into `heroPortrait`'s rect (~0.6 s) while the hero portrait fades in
    - the name block uses `document.startViewTransition` with `view-transition-name: identity-name` on `nameFrom` → `nameTo`; the gate copy is removed inside the callback (`flushSync`)
    - without View Transitions: swap with no morph
  - **Otherwise:** points fade in place (~0.3 s).
  - **Cleanup:** remove the canvas, `close()`.
  - **Abort** (Skip/Esc mid-dive) stops rAF, removes the canvas, closes at once.
  - **Dive button:** `disabled` after the first press (no double run).
- [ ] **Step 4: Verify.** `npm test`, lint, build, Pixel snapshot → 0. Browser pane (visible): watch the full sequence at 1280 and 390; reduced motion → fade only.
- [ ] **Step 5: Commit** `feat(gate): add the shard, point dissolve, and hero reform`

### Task 6: Browser checks for the gate

**Files:** Modify `scripts/qa/cyberpunk-shell.mjs`; `scripts/qa/csp-check.mjs` (add a dive pass).

- [ ] **Step 1: Add checks** (headless; each starts with a cleared `sessionStorage`):

  | Check | Assertion |
  |---|---|
  | `gate shows once per session` | load Cyberpunk → `dialog[open]` with "Dive into the net" focused; reload → no gate |
  | `gate skipped for section links and in pixel` | `/#projects` → none; Pixel → none |
  | `pixel never shows gate or cover` | Pixel with an unseen session: no `data-gate`, no dialog |
  | `esc and skip close and mark seen` | Esc closes; flag `'1'`; focus on `main`, `scrollY` unchanged |
  | `switch to pixel from the gate` | design `pixel`, flag set, no dialog |
  | `dive reforms in the hero` | at the top: after ~2.5 s, no dialog, no canvas, hero portrait opacity 1, focus on main |
  | `reload mid-page: dive keeps scroll` | scroll to Skills, reload, dive → `scrollY` within 2 px of before; no reform |
  | `switching mid-page opens the gate and keeps scroll` | Pixel at Skills → Switch to Cyberpunk → gate; Skip → `scrollY` kept, focus on the design button |
  | `double dive and skip mid-dive leave no overlay` | press Dive twice, then Esc at 0.5 s → no canvas, no dialog, no `data-gate` |
  | `reduced motion: gate fades, no canvas` | no `<canvas>` ever appears (MutationObserver) |
  | `no view transitions: reform still completes` | delete `document.startViewTransition` before the dive; hero visible after |
  | `gate cover clears without React` | (from Task 4) |
  | `gate: no layout shift` | `PerformanceObserver` layout-shift sum after close < 0.01 |

  `csp-check.mjs`: add "Cyberpunk dive: 0 CSP violations, 0 console errors".
- [ ] **Step 2: Run** `npm run qa:cyberpunk`, `npm run build && npm run qa:csp`, `npm run qa:companion`. All pass; fix failures with `superpowers:systematic-debugging`.
- [ ] **Step 3: Commit** `test(qa): add browser checks for the Cyberpunk gate`

### Task 7: Final verification and records

- [ ] **Full run:** lint, test, build, Pixel snapshot (0), the Pixel hover comparison (scratch method from Phase 2; 0 differ), `qa:cyberpunk`, `qa:csp`, `qa:companion`.
- [ ] **Manual (pane visible):** the full sequence at desktop and phone sizes, keyboard-only, with reduced motion.
- [ ] **Final whole-branch review** (fresh reviewer, most capable model), then one test-first fix pass.
- [ ] **Records:**
  - ownership doc: gate and identity card ownership
  - `docs/validation.md` Run 25
  - vault handoff via `codex-handoff`
- [ ] **Commit** `docs(validation): record the Cyberpunk gate checks`. Ask Clive before any push.

---

# Refinement: neural insertion and handoff (Tasks 8–12)

**Spec:** §8 of `docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md` (approved by Clive 2026-11-28; R1–R6 are his decisions, §8.5 are Claude Code's calls). Global Constraints above still apply: Pixel unchanged (snapshot 0 differences after every task), no new dependency, CSP unchanged, reduced motion respected, local commits only.

## Refinement Review Focus

1. **Skip or Esc during the handoff or landing:** if a stop lands after the hero lines were hidden, the hero must still end fully visible with no leftover copies. Test: Task 11 `skip at every stage leaves nothing behind`.
2. **Fonts not loaded when measuring:** Chakra Petch may still be loading, so the handoff could aim at a stale rect. `runDive` awaits `document.fonts.ready` (bounded) before measuring. Test: Task 11 `handoff lands on the hero lines` (within 2 px).
3. **Hero name wraps on phones** ("Clive Owen / S. Benito") while the gate name is one line: the text scale comes from the font-size ratio, and lines align center to center. Test: Task 11 frame capture at 390 px, plus `handoff lands` at 390 px.
4. **`@property` unsupported:** the opening appears at once instead of growing; nothing else changes. Covered by the fallback rule, not tested.
5. **Hidden tab:** every beat has a timer backup. Test: Task 11 `hidden-tab dive still completes` (timers only, no animation frames).

### Task 8: Choreography math (pure)

**Files:** Create `src/components/Gate/choreography.ts`, `choreography.test.ts`. Modify `dive.ts` (`planDive`), `dive.test.ts`.

**Produces:**
- `shardPath(port: Rect, socket: Rect, shard: { width: number; height: number }): { eject: Point; align: Point; seated: Point }`. Each point is the shard's top-left:
  - `eject` is 18 px above the port
  - `align` is centered on the socket, with the shard's bottom 8 px above the socket's top
  - `seated` puts the shard's bottom edge 6 px inside the socket's top
- `handoffDelta(from: Rect, to: Rect, scale: number): { dx: number; dy: number; scale: number }`: center to center.
- `textScale(fromFontPx: number, toFontPx: number): number`.
- `apertureRadius(cx: number, cy: number, vw: number, vh: number): number`: the distance to the farthest corner.
- `scrambleText(text: string, seed: number, progress: number): string`:
  - same length as `text`, with spaces kept
  - `progress >= 1` returns `text`
  - characters lock left to right as progress grows
- `planDive(reducedMotion, canDock, hasCanvas)` returns:
  - `['eject','align','insert','pulse','dissolve','handoff','landing']` when docking
  - `['eject','align','insert','pulse','dissolve','release']` mid-page
  - `['fade']` under reduced motion or without a canvas
- `nameSwapMode` is removed.

**Steps:** write the failing tests (exact values from the definitions above) → run, FAIL → implement → PASS → commit `feat(gate): add the insertion and handoff choreography math`.

### Task 9: Gate layout, CTA hierarchy, gate name typography

**Files:** Modify `Gate.tsx`, `Gate.module.css`, `Shard.tsx`; `scripts/qa/cyberpunk-shell.mjs`.

- **Dive:**
  - about 64 px tall, type around `--text-lg`
  - `width: min(100%, 22rem)`
  - yellow glow
  - holds the `Shard` in a `.port` on its left (replacing the diamond)
- **Actions:** a column, with Skip intro under Dive: `--text-xs`, muted, `min-height` and `min-width` of 44 px.
- **Socket:** stays between the card and the actions, with a keyed notch matching the shard's cut corner.
- **Gate name:** same font and case as the hero `h1` (Mixed Case, display font), at a smaller size.
- **QA (RED first):** `gate CTA hierarchy`:
  - Dive comes before Skip in DOM order
  - Skip's top ≥ Dive's bottom
  - centers aligned within 2 px
  - Dive height ≥ 56
  - Skip box ≥ 44×44
  - Skip font-size < Dive font-size
  - initial focus on Dive
  - Tab order: Dive → Skip → Switch to Pixel
- **Commit:** `feat(gate): make Dive the primary action and match the hero name`

### Task 10: Text reconstruction

**Files:** Create `src/components/IdentityCard/reconstruct.ts`. Modify `IdentityCard.tsx` (gate arrival), `IdentityCard.module.css` (remove the `identity-text` fade); QA.

**Produces:** `reconstruct(lines: HTMLElement[], opts: { signal: AbortSignal; stagger?: number; scramble?: (el: HTMLElement) => boolean; host?: HTMLElement }): Promise<void>`.

For each line:
1. Hold the real element at `opacity: 0`.
2. Add 3 `aria-hidden` band copies, `position: fixed` at its rect, inside `host` (default `document.body`; the gate passes its dialog). Each copies the line's computed font and color, is clipped to one band, and is offset sideways.
3. Scramble the copies' text nodes with `scrambleText` for about 150 ms (skipped for lines where `scramble` returns false).
4. Snap the bands into alignment.
5. Restore the real element's opacity and remove the copies.

On abort or end, everything is removed and the real elements are restored. Under reduced motion it's a no-op. `.visually-hidden` content is dropped from copies.

The gate's arrival calls it on name, role, and status after the swing starts (about a 500 ms delay), holding them hidden from the first frame (layout effect).

**QA (RED first):**
- `reconstruction never rewrites real text`: a MutationObserver on the real lines sees 0 text mutations, and every copy is `aria-hidden`.
- `reconstruction settles`: after 1.5 s there are no copies and the lines are at opacity 1.

**Commit:** `feat(identity): reconstruct text in scan bands instead of fading`

### Task 11: The insertion and handoff sequence

**Files:** Rewrite `src/components/Gate/dive.ts`. Modify `Gate.tsx`, `Gate.module.css`, `src/styles/cyberpunk-base.css` (remove the `data-dive` View Transition rules), `Shard.tsx`; QA (both suites).

**Stages:** `dialog.dataset.stage` follows the names in §8.5.

**Beats** (§8.2, using the Task 8 helpers):
1. The shard moves along `shardPath` with decelerating keyframes and a 1 px overshoot lock.
2. The contacts flash.
3. Traces run up the card: an `aria-hidden` SVG polyline from the socket's ends up the card's sides to the frame's bottom corners, animated by stroke.
4. The brackets light bottom to top, and a scan sweeps down the portrait.
5. The dissolve runs (existing scatter).
6. The veil opens (`--gate-aperture`).
7. Handoff:
   - the gate portrait wrapper (frame visible, photo hidden) and the name, role, and status move by `handoffDelta`
   - the name scales by `textScale`
   - the points blend from scatter into the hero image rect
8. Landing:
   - the hero portrait scans in
   - `reconstruct` runs on the hero lines, then the headline and actions (no scramble on actions)
   - `close()` runs once the gate copies sit on the hero lines

**Mechanics:**
- Await `document.fonts.ready`, bounded at 300 ms, before measuring.
- One list of undo functions, run on every exit.
- Keep the timer backups.
- Remove the `supportsViewTransition` option, the View Transition code, and `data-dive`.

**QA (RED first; each starts unseen):**
- `shard aligns before inserting`: at the stage change to `insert`, the shard's center x is within 1 px of the socket's center x and its bottom is above the socket's top.
- `insertion completes before the dissolve`: the stage order is exactly eject, align, insert, locked, pulse, dissolve, handoff, landing.
- `handoff lands on the hero lines`: at `landing`, the gate name's center is within 2 px of the hero `h1`'s center (1280 and 390).
- `no blank frame between gate and hero`: every animation frame from Dive to completion shows visible identity text (a gate line, a copy, or a hero line).
- `skip at every stage leaves nothing behind`: for each stage, Esc on reaching it leaves:
  - no dialog, canvas, SVG trace, or `[data-reconstruct]`
  - no `data-gate`, `data-stage`, or `data-dive` on `<html>`
  - no inline `opacity`, `transform`, `clip-path`, or `view-transition-name` on hero parts
  - the hero visible and focus correct
- `dive leaves nothing behind`: the same checks after completion.
- `hidden-tab dive still completes`: with the page's rAF stubbed to never fire, Dive is pressed, and the gate closes within 5 s with no leftovers.
- The existing View Transition checks become `reform completes in every browser` (with `startViewTransition` deleted, same result).

**Frame captures** (scratch script, not committed): 1280×800 and 390×844 at each stage, reviewed visually.

**Commit:** `feat(gate): add the neural insertion and handoff sequence`

### Task 12: Final verification and records

**Full run:**
- lint, `tsc -b`, `npm test`, build
- Pixel snapshot (0 differences) and hover comparison (0 differ)
- `qa:cyberpunk`, `qa:csp` (including the motion dive), `qa:companion`
- keyboard-only, reduced motion, frame captures

**Review:** a fresh whole-branch review of the refinement on Opus, then one test-first fix pass.

**Records:**
- `docs/validation.md` Run 26
- the ownership doc's gate section updated (stages, veil, reconstruction, no View Transitions)
- a new dated vault handoff, with Clive's decisions kept apart from Claude Code's calls

**Commit:** `docs(validation): record the Phase 3 gate refinement`. No push without Clive's OK.

---

# Second refinement: realistic shard and a visible first load (Tasks 13–16)

**Spec:** §9 (approved by Clive 2026-11-28; S1–S5 and A1–A2 are his, §9.3 are Claude Code's calls). Global Constraints still apply. `cybercore-css` in package.json is Clive's reference package: never import it, and never stage it.

### Task 13: Readiness-gated, slower arrival

**Files:** Create `src/lib/settle.ts`, `settle.test.ts`. Modify `Gate.tsx`, `Gate.module.css`, `IdentityCard.tsx`, `IdentityCard.module.css`; QA.

**Produces:**
- `settleWithin(promises: Promise<unknown>[], ms: number): Promise<'ready' | 'timeout'>`. It never rejects; a rejected promise counts as settled.
- The gate is `data-booting` until ready. A boot line shows while booting. `IdentityCard materialize` becomes true at ready. IdentityCard takes a `textDelay` prop, so the reconstruction starts once the portrait has landed.

**Tests (RED first):**
- Unit `settleWithin`:
  - `'ready'` when all settle in time
  - `'timeout'` when one never settles
  - a rejection still counts as settled
- QA `arrival waits for the photo`: cold, throttled load; the swing starts at or after the photo is ready.
- QA `boot line shows until ready`: visible while booting, hidden after.
- QA `arrival is slow enough to see`: the swing lasts ≥ 1.5 s, and the text starts ≥ 1.2 s after the swing.

**Commit:** `feat(gate): wait for the photo and font, then arrive slower`

### Task 14: Shard, port, and Dive port visuals

**Files:** `Shard.tsx` (new geometry), `Gate.tsx` (the jack replaces the socket span; the shard lies rotated in the Dive port), `Gate.module.css`.

- **Shard:** viewBox 0 0 28 72, rendered 20×51.
  - smoked glass with a keyed corner
  - carbon cap with a yellow index stripe
  - a cyan core (`data-shard-core`)
  - brass contacts (`data-shard-contacts`)
- **Jack:**
  - a plate
  - a keyed slot (`data-gate-slot`)
  - a bezel lip
  - a light (`data-gate-light`)
  - guide ticks (`data-gate-guides`)
  - a readout (`data-gate-readout`, `aria-hidden`)
  - `data-state` set to `idle | seating | locked | reading`, coloring the light red, amber, cyan, cyan
- **QA (RED first):** `jack has a keyed slot and status light` (the elements exist; the idle light is red).

**Commit:** `feat(gate): redesign the shard and port`

### Task 15: Physical insertion and read beat

**Files:** `choreography.ts` (+ tests), `dive.ts`; QA.

- **`shardPath(port, slot, shard)`** returns `{ eject, align, detent, seated, depth }`:
  - `depth = round(0.6 * shard.height)`
  - `align` puts the shard's bottom 10 px above the slot's top, centered on the slot
  - `detent` is at 40% of `depth`
  - `seated` is at `depth`
- **Beats:**
  1. **eject:** lift, still rotated −90°.
  2. **align:** rotate upright over the slot; the guides light.
  3. **insert:** to the detent, a 90 ms pause, then seated + 1 px, then lock. `clip-path: inset(0 0 Npx 0)` is animated with the movement.
  4. **locked:** contact sparks; the light goes cyan.
  5. **read:** the core fills; the readout types "SHARD ACCEPTED // IDENTITY".
  6. **pulse** and the rest follow as before.
- **QA (RED first):**
  - stage order now includes `read`
  - `shard turns upright to the key before inserting`: rotation 0 at `insert`
  - `shard goes into the port`: at `locked`, the flight's clipped bottom is ≥ 50% of its height
  - `read beat types the readout`: the final text is right, and it's `aria-hidden`
  - all existing leftover and Esc-at-every-stage checks cover the new beat

**Commit:** `feat(gate): insert the shard into the port and read it`

### Task 16: Verification and records

- **Full run:**
  - lint, tsc, unit, build
  - Pixel snapshot (0 differences) and hover comparison (0)
  - `qa:cyberpunk`, `qa:csp`, `qa:companion`
  - cold-load frame captures (normal and throttled)
  - insertion frame captures (1280 and 390)
  - keyboard and reduced motion
- **Review:** a fresh review on Opus, then one test-first fix pass.
- **Records:**
  - `docs/validation.md`: Run 26 corrected, Run 27 added
  - the ownership doc updated
  - the Run 26 vault note corrected, and a new dated note for this round
- **Commit:** `docs(validation): record the shard and first-load refinement`

### Task 15 (revised by §9.4): 3D neck-port insertion with zoom

The previous Task 14 card-port checks and Task 15 beats are replaced.

**Files:**
- New: `src/components/Gate/Shard3D.tsx`
- Changed: `Shard.tsx` (becomes the front-face art), `IdentityCard.tsx` (the neck port, gate variant only), `Gate.tsx` (the card jack removed), `Gate.module.css`, `IdentityCard.module.css`, `dive.ts`, `choreography.ts` (+ tests), and QA.

**Changes:**
- `shardPath` becomes `neckInsertPath(start, port, shard)`:
  - `align` is level with the port, with the contact edge 10 px short of the rim
  - `detent` is at 40% of `depth`; `depth` is 65% of the shard's length
  - all points are in stage-local coordinates
- `portPoint(photoRect)` returns photo fraction (0.35, 0.36) to px.

**QA (RED first):**
- `neck port opens on the hologram`: hidden before Dive, shown at align
- `shard lies level with the port before inserting`: its box is wider than tall, and its center y is within 3 px of the port's
- `zoom pushes in for the insertion and returns before the dissolve`: stage scale ≥ 1.8 at insert, 1 at dissolve
- `shard goes into the neck`: at locked, the clip wrapper is active and the shard reaches past the rim by ≥ 50% of its length
- `read beat types the readout`
- stage order includes `read`
- every existing leftover check, Esc at every beat, hidden tab, reduced motion, and the forced-colors check still pass

**Commit:** `feat(gate): slot a 3D shard into the hologram's neck port`

### Task 17 (§9.5): the side port on the card

The neck port is replaced; the insertion beats stay.

**Files:** `IdentityCard.tsx` and `.module.css` (the neck port becomes a side port: an anchor at the slot mouth on the frame's left edge, with a housing, slot, light, stripe, guides, and readout), `choreography.ts` (+ tests), `dive.ts`, QA.

**Interfaces:**
- `portInsertPath(start, port, shard)`: `neckInsertPath` renamed, same values. `portPoint` and `PORT_AT` are removed (unused).
- `cameraFor(port: Point, view: {width, height}, need: {left, right}, maxZoom): {zoom, tx, ty}`, with a margin of 12 px a side:
  - `zoom = clamp(1, maxZoom, (width − 24) / (left + right))`
  - the screen x of the port is `12 + left·zoom + (width − 24 − (left + right)·zoom) / 2`, and its screen y is `height / 2`
  - `tx` and `ty` move the port there (the stage's origin stays at the port)

**Tests (RED first):**
- unit: `cameraFor` caps at maxZoom on a wide view; fits the span on a narrow view; centers the span; puts the port at mid-height
- QA:
  - `side port juts out of the card, folded at rest`: the anchor is left of the photo, the state is idle, and the housing is folded
  - `camera keeps the shard and readout on screen (1280 and 390)`: the shard's box is inside the viewport at insert, and the readout's at pulse
  - `shard goes into the card port`: replaces the neck check
  - every earlier check still passes

**Commit:** `feat(gate): slot the shard into a side port on the card`

### Task 18 (§9.6): a smaller shard in a real slot

**Files:**
- `Shard.module.css` (size variables)
- `Gate.module.css` (Dive-button port size, portrait raised during a dive)
- `IdentityCard.tsx` and `.module.css` (the 3D housing world: front, top, bottom, end plate around the slit, lip, key, throat, screws, light)
- `dive.ts`:
  - `SHARD_W` 24, `SHARD_L` 60, `ZOOM` 1.8
  - the flight lives in the port world
  - DOMMatrix conversion; the frame rotation runs from screen-flat to the world angle
  - no clip wrapper
- QA

**Tests (RED first, `qa:cyberpunk`):**
- `shard is a 3D object lying in the Dive port`: it also asserts the shard measures 24 × 60
- `slit is cut to the shard`: the slot opening is the shard's width + 2 (26 px)
- `flight starts over the Dive button`: at eject, the flight's center is within 4 px of where the button's shard was
- `shard goes into the card port (1280 and 390)`: the flight is inside the port's world (no clip), and it reaches ≥ 50% of its length past the slit
- `zoom pushes in …`: the insert scale is between 1.6 and 1.8
- every earlier check still passes

**Commit:** `feat(gate): seat a smaller shard in a machined slot`
