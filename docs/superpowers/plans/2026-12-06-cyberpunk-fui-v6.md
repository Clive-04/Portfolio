# Cyberpunk FUI v6 Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the approved v6 FUI direction into the Cyberpunk design: chamfered geometry, glitch section arrivals on native scroll, an upgraded tracker, a 5-panel hologram archive with a pipeline, better credential and personnel motion, a CLI contact console, and tighter copy.

**Architecture:**
- All work is Cyberpunk-only, under `CyberpunkPage` and `html[data-design="classic"]`.
- Decisions that can be tested live as pure functions in `src/lib`, tested with `node:test`; components stay thin.
- It reuses `useSectionSync`, `sectionStack`, `useEntrance`, `decode`, `particles`, `conduits` and `cpHooks`.
- Content changes are additive optional fields in `src/content`.

**Tech Stack:** React 19, TypeScript, Vite, CSS Modules, `node:test` (`npm test`), CDP QA (`scripts/qa/cyberpunk-shell.mjs --only <groups>`).

**Spec:** `docs/superpowers/specs/2026-12-06-cyberpunk-fui-v6-design.md`. It replaces Tasks 20 and 22 of `docs/superpowers/plans/2026-12-02-cyberpunk-shard-reader-v2.md`. That plan's Task 21 (sounds) still runs last, after this plan.

## Global Constraints

- **Pixel:** look, DOM and behavior never change. After every task, `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 <new capture>` shows 0 differences (dev server running).
- **No new dependencies.** `cybercore-css` in `package.json` is reference only: never import it, never stage `package*.json`.
- **No scroll hijacking, no paged deck.** Native scroll and `SectionStack` stay.
- **Motion:**
  - Animate only `transform`, `opacity` and `clip-path`.
  - No more than 3 flashes a second. No white or full-screen flash.
  - Content opacity never drops below 1 during a glitch.
- **Reduced motion:** final state, instant, every time.
- **Forced colors:** no decorative overlays; frames use system colors.
- **Accessibility:**
  - Targets are at least 44px.
  - Every action is reachable by keyboard.
  - Decorative layers are `aria-hidden`.
  - Text is in the DOM from the first frame.
