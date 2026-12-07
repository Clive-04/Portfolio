# Cyberpunk interaction system (roadmap Phase 4): design

**Status:** approved by Clive, 2026-11-29 ("A: Seat and lock", then "Approve design").
**Branch:** `feature/cyberpunk-interactions` (local), cut from `feature/cyberpunk-gate` at `822eb59`.
**Inputs:** UI Designer and UX Architect subagent proposals (suggestions only, 2026-11-29); roadmap Phase 4 (AEGIS `Portfolio Cyberpunk Redesign Roadmap`); shell spec `2026-11-27-cyberpunk-shell-design.md` (D1–D13); gate spec `2026-11-28-cyberpunk-gate-design.md`; `docs/design/design-mode-ownership.md`.

> **Re-scoped the same day (Clive, 2026-11-29).** Before approving this spec, Clive asked for Cyberpunk to be a unique, cinematic page, not Pixel's layout recolored. He chose the **"Shard Reader"** page direction, which gets its own spec. That direction gives Cyberpunk new structures (a docked reader rail, gig index rows with a projection viewport, a loadout schematic, logs), so this spec splits into two parts:
> - **Phase 4a (built first, on today's page):** tokens; the bracket and acquire system; buttons (primary, secondary, light, ghost, and the project card's button, via shared layers); the **controls** family; text links; keyboard focus parity (I3); no hover lift (I6); magnetic pull (I4); press, pulse, and icon nudge; Dive brackets only (I11); the Pixel hover/focus fingerprint (I9). The `decode()` helper is built and unit-tested here, but the themed hero buttons and their decode (I5, I7) are built in the Shard Reader's new hero, so nothing is built twice.
> - **Deferred to the Shard Reader work:** the **card**, **nav**, and **tabs** families. They will target the new rows, rail nodes, and loadout slots instead of today's grid cards, dot line, and Skills tabs. Portrait refraction (I8) also waits, since it goes on the card's new home in the rail.
>
> The original text below is kept as approved history. Where it conflicts with this note, this note wins.

## 1. Intent

In Cyberpunk, interactions are improvised per component:
- Buttons lift and glow, and cards shift up.
- Nav dots react to hover but not to keyboard focus.
- The Skills tabs have no Cyberpunk styling at all.

Phase 4 turns them into one family that speaks the gate's physical language (insert, seat, lock), so the whole site feels like one machine. It also builds two hero items carried over from Phase 3.

## 2. Decisions (Clive, 2026-11-29)

