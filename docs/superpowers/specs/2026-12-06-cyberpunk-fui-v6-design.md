# Cyberpunk FUI v6 port: design

- **Date:** 2026-12-06
- **Branch:** `feature/cyberpunk-interactions`
- **Status:** Approved (Clive, 2026-12-06)
- **Supersedes:** the "2–3 mockups first" step of V24 (v6 is the pick), and V22's `:ping` rows (the CLI replaces them). V21 navigation and the V23 sound order still apply.

## 1. Intent

Antigravity's v6 mockup sets the direction Clive approved for the Cyberpunk design. The mockup is at `C:\Users\Clive\.gemini\antigravity\brain\dc055654-fd49-42b6-be19-e9fc4e19c56c\portfolio-redesign-mockup-v6.html`. Its notes are in AEGIS: `02-Projects/Portfolio/Updates/2026-12-06 - Portfolio Copy Compression, GitHub Study, and Cyberpunk FUI Mockups v1-v6 (Antigravity Handoff).md`.

Clive's verdict was that v6 was good but needed better interactions, animations and transitions. This work brings v6 into the real site and makes the motion smoother, sharper and more convincingly futuristic. It must also feel right on phones, trackpads and wheels, and with keyboards and screen readers.

The mockup is a reference. None of its code is copied.

## 2. Goals

1. **Tighter copy in all 6 sections.**
   - Drop the 4 `intro` props in `CyberpunkPage.tsx`.
   - Cut the verbose tickers, footnotes and help text, as listed in the handoff's "Approved Design Direction" section.
2. **Real FUI geometry.**
   - Asymmetric double-chamfered panels, cards and buttons.
   - Contact-pin cartridge shards in the Gig Archive.
   - No `border-left` accent bars anywhere in Cyberpunk.
3. **Keep the 6 graded photo backdrops** (`public/scenes/*.webp`). Every text surface stays at or above 4.5:1 over the worst-case photo pixel.
4. **Gig Archive hologram with 5 panels:**
   - `01 Preview`: real screenshot and links.
   - `02 What it is`.
   - `03 How it works`: an animated system pipeline.
   - `04 What I did`: owned vs. team seam vs. AI-assisted.
   - `05 Proof & limits`.
   - The real screenshot also shows in the larger emitter preview.
5. **Credentials:** real Credly art, and better deal, switch, flip and tilt motion than v6.
6. **Personnel shard:** a better entrance and better focus motion.
7. **Secure Comms:** an interactive CLI (`clive@netrunner:~$`) with clickable auto-typing commands and free typing. It starts pre-run with `all`, so all 4 channels are usable at once.
8. **Glitch section transitions** layered on native scroll.
9. **The NodeLine tracker is kept and upgraded:**
   - A right rail on desktop.
   - A sticky top strip on phones.
   - It reacts to each glitch arrival.

## 3. Non-goals

- Any change to Pixel. `html[data-design="pixel"]`, `PixelPage` and `CaseStudyDialog` stay frozen, and the Pixel snapshot must show 0 diffs.
- A paged slide deck, or any scroll hijacking.
- New dependencies. `cybercore-css` in the uncommitted `package.json` is reference only: it is never imported or committed.
- Sound for the glitch. It stays silent. V23 sounds come last, as already planned.

## 4. Anti-goals

The work fails, even if it technically works, if any of these happen:

- Motion delays reading, blocks input, or hides text during a transition.
- Anything flashes more than 3 times a second, or a bright flash covers the full screen.
- Fast trackpad flicks or small back-and-forth scrolls set off repeated glitches.
- Phones get noticeably slower: no full-bleed clip-path, no heavy repaint on every pointer move.
- Something is reachable only by pointer, or the screen reader announces decorative motion.

## 5. Constraints