- **Contrast:** text is at least 4.5:1 over the worst-case backdrop pixel.
- **Facts:** only from `src/content` (`noHardcodedFacts` test). New facts come only from the handoff's "Verified GitHub Study".
- **Geometry:** no `border-left` accent bars in Cyberpunk; use `[data-cp-chamfer]`.
- **Copy:** US English, matching the existing Cyberpunk casing.
- **Git:** stage by path only. Never stage `.claude/`, `package*.json`, `reports/` or `research_notes/`. No stash, `reset`, `checkout --` or `clean`. Never push.
- **QA per task (Clive's lighter checks):** `npm test`, `npm run lint`, `npm run build`, the task's `--only` groups and the Pixel snapshot. The full `qa:cyberpunk`, `test:dist`, `qa:csp` and `qa:companion` run once, in Task 11.

## Review Focus

1. **A trackpad wobble across a boundary** (down 30px, up 30px, repeat) glitches at most once per 600ms, and never on returning to the section just left. Test in Task 2.
2. **A tracker jump across 4 sections** plays exactly one glitch, on the destination. Test in Task 2.
3. **A held arrow key in Credentials** moves cards without strobing the perimeter flash or the beam. Test in Task 7.
4. **A pasted or garbage CLI command** (empty, whitespace, `EMAIL`, `rm -rf /`, 500 characters) prints one `[ERR]` or the matching channel, never throws, and never renders HTML. Test in Task 9.
5. **A project with no `flow` or `ownership`** (a future entry) still opens the viewer, with those panels skipped, never empty. Test in Task 4.

---

### Task 1: Chamfer system, accent-bar removal, contrast composite check

**Files:**
- Modify: `src/styles/cyberpunk-base.css` (add the rule).
- Modify: `src/components/AboutBento/AboutBento.module.css:384`, `src/components/NodeLine/NodeLine.module.css:158-170`, `src/components/SiteHeader/SiteHeader.module.css:746-763` (only if the rule is classic-scoped; if it is shared with Pixel, leave it and note it).
- Create: `src/lib/contrast.ts` if no ratio helper is exported yet (check `designIsolation.test.ts` first and reuse its function).
- Test: `src/lib/contrast.test.ts`.

**Interfaces:**
- Produces:
  - The CSS attribute `data-cp-chamfer`, with custom properties `--cp-notch-a` (default `var(--cp-notch)`) and `--cp-notch-b` (default `6px`).
  - `composite(fg: RGB, alpha: number, bg: RGB): RGB`
  - `contrastRatio(a: RGB, b: RGB): number`

- [ ] **Step 1: Failing test.** In `contrast.test.ts`:
  - `composite([4,7,9], 0.88, [255,255,255])` gives about `[34,37,38]` (±1 per channel).
  - `contrastRatio` of `#a9b5bd` over that composite is at least 4.5.
  - Every Cyberpunk text-surface alpha listed in the test (`0.88` shard, `0.92` hologram text, the `scrim` of each `scenes.ts` entry) gives at least 4.5:1 for `--cp-text-secondary` over white composited.
- [ ] **Step 2:** Run `npm test`. Expect FAIL (module missing).
- [ ] **Step 3: Implement** the helpers, and the CSS rule scoped under `html[data-design="classic"]`:
  `[data-cp-chamfer]{clip-path:polygon(0 0,calc(100% - var(--cp-notch-a,var(--cp-notch))) 0,100% var(--cp-notch-a,var(--cp-notch)),100% 100%,var(--cp-notch-b,6px) 100%,0 calc(100% - var(--cp-notch-b,6px)))}`
  Apply it to the tactical buttons (`[data-cp-acquire="control"]`, 8/4) and the Credentials card face (22/22, replacing the hardcoded 22px at `BadgeWallet.module.css:110`). Replace each listed `border-left` bar with a chamfered raised row: state shown by shape and weight, focus by an inset outline. Forced colors: the chamfer stays and the frame uses `CanvasText`. If a `scenes.ts` scrim fails the test, raise only that value.
- [ ] **Step 4:** Run `npm test` and `npm run lint`. Expect PASS. Run `--only nodes,identity` and the Pixel snapshot: 0 diffs.
- [ ] **Step 5: Commit** with `feat(cyberpunk): chamfer system, no accent bars`.

### Task 2: Glitch decision and section arrival

**Files:**
- Create: `src/lib/glitch.ts`, `src/lib/glitch.test.ts`, `src/lib/useSectionGlitch.ts`, `src/styles/cyberpunk-glitch.css` (imported where the other `cyberpunk-*.css` files are).
- Modify: `src/lib/sectionStack.ts:95` (`jumpTo` marks a programmatic jump), `src/components/NodeLine/NodeLine.tsx` (calls the hook).
- QA group: add `glitch` to `scripts/qa/cyberpunk-shell.mjs`.

**Interfaces:**
- Consumes: `activeId` and `atTop` from `useSectionSync`; `fits()` from `sectionStack`.
- Produces:
  - `type GlitchState = { committed: string | null; previous: string | null; lastAt: number; jumping: boolean }`
  - `const SETTLE_MS = 90`, `const COOLDOWN_MS = 600`, `const GLITCH_MS = 300`
  - `decideGlitch(state: GlitchState, candidate: string | null, heldMs: number, now: number, atTop: boolean): { fire: boolean; state: GlitchState }`
  - `markJumping(on: boolean): void` and `isJumping(): boolean` (exported from `sectionStack.ts`)
  - `useSectionGlitch(activeId: string | null, atTop: boolean, onArrive: (id: string, dir: 'up' | 'down') => void): void`

- [ ] **Step 1: Failing tests** in `glitch.test.ts`:
  - It does not fire when `heldMs < 90`.
  - It fires on a new section with `heldMs >= 90`, and `state.committed` becomes that id.
  - It does not fire within 600ms of `lastAt`.
  - Returning to `previous` within 600ms does not fire, but does update `committed`.
  - It does not fire while `jumping`. After `jumping` clears, the destination fires exactly once.
  - It never fires when `atTop`.
  - The wobble sequence `a→b→a→b` at 100ms intervals fires once.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement** the pure `decideGlitch`. Then build the hook:
  - Settle timer: 90ms.
  - Direction: from the index order of the ids.
  - It writes `data-glitch="1"` and `data-glitch-dir` on the arriving `[data-scene]` for `GLITCH_MS`, then removes them.
  - Skipped entirely under reduced motion and forced colors (`matchMedia`).
  - `jumpTo` calls `markJumping(true)`, which clears on `scrollend`, with a 1000ms `setTimeout` fallback.
  - The first-load deep link never fires (start with `committed` = the initial `activeId`).

  CSS in `cyberpunk-glitch.css`, desktop when `fits()`:
  - `[data-glitch] [data-scene-backdrop]` runs 3 `steps(1)` frames at 0, 100 and 200ms: clip-path inset bands, plus `translateX` of +6, −4 and +2px.
  - One `::after` band overlay: 3 cyan and magenta bands at opacity ≤ 0.25. Band order reverses for `data-glitch-dir="up"`.
  - The section `h2` translates 3, −2 and 0px over 180ms.

  Phones, `!fits()` or `navigator.hardwareConcurrency <= 4`: set `data-glitch="lite"`, which moves only the `h2` and the `[data-stack-edge]` line, over 200ms.
- [ ] **Step 4:** Run `npm test` (PASS) and `--only glitch,nodes`. The QA checks:
  - Scrolling 2 sections down fires 2 glitches.
  - A wobble fires ≤ 1.
  - A node jump from Identity to Contact fires 1.
  - Reduced motion fires 0.
  - Text opacity stays 1 throughout.

  Then run the Pixel snapshot: 0 diffs.
- [ ] **Step 5: Commit** with `feat(cyberpunk): glitch section arrivals`.

### Task 3: NodeLine tracker upgrade

**Files:**
- Modify: `src/components/NodeLine/NodeLine.tsx`, `NodeLine.module.css`; `src/lib/syncNodes.ts` (label format).
- Test: `src/lib/syncNodes.test.ts`.
- QA group: `nodes`.

**Interfaces:**
- Consumes: the `onArrive` callback from Task 2.
- Produces: `syncLabel(progress: number): string`, which returns zero-padded `SYNC 042%`.

- [ ] **Step 1: Failing tests.**
  - `syncLabel(0)` gives `SYNC 000%`.
  - `syncLabel(0.42)` gives `SYNC 042%`.
  - `syncLabel(1)` gives `SYNC 100%`.

  Update the existing `syncLabel` assertions to match.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**

  Node states:

  | State | Look |
  |---|---|
  | Idle | Hollow 12px diamond, `--cp-border-control` |
  | Visited | Cyan fill at 25% |
  | Active | Solid `--cp-action`, plus a 20px outer ring |

  `aria-current` stays.

  On `onArrive`:
  - Set `data-lock` on the active node for 440ms. The dot flickers (opacity 1, .45, 1, .7, 1 over 240ms, `steps(4)`), then the ring goes from scale 1.4 to 1 over 200ms with `cubic-bezier(0.2,0.9,0.1,1)`.
  - The SYNC text shows the true value ±1 three times, 60ms apart, written straight to the DOM through a ref, never via state. It stays `aria-hidden` and uses `font-variant-numeric: tabular-nums`.

  Phone strip:
  - Chamfered (12/6) raised rows: a yellow diamond and a bold label for the current row.
  - A row of 6 mini diamonds replaces the meter (`aria-hidden`).

  Reduced motion: no `data-lock` animation.
- [ ] **Step 4:** Run `npm test`, then `--only nodes` at 1280×800 and 375×812, then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): tracker lock and sync readout`.

### Task 4: Content — 5 case-study panels, flow and ownership

**Files:**
- Modify: `src/content/types.ts` (`Project`), `src/content/projects.ts` (all 4 projects), `src/content/caseStudy.ts`.
- Test: `src/content/caseStudy.test.ts`, `src/content/noHardcodedFacts.test.ts` (only if a new field needs listing).

**Interfaces:**
- Produces:
  - `Project.flow?: FlowStep[]`, where `interface FlowStep { label: string; detail: string }`.
  - `Project.ownership?: { owned: string[]; team?: string[]; ai?: string[] }`.
  - `type PageId = 'img' | 'what' | 'how' | 'did' | 'proof'`.
  - `caseStudyPages(p: Project): CaseStudyPage[]`, with labels `Preview`, `What it is`, `How it works`, `What I did`, `Proof & limits`.
  - `pageNumber(id: PageId): string`, which gives `'01'` to `'05'`.

- [ ] **Step 1: Failing tests** in `caseStudy.test.ts`. Replace the 8-page assertions:
  - A full project gives the 5 ids in order.
  - Pages are skipped when empty:
    - No screenshots drops `img`.
    - No `flow` and no `stack` drops `how`.
    - No `ownership` and an empty `role` drops `did`.
    - No `validation` and no `limitations` drops `proof`.
  - `what` always exists.
  - Every one of the 4 real projects has `flow.length === 4` and `ownership.owned.length > 0`.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Add the fields, optional, to `Project`.
  - Fill `flow` and `ownership` for `careertrack`, `pasa-buy`, `pedalya` and `smartfeather` from the handoff's "Verified GitHub Study". Use its 4-stage flows: each `label` is the short stage name, each `detail` one sentence. "What I did" goes into `owned`, the "Teammate seam" into `team`, and Pasa-Buy's Claude Code and Codex hardening into `ai`.
  - Supabase is never attributed to Clive's skills in SmartFeather.
  - Rewrite `caseStudyPages`.
  - Pixel's `CaseStudyDialog` does not import `caseStudy.ts`, so it is untouched.
- [ ] **Step 4:** Run `npm test`, `npm run build` (type errors in `HoloPanel.tsx` are expected; Task 5 fixes them, so for now map the old page cases to the new ids minimally so the build passes), then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(content): five case-study panels with flow and ownership`.

