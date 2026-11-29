# Cyberpunk entry gate and identity shard (roadmap Phase 3): design

- **Date:** 2026-11-28
- **Status:** draft for Clive's approval
- **Plan:** AEGIS `02-Projects/Portfolio/Portfolio Cyberpunk Redesign Roadmap.md`, Phase 3
- **Builds on:** Phase 2 shell, `docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md` (decisions D1–D13), branch `feature/cyberpunk-shell`

## 1. Intent

Pixel is the default, so recruiters land there. Visitors who choose **Switch to Cyberpunk** should get a signature moment, the reward for exploring:

1. A full-screen **gate** shows Clive's **holographic profile**.
2. A **"Dive into the net"** button plays a **shard sliding into a socket**.
3. The hologram **breaks into points and data streams**.
4. The visitor is "in": the hologram **docks into the hero** at the top of the portfolio.

It must stay original (no game assets), skippable, accessible, and fast, and it must never get between a recruiter and the content.

## 2. Decisions

From the Phase 2 design (D3, approved by Clive 2026-11-27):

- Same URL; a full-screen layer over the portfolio.
- Cyberpunk only; Pixel never shows it.
- Shown on **every new visit**, at most **once per browser session**.
- **Skippable.**
- Under reduced motion it becomes a quick fade.
- Direct section links (`/#projects`) **skip** it.
- "Switch to Pixel" is available on the gate.
- The hero information stays in the page, so no-JS visitors, screen readers, and search engines lose nothing.

New in this session (Clive, 2026-11-28):

| # | Decision |
|---|---|
| G1 | **Photo:** the cut-out PNG Clive provided (433×577, real transparency). The subject is about 219×316px, so the hologram portrait is shown **at most about 320 CSS px tall** to stay sharp. |
| G2 | **Motion "A":** as the hologram materializes, it **swings in once** from a side angle and settles facing forward. After that it **tilts gently toward the pointer** (≤ 6°, damped) and **stops when the pointer stops**. No full rotation (a flat photo shows a thin edge and a mirrored back), and no continuous motion. |
| G3 | **Landing "A":** the dive ends with the hologram card **docking into the hero spot** at the top of the page; the portfolio continues below. Proposal accepted by Clive: if the gate opens while the visitor is **mid-page** (switching from Pixel while reading), the hologram dissolves and the visitor **stays where they were**. |
| G5 | **Dive ending "A": the points re-form you in the hero.** The particles stream toward the hero card's portrait spot; the hero portrait fades in as they arrive, while the name, role, and buttons glide down into the hero. "Dissolve, then reform as the portfolio." About 2.1s in total, still skippable. |
| G4 | **Approach "B":** an HTML/CSS card (3D transforms) plus a **small canvas particle effect** that samples the photo's real pixels into points for the dissolve. **No new dependency, no WebGL.** Falls back to a fade if canvas is unavailable or motion is reduced. |

## 3. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| A. Pure CSS (fade, scanline wipe, blur) | Lightest, but can't truly "break into points" | Kept as the fallback |
| **B. CSS card + 2D canvas particles** | Real point-cloud dissolve from the photo's pixels; a few KB of code; runs only during the dive | **Chosen** (Clive) |
| C. WebGL / three.js | Richest; ~150 KB+ dependency, heavier on phones; the roadmap allows WebGL only after a stable CSS version, and only measured | Possible later upgrade, not this phase |

## 4. Goals, non-goals, anti-goals

**Goals**
- The gate reads as a hologram profile, with name, role, and availability legible from the first frame.
- "Dive into the net" feels like plugging in: shard into socket, then a burst of data.
- The hero becomes the same holographic identity card (roadmap "identity shard"), so gate and page are one object.
- Skippable at any moment. Instant under reduced motion. Never shown twice per session.

**Non-goals (later phases)**
- Section arrival animations (D13).
- Sound (Phase 7).
- The Cyberpunk companion.
- WebGL.
- Changes to Pixel.

**Anti-goals (failure even if it "works")**
- A recruiter can't reach content quickly.
- Text unreadable during the animation.
- Keyboard or screen-reader users trapped or confused.
- Layout shift when the gate closes.
- Motion that loops or won't stop.
- Anything that looks like a copied game screen or logo.

## 5. Design

### 5.1 When the gate shows

A pure function decides (unit tested):

