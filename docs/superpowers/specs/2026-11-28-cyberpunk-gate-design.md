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