### Task 5: Hologram panels and the "How it works" pipeline

**Files:**
- Modify: `src/components/HoloArchive/HoloPanel.tsx`, `HoloViewer.module.css`.
- Create: `src/lib/pipeline.ts`, `src/lib/pipeline.test.ts`.
- QA group: `viewer`.

**Interfaces:**
- Consumes: `FlowStep`, `PageId` (Task 4); `decodeFrame` (`lib/decode.ts`).
- Produces: `pipelineSchedule(steps: number): { node: number; at: number; litMs: number }[]`, with constants `SEGMENT_MS = 400`, `LIT_MS = 120`, `GAP_MS = 100`.

- [ ] **Step 1: Failing tests.**
  - `pipelineSchedule(4)` has 4 entries with strictly increasing `at`.
  - The last entry's `at + litMs` is ≤ 2200.
  - `pipelineSchedule(0)` is `[]`.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - **`img`:** the real screenshot plus the links.
  - **`what`:** problem, summary and features.
  - **`how`:**
    - An ordered list (`<ol>`) of flow steps, joined by a trace.
    - An `aria-hidden` packet dot crosses each segment with `transform` on the schedule. Each node lights and its label decodes.
    - It plays once when the panel becomes the front panel. `pointerenter` or `focus` on a node replays it. It never loops.
    - Stack chips sit below.
  - **`did`:** three labeled groups, `Owned & built`, `Team seam` and `AI-assisted`, each shown only if non-empty.
  - **`proof`:** validation, then limits.
  - Text surfaces stay at least `rgb(4 7 9 / .92)`.
  - Reduced motion shows everything lit, with no packet.