- Vite, React 19, TypeScript and CSS Modules.
- Cyberpunk CSS stays scoped under `:global(html[data-design="classic"])`.
- Reuse the existing tokens (`src/styles/cyberpunk-tokens.css`) and hooks: `useSectionSync`, `sectionStack`, `useEntrance`, `decode`, `conduits`, `particles`, `cpHooks`.
- Animate only compositor-friendly properties: `transform`, `opacity`, `clip-path`.
- `prefers-reduced-motion: reduce` shows the final state at once, every time.
- Forced colors: no overlays, and frames use system colors.
- Touch targets are at least 44px.
- US English. The copy casing matches the existing Cyberpunk UI.
- `src/content/types.ts` changes are additive and optional only.

## 6. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **Scroll + glitch at boundaries** | Keeps native scroll, deep links, Find, touch momentum and screen readers. The glitch is a little less dramatic than a full swap. | **Picked (Clive, 2026-12-06)** |
| Paged deck (v6 as built) | Matches v6 exactly. But it needs wheel throttling, swipe handling, focus management and per-section routing, and phones carry the most risk. | Rejected |
| Plain scroll, no glitch | Least code. But it misses what Clive asked for. | Rejected |

## 7. Decided design

### 7.1 Chamfer system (shared)

- `--cp-clip-corner` resolves `--cp-notch` on `html`, so overriding the notch on a child does nothing.
- Fix: add one scoped attribute rule `[data-cp-chamfer]` in `cyberpunk-base.css`. It writes the polygon on the element itself, from `--cp-notch-a` (top-right, defaulting to `--cp-notch`) and `--cp-notch-b` (bottom-left, defaulting to 6px).

Sizes:

| Element | `--cp-notch-a` / `--cp-notch-b` |
|---|---|
| Buttons and chips | 8 / 4 px |
| Panels and personnel cards | 12 / 6 px |
| Shards | 14 / 6 px |
| Credential cards | 22 / 22 px |

Frames:

- The frame is the element's background color, with an `inset: 1px` fill pseudo-element under the same polygon. A plain border would be cut on the diagonals.
- Glow is a `filter: drop-shadow` on an unclipped wrapper.
- Focus uses an inset outline.

`border-left` bars to remove (Cyberpunk only):

- `AboutBento.module.css:384`
- `NodeLine.module.css:158-170`
- `SiteHeader.module.css:746-763`, once checked to be classic-scoped.

### 7.2 Glitch transition

**Trigger: mid-rise.** It reuses the `activeId` from `useSectionSync` (its IntersectionObserver band is `-45% 0px -50% 0px`). The decision lives in a pure, tested function, which a small hook calls from NodeLine.

Guards:

- **Settle:** `activeId` must hold for 90ms before the glitch commits.
- **Cooldown:** 600ms between glitches.
- **Wobble:** returning to the section just left, within 600ms, does not fire.
- **Skips:** jumping more than one section plays one glitch, on the landing section only.
- **Top:** `atTop` never fires.
- **Tracker jumps:** `jumpTo` sets a `jumping` flag. It clears on `scrollend`, with a 1000ms fallback, and then one glitch plays on the destination.
- **First-load deep link:** no glitch, because the entrances play instead.

Desktop (300ms, `steps(1)` frames at 0, 100 and 200ms):

- The arriving backdrop photo gets clip-path bands, plus `translateX` of +6, −4 and +2 px.
- One `aria-hidden` overlay shows 3 cyan and magenta bands at opacity ≤ 0.25, never white.
- The section `h2` jitters 3, −2 and 0 px over 180ms.
- Content opacity never drops below 1.
- There is no "out" half: the receding window keeps `cp-stack-recede`.
- `data-glitch-dir` reverses the band order when scrolling up.

Phones, or `hardwareConcurrency <= 4`: only the heading offset and the stack-edge line, 200ms, with no photo clip-path.

Reduced motion or forced colors: no glitch.

### 7.3 NodeLine tracker