```
shouldShowGate({ design, seenThisSession, hash, scriptsOk }) →
  design === 'classic' && !seenThisSession && hash is empty or '#top' or '#main'
```

- **`seenThisSession`** is `sessionStorage['portfolio:gate-seen'] === '1'`. Read/write go through the existing safe storage helpers (`readValue` / `writeValue` in `src/lib/preferences.ts`). If storage is blocked, the gate shows once per page load.
- **Triggers:**
  1. **Page load** with a saved `classic` preference.
  2. **Switching Pixel → Cyberpunk** with the button. If the gate hasn't been seen this session, it opens immediately after the switch.
- **When it's marked seen:** on dive completion, on skip, and on "Switch to Pixel" from the gate. Every exit counts.
- **Direct section links** skip it and do *not* mark it seen.
- **Dock or stay** (builder-check answer; Claude Code's call). At the moment the dive finishes, measure the hero identity card. If **at least 50% of it is in the viewport**, the particles re-form into it (G5). Otherwise they dissolve in place, and the scroll position is never changed. This is a separate pure function, `shouldDock(cardRect, viewportHeight)`. It covers reloads that restore a mid-page scroll, too.

### 5.2 Gate layout (Cyberpunk palette, Phase 2 tokens)

```
┌───────────────────────────────────────────────────────────┐
│ CLV-04 // NETRUNNER PROFILE                 [Switch to Pixel] │  ← telemetry (red), ghost button
│                                                           │
│                    ╱ ░▒▓ hologram ▓▒░ ╲                    │  ← portrait ≤ 320px tall, cyan
│                   [  scanlines · glow ]                   │     tint, scanlines, wireframe
│                    ╲_________________╱                    │     frame, floor glow
│                        ┌─[socket]─┐                       │  ← empty socket (cyan outline)
│                                                           │
│                  CLIVE OWEN S. BENITO                     │  ← Chakra Petch, cold white
│             Full-stack & front-end developer              │  ← yellow (role)
│                  ■ Open to internships                    │  ← status chip
│                                                           │
│            [ ◆ DIVE INTO THE NET ]    Skip intro           │  ← yellow primary + text link
└───────────────────────────────────────────────────────────┘
```

- **Backdrop:** void with the Phase 2 red grid and scanlines, and a faint radial cyan glow behind the portrait.
- **Hologram layers** (back to front, CSS 3D, `perspective: var(--cp-perspective)`):
  1. cyan glow
  2. thin wireframe frame (CSS borders/SVG, original geometry)
  3. the photo, tinted cyan with a CSS filter/blend, ~85% opacity
  4. scanlines
  5. a soft "floor" light ellipse under the figure
- **Text** is plain HTML, never inside the canvas or the 3D-transformed layer, so it stays sharp and readable.
- **Phones:** the same stack, the portrait scaled to fit (≤ 45vh), the button full width.

### 5.3 Motion

| Phase | What happens | Duration | Reduced motion |
|---|---|---|---|
| **Materialize** (on open) | Portrait swings from `rotateY(-35deg)` to `0`, opacity 0 → 1, scanlines build top-down; text appears with a short opacity step (no typing effect) | ~1.2s, `--cp-ease-glide` | Everything appears instantly |
| **Idle** | Portrait tilts toward the pointer: max 6° on X/Y (`--cp-tilt-max`), damped (lerp per frame), **only while the pointer moves**; fine pointer only | rAF loop runs only while moving, stops after ~200ms still | None |
| **Dive**: shard | A small original **shard** (angular yellow chip with red contacts, SVG) slides from the button into the **socket**; the socket lights cyan | ~0.45s | Skipped |
| **Dive**: dissolve | Canvas samples the photo's opaque pixels into ~1,500 points (fewer on small screens or ≤ 4 CPU cores), in cyan/white. The gate portrait is hidden the moment the points appear (they *are* the portrait now). The points scatter outward with a sideways "data stream" drift, and the gate backdrop fades out to reveal the page | ~1.0s | Replaced by a ~200ms fade |
| **Reform** (when `shouldDock`) | The same points stream into the **hero portrait's** rectangle and fade as the hero portrait fades in underneath them (G5). At the same time the **name block** (name, role, status, buttons) glides into the hero's name block via a View Transition (`view-transition-name: identity-name` on both; the gate's copy is removed in the transition callback so the name exists once per snapshot) | ~0.6s | Instant |
| **Mid-page** (not `shouldDock`) | No reform: the points fade where they are, the gate closes, and scroll position is preserved | ~0.3s | Instant |

The canvas is a fixed, full-viewport layer **outside the dialog**. It's added to the page when the dive starts, so it can keep drawing while the dialog closes, then it's removed when the points finish.

- **Skip and Esc** cancel any phase immediately: the canvas stops and is removed, and the gate closes.
- **Focus after any exit** (builder-check answer; Claude Code's call): one rule. Focus returns to the element that had focus when the gate opened, which after a design switch is the design button (now "Switch to Pixel"). On a page load there's no such element, so focus moves to `<main>` with `focus({ preventScroll: true })`. Focus never causes a scroll.
- No motion loops. Nothing moves after the dock except pointer tilt in response to the pointer.

### 5.4 The identity shard hero (Cyberpunk only)

- In Cyberpunk, the hero renders the **same identity card component** the gate uses (`IdentityCard`). **Nothing in the hero is dropped** (builder-check answer; Claude Code's call):
  - the hologram portrait
  - the name, as the existing `KineticName` `h1` with id `hero-heading`
  - the role
  - "Open to internships"
  - the **headline sentence**
  - the existing CTA buttons ("View projects", "Download résumé (PDF)")

  The stats strip stays Pixel-only, as today. `SoundPrompt` is untouched (Pixel-only). In the gate, the card shows the name as plain text (not a heading), plus role and status. The headline and CTAs appear only in the hero.
- It keeps the pointer tilt (G2). **There's no swing-in** on page load if the gate didn't play, so it's static and readable.
- Layout: the card centered or slightly left of center, with the telemetry tag `CLV-04 // NETRUNNER PROFILE` above it. Phase 2's recolored hero layout is replaced in Cyberpunk only. Pixel's hero markup is untouched (conditional render, like Phase 2).
- The card reserves its final size before the image loads (explicit `width`/`height`), so there's no layout shift.

### 5.5 Accessibility

- The gate is a **modal `<dialog>`** opened with `showModal()`, so the page behind is inert. It's `aria-labelledby` the name line and `aria-describedby` the role.
- The **name in the gate is not a heading**; the page keeps its single `h1` in the hero.
- **Initial focus** goes to "Dive into the net". Tab order: Switch to Pixel → Dive into the net → Skip intro. **Esc = skip.**
- The canvas and all decorative layers are `aria-hidden="true"`. The photo `alt` comes from `profile.photo.alt`, updated to describe the new photo.
- **Contrast:** text pairs reuse the Phase 2 tokens, all ≥ 4.5:1. Text sits on the void background, never over the glow at reduced contrast.
- **Forced colors:** the gate shows plain text and buttons with system colors; the hologram gets an outline.
- **No-JS:** the gate never renders (it needs React), so the page shows the hero directly.

### 5.6 Assets

- **Separate from Pixel** (builder-check answer; Claude Code's call). The new photo is a **Cyberpunk-only** content field, e.g. `profile.hologram: { src, alt, width, height }`, with its own alt text describing the new photo (white turtleneck, glasses, smiling). `profile.photo`, its alt text, and `og-image.jpg` stay exactly as they are, so Pixel and link previews don't change.
- **Source:** Clive's cut-out photo (currently in Claude Code's session scratchpad as `assets/clive-cutout.png`; it is committed to the repo in the first build task). Cropped to the subject plus ~8% margin (about 240×340), exported as **PNG with transparency**, kept at that size (no upscaling), and stored in the repo (e.g. `src/assets/identity/clive-hologram.png`, imported so Vite fingerprints it).
- **Credit:** `docs/credits.md` lists it as Clive's own photo.
- **Original art:** the shard and socket are original SVG/CSS geometry. No game logos, fonts, sounds, or UI copied.

### 5.7 Performance

- **The canvas** exists only during the dive. It samples the photo once (an offscreen canvas `getImageData` on the already-decoded image) and runs one rAF loop for ≤ 1.2s, then is removed.
- **Particle budget:** `min(1500, round(area / 400))`, halved when `navigator.hardwareConcurrency <= 4`.
- **No new dependency.** CSP is unchanged: canvas needs no new source, and images are same-origin.

## 6. Verification

- **Unit (`npm test`):**
  - `shouldShowGate` truth table
  - the particle sampler: given an alpha array, returns points only from opaque pixels, respects the budget, and is deterministic with a seed
  - tilt clamp/damping math
  - the session flag read/write with blocked storage
- **Browser (extend `qa:cyberpunk`):**
  - the gate shows on a Cyberpunk load and not on a second load in the same session
  - it doesn't show in Pixel or for `/#projects`
  - initial focus on Dive; Esc skips; Skip works; "Switch to Pixel" from the gate goes to Pixel and marks seen
  - after a dive from a page load, the hero card is in place, the gate is gone, and focus is on `<main>` without scrolling
  - after a dive or skip opened by switching, focus is on the design button
  - the hero portrait is visible after the reform (G5)
  - reduced motion: the gate closes with a fade only, no canvas created
  - switching Pixel → Cyberpunk mid-page opens the gate, and scroll is preserved after dive or skip
  - no layout shift > 0.01 from the gate closing
- **`qa:csp`:** 0 CSP violations and 0 console errors with the gate (load and dive).
- **Pixel:** snapshot 0 differences, the hover comparison unchanged, `qa:companion` passes.
- **Manual:** watch the full sequence at desktop and phone sizes, keyboard-only, and with reduced motion.

## 7. Left to the builder

- Exact keyframes, easing within the tokens, and particle visuals (size, colors, drift curves) within §5.3.
- Component and file structure, within the ownership model (Cyberpunk-only markup gated on `design === 'classic'`).
- The crop margin and export details.
- The SVG geometry of the shard and socket (original, simple, angular).

## 8. Refinement: neural insertion and handoff (approved by Clive, 2026-11-28)

Clive's review of the first build: the shard isn't physical or impactful; the gate-to-hero change reads as one screen replacing another; Dive and Skip have equal weight; the text fades in like any site. Phase 3 isn't finished until these are fixed. This section **supersedes** the shard, reform, name-glide, and button rows of §5.2–5.3 and the View Transition part of G5. Everything else above stands.

### 8.1 Decisions (Clive)

| # | Decision |
|---|---|
| R1 | One continuous "neural insertion and handoff" sequence: eject → align → insert and lock → power pulse → dissolve → handoff → landing. The insertion visibly triggers the rest. |
| R2 | The gate name uses the hero name's typography (same font and Mixed Case, smaller), so the handoff is one object scaling into place. No more UPPERCASE gate name. |
| R3 | The handoff is a measured direct animation of matching card regions (FLIP), **not** View Transitions. |
| R4 | No camera zoom or push-in. It may be proposed later; never built without Clive's approval. |
| R5 | "Dive into the net" is the unmistakable primary action; "Skip intro" sits underneath as small, quiet text, still keyboard-accessible with a ≥ 44×44 px target. "Switch to Pixel" stays in the header. |
| R6 | Text reconstructs (scan bands, brief signal offset and glyph scramble, snap into alignment) instead of fading. The real text is never rewritten; the drama is in `aria-hidden` copies. |

From the brief, kept as requirements: original visuals only; CSS 3D + 2D canvas, no WebGL, no new dependency; mid-page scroll preserved; reduced motion gets the final state at once (or a brief fade) with no shard, particles, scramble, bands, or camera movement; Pixel unchanged.

### 8.2 Sequence (≈ 2.8 s; Skip/Esc stop any beat at once)

| Beat | Time (ms) | What happens |
|---|---|---|
| Eject | 0–150 | The Dive button presses in. The shard, which now sits inside the button as its icon, lifts out of its port. |
| Align | 150–400 | It rises to just above the socket, turns to the socket's keyed angle, and holds for a moment, visibly lined up. |
| Insert and lock | 400–600 | It slides down into the socket, decelerating, overshoots 1 px, and snaps back (lock). The contacts flash white, then cyan. |
| Power pulse | 600–920 | The socket lights. Circuit traces run from the socket's ends up the card's sides into the frame's bottom corners; the brackets light bottom to top; a scan line sweeps down the portrait. The sweep reaching the bottom starts the dissolve. |
| Dissolve and reveal | 920–1700 | The photo breaks into points (unchanged look). The page is revealed through an opening that grows from the card's center outward, not by a whole-screen fade. |
| Handoff | 1120–2400 | The frame and the name, role, and status lines move and scale, each to its own hero position. The points stream into the hero portrait. |
| Landing | 2250–2800 | The hero portrait scans in under the arriving points; the hero lines reconstruct where the gate lines landed (name → role → status → headline → buttons); the gate is removed once its copies sit on the hero's, so there's no swap moment. |

**Mid-page** (hero less than half on screen): eject → align → insert → pulse → dissolve, the opening reveals the page, the gate lines break up where they are, and the points fade in place. No handoff; scroll unchanged.

**Reduced motion or no canvas:** the 200 ms fade, as before.

### 8.3 Layout and buttons

- **Order, top to bottom:** header (tag, Switch to Pixel) → portrait → name block → socket → Dive → Skip intro.
- **Dive:** about 64 px tall, larger type, full width on phones (up to about 22rem elsewhere), a brighter yellow glow, and a port holding the shard on its left.
- **Skip intro:** small muted text centered under Dive, underlined, with padding that makes a ≥ 44×44 px target. Focus starts on Dive; Tab order is Dive → Skip → Switch to Pixel. The dialog cycles focus; Esc skips.

### 8.4 Text reconstruction

- For each line, short-lived `aria-hidden` copies sit over the real element, one per horizontal band (3 bands).
- The bands appear top to bottom, offset sideways by a few pixels, showing scrambled glyphs (≈ 150 ms). They then snap into alignment with the real glyphs.
- The real line becomes visible and the copies are removed. Each line takes ≤ 400 ms, staggered about 70 ms.
- The real elements' text is never changed; only their opacity is held while the copies play.
- It runs on the gate's arrival and on the hero's landing. The buttons reconstruct by bands without scramble.

### 8.5 Implementation calls (Claude Code; Clive may overrule)

- **Canvas in the dialog:** the particle canvas now lives inside the dialog (the top layer), since the gate stays open until the landing. The rule "canvas outside the dialog" no longer applies.
- **Veil:** the gate's background moves to a veil layer inside the dialog. The opening is a radial mask whose radius is a registered custom property (`@property --gate-aperture`). Browsers without `@property` reveal at once.
- **Traces:** an `aria-hidden` SVG drawn with a growing stroke.
- **Shard path:** the shard's keyed path (eject, align, insert points) and the handoff deltas (center-to-center translate plus scale; text scale from the font-size ratio) are pure, unit-tested functions.
- **Stages:** the dialog exposes its current beat as `data-stage` (`eject`, `align`, `insert`, `locked`, `pulse`, `dissolve`, `handoff`, `landing`), for styling and for QA.
- **Cleanup:** on completion or cancellation, every temporary canvas, SVG, copy, inline style, and attribute is removed; one cleanup list in `dive.ts` owns all of them.
- **Removed:** the View Transition code and its `data-dive` CSS.

### 8.6 Added verification

- **Visible alignment:** the shard is lined up with the socket before insertion starts.
- **Order:** the insertion finishes before the dissolve begins.
- **Hierarchy:** Dive is clearly primary; Skip comes after it in the DOM and sits below it; Skip's target is ≥ 44×44 px.
- **Continuity:** at every frame of the dive, identity text is visible somewhere (gate lines, reconstruction copies, or hero lines). There's never a blank or unrelated frame.
- **No duplicate accessible text:** the real identity text never mutates, and every copy is `aria-hidden`.
- **Leftovers:** after completion, and after Skip/Esc at every beat, there are no temporary attributes, inline styles, canvases, SVGs, or copies left.
- **Frame captures:** desktop and phone, covering insertion, activation, dissolve, handoff, reconstruction, and the final hero. Plus keyboard-only, reduced motion, double activation, hidden-tab timer fallbacks, and mid-page scroll.

## 9. Second refinement: a realistic shard and a visible first load (approved by Clive, 2026-11-28)

Clive's review of §8: the arrival plays too fast to see on a first visit, and the shard should look and behave like the shards in the game and the series. Research (principles only, no assets): a shard is a small translucent or smoked storage card with a glowing interior and a metal contact edge, read by pushing it into a recessed port. This section **supersedes** the shard and socket visuals of §5.2/§8.3 and the arrival timing of §5.3. Everything else stands.

### 9.1 Root cause (verified, cold load in a fresh profile)

| Load | Gate opens | Swing-in | Photo ready |
|---|---|---|---|
| Normal | 256 ms | 283–1482 ms | 274 ms |
| Throttled (~1.6 Mbps) | 1253 ms | 1290–2490 ms | **2962 ms** |

- **Not tied to the photo:** the arrival starts when React mounts, not when the photo is ready. On slower first visits it finishes before the photo exists.
- **`document.fonts.ready` is unreliable:** it resolved before the display font was even requested, so text copies can be measured with fallback-font metrics.
- **Too short:** even when fast, the arrival is over about 1.5 s after the page opens.

### 9.2 Decisions (Clive, "Approve both")

| # | Decision |
|---|---|
| S1 | **The shard is a physical object:** smoked-glass shell, carbon grip cap with a yellow index stripe, a cyan data core inside, and brass contacts on a keyed corner. Original SVG/CSS. |
| S2 | **The socket is a recessed port:** a beveled plate, a dark keyed slot, a bezel lip, and a status light that goes red → amber → cyan. |
| S3 | **The shard really enters the port:** the part inside the slot disappears behind the bezel. |
| S4 | **Physical motion:**<ol><li>The shard lifts from the Dive button lying sideways and rotates upright to match the key.</li><li>It holds over the slot while two guide ticks line up.</li><li>It pushes in to a short detent, then makes a final push with a 1 px overshoot click.</li><li>Contact sparks, then the light turns cyan.</li><li>A **read** beat: the core fills with light and a telemetry line types "SHARD ACCEPTED // IDENTITY".</li><li>Then the power pulse continues as in §8.</li></ol> |
| S5 | **No impact jolt** (R4 stands). |
| A1 | **The arrival waits for the photo and the display font**, capped at 2.5 s. Meanwhile a boot line ("ESTABLISHING LINK…") shows on the dark gate; nothing plays over an empty frame. |
| A2 | **A slower, staged arrival (about 2.6 s):**<ol><li>The hologram projects up from a scanline and swings in over about 1.6 s.</li><li>The name, role, and status reconstruct after the portrait lands.</li><li>The Dive port lights once to draw the eye (no loop).</li></ol>Dive and Skip work from the first frame. Reduced motion and forced colors: everything appears at once once ready. |

### 9.3 Implementation calls (Claude Code)

- **Readiness:** `settleWithin(promises, ms)` (pure, tested) races `img.decode()` and `document.fonts.load('800 1em "Chakra Petch UI"')` against 2.5 s. The card mounts hidden and is given `materialize` only once that settles.
- **The shard in the button:** it lies rotated −90° in the button's port. The flight copy starts at the same center and rotation, and turns upright during the align beat.
- **Clipping at the slot:** the insertion clips the flight shard at the slot's top line, animated in the same keyframes as its movement, so the part inside is hidden.
- **Geometry:** `shardPath` gains a `detent` point and an insertion `depth` (60% of the shard's height).
- **New beat:** `read` is added between `locked` and `pulse`. The readout text is decorative (`aria-hidden`).

### 9.4 Amendment: 3D neck-port insertion with a zoom (Clive, 2026-11-28)

Clive chose **"Hologram's neck"** over a port on the card, approved the design, and added: **zoom into the photo so the shard reads large**, and **make the shard 3D and realistic**. This supersedes S2 (the card port) and S4's motion. It also lifts R4 for this one zoom, which Clive explicitly asked for. S1's look stays, rebuilt in 3D.

| # | Decision (Clive) |
|---|---|
| N1 | **The port is on the hologram's neck, under the right ear** (the viewer's left), set into the hologram's 3D plane. The port on the card is removed. |
| N2 | **The shard is a real 3D object:** a thin slab whose front, back, edges, cap, and contact edge are separate faces, so its thickness shows when it turns. |
| N3 | **Insertion like slotting a shard:**<ol><li>The shard flies up beside the neck and yaws so its edge shows.</li><li>It levels with the port, contacts pointing at the neck.</li><li>It holds while guide ticks align.</li><li>It pushes in to a detent, then makes the final push with a 1 px overshoot click.</li><li>The part inside the neck disappears at the port rim; only the grip cap stays outside.</li></ol> |
| N4 | **Lock and read:**<ol><li>The rim flashes, with contact sparks.</li><li>The hologram glitches for about 0.2 s: two scanline slices jump and snap back.</li><li>The core lights.</li><li>"SHARD ACCEPTED // IDENTITY" types beside the neck.</li></ol>The power pulse then ripples out from the port. The circuit traces to a card port are removed. |
| N5 | **Zoom:**<ul><li>The card pushes in, centered on the neck port, while the shard approaches.</li><li>It holds through insertion and the read.</li><li>It eases back out during the pulse, before the dissolve.</li><li>Reduced motion: no zoom (plain fade, as before).</li></ul> |

**Implementation calls (Claude Code):**
- **Port position:** a fraction of the photo, about (0.35, 0.36), measured under the right ear above the collar and confirmed with frame captures.
- **Shared zoom:** the shard flies inside the gate's stage, so it zooms together with the hologram. The zoom is a transform on the stage, with its origin at the port.
- **Clipping without flattening:** the clipping that hides the inserted part sits on a wrapper *around* the 3D shard, because `clip-path` would flatten its 3D faces. It's switched on only from the insert beat.
- **Glass:** the faces use layered gradients: smoked glass, a moving specular sheen, brighter glass edges, a carbon cap with a chamfer highlight, and brass contacts with a highlight. Still no WebGL, no images, no new dependency.

### 9.5 Amendment: a side port on the card (Clive, 2026-11-28, "Approve design")

Clive asked for the shard to go **into a port that juts out of the card**, not into the neck, and for the port to be **on the side**. This supersedes N1. N2–N5 stay, with "the neck" read as "the side port".

| # | Decision (Clive) |
|---|---|
| P1 | **A port housing sticks out of the card's side** (a dark-metal block with a keyed slot, a status light, and the yellow index stripe). The neck port on the hologram is removed. |
| P2 | **The shard slides into it sideways** (edge-on, then lined up, then two pushes until only the grip cap shows). Lock sparks, the glitch, the "SHARD ACCEPTED // IDENTITY" readout (now centered above the port), the pulse, the dissolve, and the handoff are unchanged. |
| P3 | **The camera zooms and pans** so the port moves toward the middle of the screen, leaving room for the shard to approach on a phone too. |

**Implementation calls (Claude Code; approved with the design):**
- **Side:** the card's **left** edge, level with the middle of the photo, the side the shard already comes in from (Clive may switch it to the right).
- **At rest:** the housing sits folded flush with the frame and extends outward when Dive is pressed, so it reads as part of the card.
- **Camera math:** a pure `cameraFor(port, view, need, maxZoom)` returns the zoom and pan. The zoom is as close as 2.2× while the shard's approach (left of the port) and the readout fit on screen; the pan centers that span horizontally and puts the port at mid-height.
- **Readout:** centered above the port, measured before the zoom so the camera can make room for it.

### 9.6 Amendment: a smaller shard that seats in a real slot (Clive, 2026-11-29, "Approve design")

Clive asked for the shard and port to **connect properly**, to be **smaller**, and to look **realistically designed**. He approved the design after seeing a still preview (current vs proposed, lined up and seated). P1–P3 stay.

| # | Decision (Clive) |
|---|---|
| Q1 | **Smaller:** the shard is 24 × 60 × 5 px (was 32 × 82 × 7), and the camera stops at 1.8× (was 2.2×). |
| Q2 | **A real slot:** the housing is a machined 3D block (40 long, 34 tall, 14 deep) with a slit in its outer end cut to the shard's cross-section (26 × 7) with a lit bevel lip, a yellow key notch, a dark throat with cyan light deep inside, two screws into the rail, and the status light on its front. |
| Q3 | **Connected:** the housing and the shard share one 3D space, so the shard passes through the slit and the housing's front plate hides the inserted part (no clip at an edge). Seated, only the grip cap and a sliver of glass stay outside. |
| Q4 | **A slight turn:** the housing (and the shard once lined up) is angled toward the viewer, so the slit face shows. |

**Implementation calls (Claude Code):**
- **One 3D space:** during the dive the flying shard is a child of the port's rotated "world" (inside the hologram's 3D context), so the browser's depth sorting does the hiding. The clip wrapper is removed.
- **From screen to port space:** the shard's start (the Dive button) and the approach points are converted into the world's coordinates with the inverse of its rotation (`DOMMatrix`), on the card's plane, so the flight starts exactly over the Dive button. On the way, the shard's orientation turns from screen-flat to the world's angle.
- **The world's origin is the slit's center,** so its rotation never moves the point the camera and readout measure.
- **The portrait is raised above the name block and Dive button during a dive,** so the shard (now inside the card) isn't drawn behind the button at the eject beat.
- **Depth:** 65% of the shard's length goes in (39 px), which fits inside the 40 px housing.