- [ ] **Step 4:** Run `npm test`, then `--only viewer`:
  - Each project shows ≤ 5 panels.
  - Its `how` panel has 4 `li`.
  - The packet is `aria-hidden`.
  - Reduced motion shows the final state.

  Then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): five-panel hologram with pipeline`.

### Task 6: Cartridge shards, emitter preview, button-free Fresnel viewer (V24)

**Files:**
- Modify: `src/components/HoloArchive/ShardRack.tsx`, `PageEmitter.tsx`, `HoloViewer.tsx`, `HoloArchive.module.css`, `HoloViewer.module.css`.
- QA groups: `archive`, `viewer`, `cover`.

**Interfaces:**
- Consumes: `particleBudget` (`lib/particles.ts`); `routeConduits` (`lib/conduits.ts`) for the shard-to-emitter link trace.

- [ ] **Step 1: Failing checks** in the QA groups.
  - The viewer has no `button` bar: none of the Previous/Next project, Close, project list or Previous/Next panel controls.
  - Arrow keys move panels, PageUp and PageDown switch projects, Esc closes, a click outside closes, and swipe works on touch.
  - Focus returns to the shard on close.
  - A screen reader reaches every panel: a roving `tablist` labeled with the panel names, each tab ≥ 44px.
  - Hover or focus on a shard shows the larger emitter preview with that project's real screenshot, with no layout shift.
  - The motes element exists only while the viewer is open.
- [ ] **Step 2: Implement.**

  **Shard:**
  - `data-cp-chamfer`, with `--cp-notch-a: 14px` and `--cp-notch-b: 6px`, background alpha ≥ 0.88.
  - A right-edge `::after` pin strip: `repeating-linear-gradient(to bottom, var(--cp-border-control) 0 3px, transparent 3px 6px)`, turning `--cp-data` when `[data-lit]`.
  - The lit glow becomes a `drop-shadow` on the `li`.

  **Link:** the conduit trace from the rack to the emitter draws once per open with `stroke-dashoffset`.

  **Viewer planes:**

  | Plane | translateZ | Pointer multiplier |
  |---|---|---|
  | Rear trace | −90 | 0.3 |
  | Panel | −40 | 0.6 |
  | HUD brackets | 0 | 1 |

  **Fresnel and light:**
  - Fresnel rim: `radial-gradient(closest-side, transparent 62%, rgb(0 240 255 / .16))`. Its opacity follows the tilt magnitude.
  - Cone: two noise-masked layers counter-drift on `translateY` over 6s, linear, with opacity breathing 0.5 to 0.7 over 4s.
  - Motes: 12 on desktop, 6 when `!fits()`, capped by `particleBudget`. They rise for 5–9s, pause on `visibilitychange`, and are removed on close.

  **Phones ≤ 760px:** the tabs become a chamfered (8/4) segmented strip with scroll-snap, labeled `01 PRV · 02 WHAT · 03 HOW · 04 DID · 05 PROOF`. Visible text uses the short labels; accessible names use the full ones.

  **Reduced motion:** the existing `STILL` flat view, with no motes and no cone drift.
- [ ] **Step 3:** Run `--only archive,viewer,cover` at 1280 and 375 wide, then the Pixel snapshot.
- [ ] **Step 4: Commit** with `feat(cyberpunk): cartridge shards and fresnel hologram`.

### Task 7: Credentials motion

**Files:**
- Modify: `src/components/BadgeWallet/BadgeWallet.tsx`, `BadgeWallet.module.css`.
- Create: `src/lib/wallet.ts`, `src/lib/wallet.test.ts` (unless an existing wallet helper module exists; then extend it).
- QA group: `wallet`.

**Interfaces:**
- Produces:
  - `dealOrder(count: number, front: number): number[]`, which deals from the center outward.
  - `shouldFlash(lastSwitchAt: number, now: number): boolean`, which returns false within 250ms.

- [ ] **Step 1: Failing tests.**
  - `dealOrder(5, 2)` gives `[2,1,3,0,4]`.
  - `dealOrder(1, 0)` gives `[0]`.
  - `shouldFlash(0, 200)` is false.
  - `shouldFlash(0, 251)` is true.
  - QA: a held ArrowRight (10 repeats at 30ms) moves 10 steps and shows ≤ 1 flash.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - **Deal** (replaces `fanIn`, around css:401): cards start stacked at the center, translateZ −4px each. They arc out on translate and rotate (−6° to 0) over 560ms with `cubic-bezier(0.34,1.35,0.64,1)`, at a 70ms stagger in `dealOrder`. Everything lands by 980ms.
  - **Switch:** the leading card adds ±2° rotateZ in the travel direction. When `shouldFlash` is true:
    - The perimeter flash is 4 edge spans growing `scaleX`/`scaleY` from 0 to 1, 60ms each, then fading over 160ms.
    - The diagonal beam is a skewed strip moving `translateX` from −120% to 120% over 380ms, peaking at opacity 0.3.
  - **Flip:** the card lifts (translateZ 40px, scale 1.03), then turns rotateY over 420ms with `cubic-bezier(0.45,0,0.2,1)`. The foil sweeps in sync. The shadow is its own element and animates opacity only.
  - **Tilt:** `(hover: hover) and (pointer: fine)` only, max 6°, rAF lerp 0.15, a 400ms return on leave. Replace the `--hx` gradient repaint (`BadgeWallet.tsx:130`) with a 200%-wide sheen layer moved by `transform`.
  - V21 navigation is unchanged. The existing reduced-motion block covers the new motion.
- [ ] **Step 4:** Run `npm test` and `--only wallet`, then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): credential deal, switch, flip and tilt`.