Placement stays: a right rail at ≥56rem × ≥38rem, otherwise a sticky top strip.

Node states:

| State | Look |
|---|---|
| Idle | Hollow 12px diamond, `--cp-border-control` |
| Visited | Cyan fill at 25% |
| Active | Solid `--cp-action` diamond, plus a 20px outer ring. `aria-current` stays the meaning. |

On glitch commit:

- The active dot flicker-locks: opacity 1, .45, 1, .7, 1 over 240ms with `steps(4)`.
- Then the ring settles from scale 1.4 to 1 over 200ms.
- `SYNC 042%` (zero-padded, tabular numbers) jitters ±1 three times over 200ms, written straight to the DOM. It stays `aria-hidden`.

Phone strip:

- Chamfered raised rows replace the `border-left` rows. State shows by shape and weight.
- A row of 6 mini diamonds replaces the meter.

### 7.4 Gig Archive and hologram (V24 resolved)

Shard cartridge:

- Chamfer 14/6.
- Contact-pin strip on the right edge: steel at rest, cyan when lit, so it reads as seated in the port.
- The lit glow moves to a drop-shadow on the `li`.
- Background alpha is at least 0.88.

Emitter preview: the real `public/projects/*.webp` screenshot.

Viewer: no button bar (V24). Navigation is click or swipe on the panels, arrow keys, Esc, and a click outside to close.

Planes:

| Plane | translateZ | Pointer multiplier |
|---|---|---|
| Rear trace | −90 | 0.3 |
| Panel (Fresnel glass) | −40 | 0.6 |
| Foreground HUD brackets | 0 | 1 |

Fresnel and light:

- Fresnel rim: a fixed-gradient layer whose opacity follows the tilt magnitude.
- Text areas stay at least `rgb(4 7 9 / .92)`.
- Cone: two noise-masked layers counter-drift over 6s, and their opacity breathes 0.5 to 0.7 over 4s. Never a flash.
- Motes: 12 on desktop, 6 on phones. They rise for 5–9s, run only while the viewer is open, and pause on `visibilitychange`. Use `lib/particles.ts` if it fits.

Panels:

| Panel | Content |
|---|---|
| `01 Preview` | Screenshot and links |
| `02 What it is` | Problem and solution, features |
| `03 How it works` | A 4-node pipeline from the handoff's verified GitHub study, plus stack chips |
| `04 What I did` | `Owned & built` / `Team seam` / `AI-assisted` |
| `05 Proof & limits` | Validation and limitations |

Pipeline animation:

- A packet crosses each segment in 400ms. Each node lights for 120ms and its label decodes. Total about 2.1s.
- It plays once on entrance. Hovering or focusing a node replays it. It never loops.

Phones (≤760px):

- The tabs become a chamfered segmented strip with scroll-snap: `01 PRV · 02 WHAT · 03 HOW · 04 DID · 05 PROOF`.
- Controls are at least 44×44.

Data: optional, additive `Project` fields.

- `flow?: { label: string; detail: string }[]`
- `ownership?: { owned: string[]; team?: string[]; ai?: string[] }`

Pixel's `CaseStudyDialog` ignores them.

### 7.5 Credentials

These keep V21 navigation (swipe, drag, side-card click, arrow keys, Enter or Space to flip).

| Motion | Spec |
|---|---|
| Deal | Cards start stacked at the center. They arc out on translate and rotate (−6° to 0) with `cubic-bezier(0.34,1.35,0.64,1)` over 560ms, center-out, 70ms stagger. All land within 980ms. |
| Switch | The leading card adds ±2° rotateZ in the travel direction. The perimeter flash is 4 edge spans growing 60ms each. The diagonal beam peaks at opacity 0.3 over 380ms. Flash and beam are skipped if the next switch comes within 250ms, which covers held arrow keys. |
| Flip | The card lifts (translateZ 40px, scale 1.03), then turns rotateY over 420ms `cubic-bezier(0.45,0,0.2,1)`. The foil sweeps in sync. The shadow is its own element and animates opacity only. |
| Tilt | Fine pointer only, max 6°, rAF lerp 0.15, 400ms return. The `--hx` gradient repaint is replaced by a 200%-wide sheen layer moved with `transform`. |