| # | Decision |
|---|---|
| I1 | **Direction A, "Seat and lock":** every control is a machined socket. Pointing or focusing "acquires" it (corner brackets lock in); pressing "confirms" it (the plate seats into its base and one pulse runs). |
| I2 | **Secondary buttons turn yellow on acquire,** not red (red reads as an error). |
| I3 | **Focus vs. pressed:** keyboard focus shows the same brackets as pointing, plus the cyan focus ring. Pressed adds the yellow compression and pulse. The two stay visibly different. |
| I4 | **Magnetic pull:** for fine pointers only, a button's plate leans at most 3 px toward the pointer. The clickable box never moves. It's off on touch and with reduced motion. |
| I5 | **Decode:** a scramble of under 300 ms, on press only, on the two hero buttons. It runs on an `aria-hidden` copy; the real label never changes. *(Amended by I11: originally also on the Dive button.)* |
| I6 | **No hover lift:** cards and buttons stop moving on hover (lifting moves the click target). Depth comes from shadow and brackets. |
| I7 | **Hero buttons (carried from Phase 3), Cyberpunk only:** "Access completed gigs" (to #projects) and "Extract personnel shard" (the résumé download, or "#contact" when there's no résumé). Each keeps a plain meaning for assistive technology, e.g. "Extract personnel shard (download résumé)". Pixel keeps "View projects" and the résumé label. |
| I8 | **Portrait edge refraction (carried from Phase 3):** a fixed 1 px cyan/red split on the hologram's outer edge only, widening to 2 px once when the portrait is pointed at. Never on the face or text. Off for `prefers-contrast: more`, forced colors, and reduced motion (stays at the static 1 px under reduced motion). |
| I9 | **Pixel hover/focus check:** extend the Pixel snapshot so it also compares Pixel's hover and focus states (never checked before). |
| I10 | **Built in steps:** one component family per task, with a Pixel check after each. Order: buttons, controls, tabs, nav, cards, links, gate. |
| I11 | **Dive button: brackets only** (Clive, after the builder check: "Brackets only, no decode"). It gets the acquire brackets on pointing and focus; the shard's ejection is its confirm. No layers, press-drop, magnet, or decode: they would move the port as the dive measures it, and the button fades within 0.2 s of the press. Skip intro gets the secondary treatment. |

## 3. Goals, non-goals, anti-goals

**Goals**
- Every interactive object answers pointing, focus, and pressing in a related way. Each family stays distinguishable (§5.1).
- Keyboard users get the same information as pointer users, without pointer movement.
- Exit gate (roadmap):
  - interactions feel related
  - hover is never needed to discover an action
  - focus and active stay distinguishable
  - no pointer misses

**Non-goals (later phases)**
- The Gig archive card redesign and the dossier dialog (Phase 5).
- Section restructures (Phase 6).
- Sound and the Cyberpunk companion (Phase 7).
- The Replay intro control (Phase 8).
- WebGL.

**Anti-goals (a failure even if it "works")**
- A click target that moves out from under the pointer.
- Information or actions that only appear on hover.
- Animation that loops or flickers.
- Text that becomes harder to read on yellow.
- Any change to Pixel's look, DOM, or behavior.

## 4. Approaches considered

- **Visual (UI Designer):**
  - **A. Seat and lock:** chosen.
  - **B. Targeting HUD** (corner ticks plus readouts like `LINK//02`): rejected as noisy, and it tempts putting information behind hover.
  - **C. Energized circuitry** (glowing traces, stronger magnet): rejected for its glow budget and legibility risk, and because focus and pressed blur together.
- **Architecture (UX Architect):**
  - **(a) One Cyberpunk-only stylesheet with data-attribute hooks, plus small hooks for the JS-only parts:** chosen.
  - **(b) `composes:` mixins:** rejected; cross-file order is undefined, and it puts hashed classes into Pixel's DOM.
  - **(c) Hooks alone:** they can't style.
- **Disagreement resolved:** the UI Designer would draw the button layers with CSS only; the UX Architect said real layer elements are needed so the magnet and the press move only the plate. **Chosen:** real layer spans, rendered **only in Cyberpunk**, so Pixel's DOM is unchanged (Claude Code's call; CSS alone can't move only the plate).

## 5. Design

### 5.1 Responses by family

| Family | Rest | Acquire (pointer on it or keyboard focus) | Confirm (press) |
|---|---|---|---|
| Primary button | Yellow plate on a recessed dark base edge | Yellow corner brackets snap in from 6 px to 2 px out; magnet up to 3 px (fine pointer) | Plate seats 2 px into the base; one pulse runs along the base edge only (never across text); the icon nudges 3 px toward its destination |
| Secondary button | Outlined port, control border | Brackets snap in; frame turns yellow (I2) | Frame insets 2 px; one pulse |
| Text link | Existing underline | Underline thickens into a trace (no brackets) | A short segment runs along the trace once |
| Card (project, certificate) | Panel | Corner brackets on the card frame and a deeper hard shadow; **no movement** (I6) | — (the card's own buttons confirm) |
| Nav (dot line, header links, phone menu) | Existing | Small bracket square around the dot or link; dot behavior on focus matches hover | Existing current/active marker |
| Tabs (Skills) | Existing | Brackets; the selected tab keeps its underline bar | Existing selection |
| Keyboard focus (all) | — | Same brackets as acquire, plus the cyan focus ring (I3) | Ring stays visible while pressed |

### 5.2 Tokens (`src/styles/cyberpunk-tokens.css`)

- **Reuse:**
  - acquire `--cp-duration-fast` with `--cp-ease-snap`
  - press `--cp-duration-instant`
  - pulse `--cp-duration-base` with `--cp-ease-glide`
  - colors `--cp-action`, `--cp-action-hover`, `--cp-action-active`, `--cp-focus-*`, `--cp-border-control`
- **New:**

  | Token | Value |
  |---|---|
  | `--cp-bracket-size` | 10px (8px on nav) |
  | `--cp-bracket-width` | 2px |
  | `--cp-acquire-offset` | 6px at rest (≥ 5px so brackets clear the focus ring); `--cp-acquire-lock` 2px when acquired |
  | `--cp-press-depth` | 2px |
  | `--cp-magnet-max` | 3px |
  | `--cp-base-edge` | 0 3px 0 #000 |
  | `--cp-pulse-duration` | 240ms |
  | `--cp-decode-duration` | 240ms |

- Under reduced motion, `--cp-press-depth` and `--cp-magnet-max` are 0px.
- The new tokens join the isolation test's required list.

### 5.3 Architecture

- **`src/styles/cyberpunk-interactions.css`:** global, imported once. Every selector starts with `html[data-design="classic"]`, and `designIsolation.test.ts` covers it. Hooks:
  - `data-cp-acquire="button|link|card|nav|tab"`
  - `data-cp-layer="base|circuit|plate"`
  - `data-cp-pulse` (set while a pulse plays)

  The attributes and layer spans render only in Cyberpunk (§7.1).
- **Brackets:** one `::before` per target, `position: absolute`, `inset: calc(-1 * offset)`, a border masked to the four corners, `pointer-events: none`. No layout shift, and no change to the hit area.
  - Forced colors: unmasked full border in `CanvasText`.
  - Not drawn with `box-shadow` or `clip-path`: shadows vanish in forced colors, and `clip-path` clips the focus ring.
- **States:**
  - Acquire on `:hover` inside `@media (hover: hover) and (pointer: fine)`, and on `:focus-visible` / `:has(:focus-visible)` everywhere.
  - Cards use `:has(:focus-visible)`, not `:focus-within`, so a mouse click doesn't count as focus.
- **Hooks (React):**
  - `useMagnetic`: one listener; writes `--cp-mag-x/y` on the element. CSS translates only `[data-cp-layer="plate"]`, clamped to `--cp-magnet-max`. It checks `(pointer: fine)`, `(hover: hover)`, and `(prefers-reduced-motion: no-preference)` with change listeners, ignores `pointerType === 'touch'`, and resets on leave.
  - `usePulse`: sets `data-cp-pulse` on press and removes it on `animationend`, with a timer backup.
  - `decode()`: reuses `scrambleText` from `Gate/choreography.ts` and the `aria-hidden` copy approach from `reconstruct.ts`.
- **Shared rules that fight the system:** they're cancelled in Cyberpunk scope, never deleted (Pixel builds on them):
  - hover lifts: `ButtonLink.module.css` ~74, `ProjectCard.module.css` ~15–22 (lift and image scale), `CertificationList.module.css` ~102–104
  - press scales: `ButtonLink.module.css` ~104, `DisplayControls.module.css` ~33–34
  - `overflow: hidden` that would clip brackets: `ButtonLink` ~10, `ProjectCard` ~4, `CertificationList` ~37; set `overflow: visible` in Cyberpunk only where nothing relies on it
  - the hover `filter` that makes a stacking context: `ButtonLink` ~292

  The old Cyberpunk-scoped hover and active rules the layer replaces are deleted.

### 5.4 Buttons (`ButtonLink`)

- In Cyberpunk only (`usePreferences().design === 'classic'`, the same gating pattern as SiteHeader and Section), `ButtonLink` renders three `aria-hidden` layer spans: base, circuit, plate. The label and icon sit in the plate.
- In Pixel the component renders exactly as today: no extra elements and no new attributes.
- The anchor keeps its box; only the plate moves (magnet, press).

### 5.5 Decode (I5)

- On press of the two hero buttons (not Dive; I11):
  - an `aria-hidden` overlay copy of the label scrambles for under 300 ms, at the label's width (no jitter)
  - the real label is visually hidden underneath, and its text never changes
- Not under reduced motion.

### 5.6 Hero buttons (I7)

- Labels come from Cyberpunk content (`src/content/cyberpunk.ts`), rendered in the Cyberpunk hero only.
- Accessible names carry the plain meaning: a visually hidden suffix or `aria-label`, settled in the plan.
- Confirm adds a directional icon move:
  - the gigs arrow drops toward the archive
  - the shard glyph slides 4 px up out of its slot, the reverse of the gate's insert
- Shard-glyph slide dropped (Clive, 2026-11-30): the résumé button keeps the download arrow, which nudges on press like the other buttons.

### 5.7 Portrait refraction (I8)

- A pseudo-element or `drop-shadow` pair on the hologram's **outline only**: cyan-dim offset to one side, signal-red-dim to the other, 1 px at rest.
- Widens to 2 px once on acquire of the portrait (fine pointers), with no loop.
- Off under `prefers-contrast: more` and forced colors. Static 1 px under reduced motion.

## 6. Verification

- **Unit:** tokens present and scoped; the `useMagnetic` clamp math as a pure function; decode copy settles to the real text.
- **QA (`scripts/qa/cyberpunk-shell.mjs`), Cyberpunk:**
  - **Focus parity:** for each `[data-cp-acquire]`, the bracket `::before` opacity and color after a real mouse hover (CDP `Input.dispatchMouseEvent`) equal those after keyboard focus. Focus also shows the outline.
  - **No hit-target movement:** the outer `getBoundingClientRect()` is the same at rest, while hovering 1 px inside its edge, and while pressed. `elementFromPoint` at that point is still the element or inside it.
  - **Touch and reduced motion:** with touch emulation or reduced motion, pointer moves leave the plate transform `none` and `--cp-mag-x` unset.
  - **Forced colors:** brackets are solid borders and the outline is solid.
  - **Focus vs. active:** outline and indicator colors differ.
  - **Decode:** the real label text never changes and is still the accessible name; the copy is `aria-hidden` and gone after.
  - **Hero buttons:** themed labels in Cyberpunk, plain labels in Pixel, and accessible names include the plain meaning.
  - **Refraction:** present on the portrait in Cyberpunk; absent in forced colors and under `prefers-contrast: more`.
- **Pixel (I9):**
  - **Hover/focus fingerprint:** extend `design-snapshot.mjs` to hover and focus each control and record computed styles; take a new baseline from `822eb59` *before* any Phase 4 change, then compare after every task.
  - **Existing checks:** existing snapshot 0 differences; no `[data-cp-layer]` in Pixel; companion suite.
- **CSP:** `qa:csp` passes; no inline styles beyond existing patterns (CSS custom properties set from JS are allowed, as in the gate).
- **Manual:** keyboard-only pass; frame captures at 1280 and 390 for each family; Clive watches it live.

## 7. Builder check (Frontend Developer subagent, 2026-11-29)

The check asked four questions. Clive answered one (I11); Claude Code settled three as calls:

1. **Hooks never appear in Pixel's DOM:**
   - `data-cp-*` attributes and layer spans render only in Cyberpunk, through a small helper (e.g. `cpHooks(design, kind)`) that returns `{}` in Pixel. That keeps the §3 anti-goal strict at little cost.
   - QA asserts that Pixel has no `[data-cp-acquire]` or `[data-cp-layer]`.
   - (This replaces §5.3's "the bare attributes may exist in Pixel's DOM".)
2. **Other button variants:**
   - `light` (filled, on dark) responds like primary; `ghost` (outlined, on dark) like secondary.
   - The project card's `<button>` that reuses ButtonLink's classes (`ProjectCard.tsx` ~294) gets the same three layers through a small shared `ButtonLayers` piece used by both.
   - Yellow-contrast checks cover the light variant too.
3. **Other controls:** a **controls** family, built after buttons:
   - The DisplayControls buttons (design and theme switches) and the SoundPrompt buttons respond like secondary: brackets, yellow frame, inset press, no layers and no magnet.
   - The skip link keeps its existing focus style (it's only visible on focus).
   - **Text links** are links in body text (`a:not([class])`), footer links, and certification/credential links that aren't ButtonLinks.

## 8. Left to the builder (Claude Code's calls, to record in the plan)

- The exact corner-mask technique for brackets, and the pulse's keyframes.
- How the hero buttons expose their plain meaning (hidden suffix vs. `aria-label`), as long as the visible themed label is part of the accessible name (WCAG 2.5.3).
- Whether nav and tab brackets share the button bracket or use a smaller variant (within the tokens).
- Per-component order inside each family task, and which old Cyberpunk rules are now dead.