### Task 8: Personnel shard motion

**Files:**
- Modify: `src/components/PersonnelShard/PersonnelShard.tsx` (around lines 44-70), `PersonnelShard.module.css`.
- Create: `src/lib/scanner.ts`, `src/lib/scanner.test.ts`.
- QA group: `personnel` (or the existing group name for this section).

**Interfaces:**
- Produces:
  - `igniteDelay(x: number): number`, which returns `120 + x * 6` (with `x` in 0..100), capped so `delay + 220 <= 980`.
  - `byTime<T extends { x: number }>(marks: T[]): T[]`

- [ ] **Step 1: Failing tests.**
  - `igniteDelay(0)` is 120.
  - `igniteDelay(50)` is 420.
  - `igniteDelay(100)` is ≤ 760.
  - `byTime` sorts by `x` and is stable.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - **Entrance (on `useEntrance`):**
    - An `aria-hidden` scanner head sweeps `translateX` left to right over 700ms with a glide easing, while the line draws.
    - Each mark's `--delay` is `igniteDelay(x)`. It ignites with scale 0, 1.25, 1 over 220ms, plus a glow pseudo-element fading in on opacity.
    - The years decode (`decodeFrame`) over 240ms.
    - Each card rises at its first mark's delay.
  - **Cards:** `data-cp-chamfer`, at 12/6. The current role gets a yellow notch tick and an `ACTIVE` text tag.
  - **Focus or hover on a card** brightens its diamond over 160ms.
  - **Reduced motion:** the final state at once.