States: rest, hover, focus (inset cyan), front, flipped, hidden.

Reduced motion keeps the existing block: no flash, an instant flip.

### 7.6 Personnel shard

- Cards use chamfer 12/6.
- The current role gets a yellow notch tick and an `ACTIVE` tag, so state isn't shown by color alone.
- Entrance:
  - A scanner head sweeps the line left to right over 700ms while the line draws.
  - Each mark ignites as the head passes: delay `120ms + x% × 6ms`, scale 0 to 1.25 to 1 over 220ms.
  - The years decode over 240ms.
  - Each card rises at its first mark's time. Everything is done within 980ms.
  - The order is chronological. Today `--i` follows array order.
- Focusing or hovering a card brightens its diamond over 160ms.

### 7.7 Secure Comms CLI

Replaces the `CommsConsole` internals.

Look:

- Chamfered panel.
- Prompt colors: `clive@netrunner` in data cyan, `:~` muted, `$` in action yellow.
- Output rows are a two-column grid: an `[OK]`, `[ERR]` or `[INFO]` token, then the message.

Commands:

- Quick-command chips: `email`, `github`, `linkedin`, `resume`, `all`, `clear`. Each is chamfered and at least 44px tall.
- Free typing in the input, at a font size of at least 1rem (this stops iOS from zooming).
- Unknown commands print `[ERR]` with a help hint.

Typing feel:

- The typed command runs 22–48ms per character (seeded), with a 120ms pause after the prompt.
- Output lines print at 4ms per character, with 60ms between lines.
- The whole sequence takes at most 1100ms.
- The block caret blinks 530/530ms three times after typing, then stays solid.
- Any key or click finishes the typing at once.
- The text is in the DOM from the first frame.

Accessibility:

- There is a single `aria-live="polite"` status. No per-character announcements.
- `:focus-within` draws a ring on the console.

### 7.8 Copy

These follow the handoff's "Approved Design Direction" list:

- Remove the 4 intro paragraphs.
- **Identity:** a 2-tier console (telemetry: projects, credentials and live apps; spec strip: location and live time, school, stack focus), plus 3 directives of at most 7 words each, and a `Full Profile` drawer.
- **Loadout:** cut the board-header prose.
- **Personnel:** a one-line legend replaces the 21-word footnote.
- **Credentials:** a unified top bar (filters, the `05 / 10` counter, Credly).

All numbers come from `src/content` (`noHardcodedFacts` test).

## 8. Verification

**Per task:** focused unit tests for the new logic, plus a Pixel snapshot at 0 diffs.

New tests:

- The glitch decision function: settle, cooldown, wobble, skip, jumping.
- The CLI command parser.
- The additive content fields.
- A worst-case contrast check: alpha-composite each text surface over `#fff`, then run the existing ratio function.

**Once, before the final review:** the full suite, lint, build, `test:dist`, `qa:cyberpunk`, and manual passes:

- Screenshots at 375 and 1280 wide for all 6 scenes.
- Keyboard only.
- Screen reader.
- Reduced motion.
- Forced colors.
- Trackpad flick and wobble.

Nothing is pushed without Clive's OK.

## 9. Left to the builder

- Exact file split of the new hook and the CLI parser.
- Whether `particles.ts` and `conduits.ts` fit the motes and the pipeline, or need a small local version.
- Per-scene scrim values that meet the contrast rule. Change only the values; the scrim structure stays.

Builder check skipped to save tokens (Clive's token-thrift rule, same as the 2026-12-02 spec). Each implementer stops with NEEDS_CONTEXT instead of guessing.