- [ ] **Step 4:** Run `npm test` and the QA group, then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): personnel scanner entrance`.

### Task 9: Secure Comms CLI

**Files:**
- Modify: `src/components/CommsConsole/CommsConsole.tsx`, `CommsConsole.module.css`.
- Create: `src/lib/cli.ts`, `src/lib/cli.test.ts`.
- QA group: `comms`.

**Interfaces:**
- Consumes: the channel list from `channels()` (`CommsConsole.tsx:30`), whose email is assembled at render time via `derived.ts`.
- Produces:
  - `type CliResult = { kind: 'ok' | 'err' | 'info' | 'clear'; lines: string[]; channels?: string[] }`
  - `runCommand(input: string, channelIds: string[]): CliResult`
  - `typeDelays(text: string, seed: number): number[]`, with each value in 22..48.

- [ ] **Step 1: Failing tests.** These cover Review Focus 4.
  - `runCommand('email', ids)` is `ok` with `channels: ['email']`.
  - Input is trimmed and lowercased: `'  EMAIL '` gives the same result.
  - `all` returns every id.
  - `clear` gives `kind: 'clear'`.
  - `help` and empty input give `info` listing the commands.
  - `rm -rf /` gives `err` whose line includes `help`.
  - A 500-character input gives `err` and does not throw.
  - `typeDelays('abc', 1)` has length 3, all within 22..48, and is the same for the same seed.
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - **Console:** chamfered (12/6), with no corner ticks.
  - **Prompt:** `clive@netrunner` in `--cp-data`, `:~` muted, `$` in `--cp-action`.
  - **Output rows:** a two-column grid of the `[OK]`, `[ERR]` or `[INFO]` token, then the message. Channel rows stay real `a` or `button` elements, with copy feedback as today. Text renders as text nodes only.
  - **Chips:** `email`, `github`, `linkedin`, `resume`, `all`, `clear`. Each is chamfered (8/4), ≥ 44px tall, and uses `data-cp-acquire="control"`. A chip auto-types its command.
  - **Input:** font size ≥ 1rem, `aria-label="Command"`, Enter runs it. Up and Down recall history for the session.
  - **On mount:** it starts pre-run with `all`.
  - **Typing:** the command types with `typeDelays`, with a 120ms pause after the prompt. Output prints at 4ms per character, 60ms between lines, and the whole sequence takes ≤ 1100ms. Any key or click finishes it at once.
  - **Caret:** blinks 530/530ms three times, then stays solid.
  - **Accessibility:** one `aria-live="polite"` status, and `:focus-within` draws a ring.
  - **Reduced motion:** prints at once.
- [ ] **Step 4:** Run `npm test` and `--only comms`. Run `npm run build && npm run test:dist`: the email is still not in the build. Then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): netrunner command console`.

### Task 10: Copy compression

**Files:**
- Modify: `src/pages/CyberpunkPage.tsx` (lines 61, 84, 105, 127: drop the `intro` props). Cyberpunk-only copy in `IdentityCard`, `IdentitySection`, `Loadout`, `PersonnelShard` and `BadgeWallet` (top bar), plus their content keys in `src/content/cyberpunk.ts`.
- Test: `src/content/cyberpunk.test.ts`.
- QA groups: `identity`, `loadout`, `wallet`.

- [ ] **Step 1: Failing tests** in `cyberpunk.test.ts`:
  - Each Identity directive has ≤ 7 words, and there are exactly 3.
  - The Personnel legend is one line, ≤ 12 words.
  - The telemetry values derive from content (projects 4, credentials 10, live apps 3 come from `derived.ts`, never literals).
- [ ] **Step 2:** Run `npm test`. Expect FAIL.
- [ ] **Step 3: Implement** the handoff's "Approved Design Direction" copy list:
  - **Identity:** a 2-tier console. The telemetry row shows projects, credentials and live apps. The spec strip shows `Manila · Live PHT`, the school and the stack focus. Then the 3 directives and a `Full Profile` drawer (which reuses the existing dossier drawer).
  - **Loadout:** drop the board-header blurb.
  - **Personnel:** a one-line legend linking to `#certifications`.
  - **Credentials:** a unified top bar with the filters, the `05 / 10` counter and Credly.

  Pixel copy is unchanged. `Section`'s `intro` prop stays, because Pixel may use it.
- [ ] **Step 4:** Run `npm test` and `--only identity,loadout,wallet`, then the Pixel snapshot.
- [ ] **Step 5: Commit** with `feat(cyberpunk): tighter copy`.

### Task 11: Final verification and review

- [ ] **Step 1: Full checks.** Run `npm test`, `npm run lint`, `npm run build`, `npm run test:dist`, `npm run qa:cyberpunk` (all groups), `npm run qa:csp`, `npm run qa:companion`, the Pixel snapshot and the Pixel state fingerprint. Everything must pass, with 0 diffs.
- [ ] **Step 2: Manual passes.**
  - Screenshots at 375 and 1280 wide for all 6 scenes.
  - Keyboard only through every section.
  - Screen reader (NVDA) through the tracker, viewer, wallet and CLI.
  - Reduced motion and forced colors.
  - Trackpad flick and wobble.

  Save the screenshots in `reports/2026-12-06-fui-v6/` (not staged).
- [ ] **Step 3: Review.** Run a Code Reviewer pass over the branch diff since `54915de`. Bring its findings to Clive and fix only what he approves.
- [ ] **Step 4: Closeout.** Do the AEGIS coding-session closeout (session record, tasks, daily note, read-back). Update the vault records for the changed docs.
- [ ] **Step 5:** Hand over to Clive for his live review and adjustments. Never push.
