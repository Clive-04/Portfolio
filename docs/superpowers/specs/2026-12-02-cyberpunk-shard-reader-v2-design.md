# Cyberpunk Shard Reader v2: frame and section content (spec amendment)

**Status:** approved by Clive, 2026-12-02 ("approve the spec, write the plan").
**Amends:** `2026-11-29-cyberpunk-shard-reader-design.md` (SR1–SR11). Where the two disagree, this one wins.
**Branch:** `feature/cyberpunk-interactions` (local).
**Mockups (reference, not code):** `.superpowers/brainstorm/1517-1796059019/content/layout-v3.html` (frame and photos) and `.superpowers/brainstorm/282-1796213359/content/` (`content-identity-v3`, `content-archive`, `content-archive-holo`, `content-loadout` and `-scale`, `content-personnel`, `content-credentials-v2`, `content-comms`).

## 1. Intent and why

Clive, 2026-12-01: the sidebar "doesn't fit": it reads as a generic sidebar and it scrolls. His original idea was progress dots on the side. He also wants each section to look real and immersive, with its own background, and content that is interactive instead of "a wall of text that users will just pass by". Each section must use a different interaction ("the design should not be repetitive").

## 2. Decisions

| # | Decision | Source |
|---|---|---|
| V1 | **No sidebar.** The hologram ID card docks in the hero. A right-edge **node line** marks the six sections: labels grow on hover and focus, a fill shows progress, and the current node is lit. Content is full width. Supersedes SR2, SR3 and SR11's placement. | Clive, "A" (2026-12-01) |
| V2 | **Résumé and Email** stay one click away: two compact buttons docked under the node line. The hero and contact keep their full buttons. | UI Designer mockup; Claude Code's call |
| V3 | **Section backgrounds:** one free-license photo per section, matched to its subject: a developer's night desk (hero and Identity), a code monitor (Gig archive), an RGB keyboard (Loadout), books under a lamp (Personnel), a fingerprint scanner (Credentials), a network patch panel (Comms). A CSS effects layer goes on top: the token color grade, a faint edge fringe, haze, scanlines, fog, and a dark scrim so text stays at 4.5:1 or better. No Cyberpunk 2077 or Edgerunners material. | Clive, "free-license photos", `layout-v3` "better" |
| V4 | **Identity:** Concept "dossier" v3. The portrait keeps natural color (cool cast, cyan rim, no red duotone on the face). The hero line holds the name, the role and an "Open to internships" tag. Seven readouts (location, live Manila time, stack focus, projects, credentials, live apps, base) each reveal a context line on hover or focus. The bio is three short lines; "Read full profile" expands the rest. | Clive, "A", then v2 and v3 feedback |
| V5 | **Identity arrival:** plays once at 30% in view, about 1.6 s. The portrait scans in, the name decodes, the readouts flicker on and count up, and the lines decode. A replay control exists in the mockup only. | Clive, v3 |
| V6 | **Gig archive:** the **shard rack** (closed state) stays. Inserting a shard projects the project as a **hologram** above the rack, with its details as synced holo panels; switching shards de-resolves and re-resolves; eject collapses the projection. This replaces the ledger rows and the projection viewport from Task 10, and the case-study dialog for Cyberpunk. | Clive, "B" plus hologram feedback (2026-12-02); final look pending `content-archive-holo` |
| V6a | **Archive start state:** the closed shard rack, with no auto-insert and no inline preview. Clicking a shard, or pressing Enter on it, opens the full-screen hologram viewer (V6d). Supersedes the earlier "Auto-insert gig 01". | Clive, "don't auto insert" (2026-12-02) |
| V6d | **Full-screen hologram viewer:** the screenshot keeps its original colors, with light hologram cues only (edge glow, faint scanlines, slight fringe, a flicker on open, pointer tilt). It is one huge hologram (about 90vw × 80vh), and the page behind blurs and dims. All content lives inside the hologram: its first page is the screenshot, and Next replaces it with the detail pages (the image does not stay on screen), each swap resolving holographically inside a fixed frame. Detail pages sit on a dark translucent fill at 4.5:1 or better, body 18–20 px. The pages are 01–07 (← → buttons and keys, swipe, a step index, wheel). A strip of all gigs plus Prev and Next switches projects. X, Esc or the backdrop closes it, and focus returns to the shard. It is a real modal: background inert, focus trapped, a live region announcing slide and project changes. | Clive, 2026-12-02 |
| V6b | **Archive sizes:** the hologram dominates the open view (about 640–720 px wide at 1280; full width on phones). Panel body text 17–18 px (16 px minimum), labels 13 px or more, title about 32–40 px, stack chips 14 px or more. The rack may shrink to a slim strip while a shard is open. | Clive, "texts are too small and the image is also too small" |
| V6c | **Archive details tell the story in order,** read top to bottom: 01 Overview (title, one-line summary, status, team and role, Live and Code), 02 Problem, 03 What I built, 04 Key features, 05 Tech stack, 06 Proof (validation), 07 Limits. Long fields scroll inside their panel (keyboard-focusable), as in the approved mockup; superseded "collapse with more" (Clive, 2026-12-03, "Keep scrolling"). Prev and Next come last. | Clive, "so users can properly understand what the project is all about" |
| V6e | **The viewer is a layered 3D hologram (supersedes V6d's single flat screen):** CSS 3D only. The screenshot panel (original colors) sits front and center; the seven detail panels float around it at depth and angle, dimmer and blurred further back. Next/Prev, the keys, swipe, the index, or clicking a side panel pulls that panel to the front at full size (focus pull); the rest recede. Pointer tilt up to about 3.5°, stopping when the pointer stops. Effects play once: an edge scan during moves, an arrival glitch, emitter light, static frame grain, a hover edge glow, corner ticks and a "Link stable" readout. Only the front panel is reachable by keyboard and screen reader. Phones: a shallow swiped card stack. Reduced motion or forced colors: one flat panel. Reference mockup `content-archive-holo-v7.html`. | Clive, "Iron Man JARVIS, floating layered panels"; v5 "looks great" |
| V6f | **The rack is part of the hologram:** shards are holo panels (cyan edge, corner ticks, grain, an ID readout, a status tag, a port), wired by circuit traces to a dormant on-page floor emitter with static readouts. Hover or focus lights the trace and flickers a ghost preview; Enter or click sends a packet down the trace into the emitter. | Clive, v6 "section works now" |
| V6g | **Open, close and switch are one continuous motion (about 1.4 s):** the page emitter itself glides from the section to the stage (FLIP from its on-screen rect); packet, flare, rings, cone and panel lift overlap on shared easing; the backdrop blur and dim fade in over about 0.7 s; the shard's trace stays lit while open; close is the exact reverse. `scrollbar-gutter: stable` keeps the page from shifting when it locks. | Clive, "smoother and more connected" (v7) |
| V6h | **Hologram text font:** Chakra Petch (already self-hosted) for detail text, titles and labels, 19 px body on desktop. | Clive, "Chakra Petch" |
| V13 | **Section-to-section transition (approved 2026-12-04, mockup `.superpowers/brainstorm/1985-1796372796/content/section-transitions-v2.html`):** sections stack with `position: sticky`; as the next section rises from the bottom, the current one recedes (scale ~0.9, slides back, dims, slight blur, scanline veil) via CSS scroll-driven animations, with a passive scroll-listener fallback where unsupported. Scroll stays native: no snapping, timers or wheel capture; a small extra hold distance before the next section rises. Each section plays its own one-time content entrance on arrival. Reduced motion and forced colors get a plain page. Supersedes the earlier "no pinned screens" anti-goal for this specific, non-hijacking form. | Clive, "make a mock-up first"; "that mockup is good already" |
| V14 | **One section per window:** on screens at least ~600 px tall, every section is exactly one viewport tall and never changes height on interaction (Skills panel scrolls inside; Identity's full profile opens as an in-section drawer; the badge fan scales to the height). Where fitting would push body text under 16 px or targets under 44 px (short screens, phones), a section may be taller and scrolls before receding. | Clive, "fit one section into one window" |
| V7 | **Loadout:** an **implant chip** whose sectors are the six slots (SR10 names unchanged). Projects sit on a **project bus** beside the chip, a filterable list showing the first 8 (6 on phones) then "+N more", so it scales to more projects. Selecting a sector, skill or project lights the connections both ways. Sectors show skill counts. | Clive, "A" plus "won't get too crowded" |
| V8 | **Personnel shard:** a **data tape** scrubbed with a slider, arrow keys or tick marks. It plays education, organizations and "Now: seeking an internship". Credentials appear only as small ticks that link to `#certifications`. | Clive, "A"; overlap call by the UI Designer |
| V9 | **Verified credentials:** a **holo badge wallet**. Chips in a fan; the front shows title, issuer (text mark only), date and kind; the back shows dates, ID, kind, skills and the real Verify link. A filter by kind with counts, a position counter and an index strip let it scale to 20+. | Clive, "holo badge wallet" |
| V10 | **Secure comms:** a **terminal handshake**. Running a channel command prints a short handshake, then the real address with Open and Copy (copy confirmed on screen and to screen readers). | Clive, "A" |
| V11 | **No repeated interaction** across sections: dossier reveal, rack and hologram, chip linking, tape scrubbing, wallet flip, terminal. | Clive |
| V12 | **Copy:** text wording is settled after implementation, in Clive's review before merge. Mockup wording (for example the shortened bio lines) is provisional. | Clive, 2026-12-02 |

## 3. Goals, non-goals, anti-goals

**Goals**
- Each section is understood in a few seconds, and invites one interaction.
- Recruiters still reach Projects, Résumé and Email in one click from anywhere.
- It scales as Clive adds projects, skills and credentials.

**Non-goals:** sound and the Cyberpunk companion (Phase 7), replay (Phase 8), WebGL, new facts.

**Anti-goals** (unchanged from the base spec, plus):
- Pixel's look, DOM or behavior changing.
- Content that exists only in an animation, on hover, or on the hologram.
- Perpetual motion, scroll-jacking, unreadable text over photos.
- Any two sections sharing one interaction.

## 4. Approaches considered

- **Frame:** A (card in the hero, right node line) was chosen over B (a slim 4rem rail with a mini hologram) and over keeping the sidebar without its scrollbar. A matches Clive's original dot idea and frees the full width for the photos.
- **Backgrounds:** free-license photos were chosen over CSS/SVG-only scenes (which looked less real) and over WebGL (heavier, and it would undo the no-WebGL rule).
- **Section content:** two concepts per section were mocked up; the picks are in §2. Rejected: a ledger with tabs (Archive A), a matrix table (Loadout B), a record console (Personnel B), a signal tuner (Comms B), a scanner bay and an audit log (Credentials).

## 5. Design

### 5.1 Frame
- The hero holds the single `h1`, the hologram ID card (V4 content lives in `#about`, the hero card shows name, role, status and the portrait) and the hero actions.
- **Gate docking:** the gate docks onto the hero card **only when the page is at the top** at the moment the gate closes, at 64rem and wider. Otherwise (deep link, restored scroll, narrow screen) it releases in place, as SR9 already does on narrow screens. Measure the card with tilt off and reserve its size so layout shift can't move the target mid-flight.
- **Node line:** a `nav` labelled "Sections", fixed to the right edge, six plain hash links with `aria-current="location"` driven by `useSectionSync`. Labels are visible on hover and focus; under 56rem it becomes a compact top bar with a "Nodes" menu (the existing strip menu behavior, `aria-expanded`, Esc closes and returns focus).
- Under `(max-height: 30rem)` and at 200–400% zoom the node line collapses to the top bar (WCAG 1.4.10).
- `ReaderRail`'s sidebar layout is retired. Its menu, sync readout and display controls move into the node line and top bar.

### 5.2 Section photos
- Six self-hosted WebP files, about 800 px wide, with the color grade baked in at download time (no live SVG filter). The hero's is loaded eagerly; the others lazily per section.
- Clive approved downloading the six `layout-v3` photos (2026-12-02, "Yes, download all six"). Each credit (photographer, Unsplash page, license) is recorded in the repo. Any other photo still needs his OK.
- The effects layer is CSS only: scanlines, fog and a scrim. Pointer parallax is off on touch and under reduced motion.
- Forced colors: no photo or effects, plain Canvas background.

### 5.3 Section content
- Every animated piece has its real text in the DOM from the start; the animation is visual only.
- Every reveal has a keyboard and focus path. Closed or hidden panels are `inert`.
- Reduced motion: instant states. Forced colors: no decorative layers.
- The data comes from `src/content`. No new facts.
- **Archive hologram (V6):** the hologram is decorative (`aria-hidden`, `alt=""`). The details panel carries the real content and the screenshot's real alt text. Enter inserts and focus moves to the project title; Esc ejects and focus returns to the shard. The Task 10 pieces that survive (the reading-band logic, decode-before-swap, the Safari-safe on-screen check) are reused where they fit.
- **Loadout (V7):** the chip's live region announces one concise summary per selection, not every trace.
- **Credentials (V9):** arrow keys move through the fan, Home and End jump, Enter or Space flips, Esc flips back, and focus lands on Verify after a flip. Without 3D (reduced motion) the faces swap.

## 6. Verification

Each step ends with `npm test`, lint, types, build, `test:dist`, the affected QA groups (the QA suite gains `--only` groups), and the Pixel appearance snapshot. The full `qa:cyberpunk` runs once per task, before its final commit. The Pixel state fingerprint, `qa:companion` and `qa:csp` run at milestones or when a file Pixel renders changes.

New checks:
- one `h1`, one nav "Sections"; no sidebar and no scrollbar in any frame element
- the node line marks the right section while scrolling, and its labels appear on focus
- the gate docks only from the top at 64rem and wider, and releases in place otherwise
- every section's interaction works by keyboard alone, and reduced motion shows final states
- text contrast at least 4.5:1 over every photo, measured per section
- photos: under 64rem, only the visible section's photo has loaded
- no horizontal overflow at 320 px and at 400% zoom

## 7. Builder check (Frontend Developer subagent, 2026-12-02)

Clive answered two questions: V6a (auto-insert gig 01) and the photo downloads (§5.2).

Claude Code settled three as calls:
1. **The hologram is CSS only** (the screenshot with a tint, scanlines, glow, fringe and tilt; no WebGL, no extra images). Its details panels are the full Cyberpunk case study: they carry every field (F01–F14), so Cyberpunk no longer opens `CaseStudyDialog`. Pixel's dialog is untouched. The reading-band observer is dropped from the archive; the auto-insert uses a one-time in-view trigger.
2. **Phones:** the hologram stays, full width, stacked above the panels without leader lines, as in the mockup. The wallet and the chip follow their 375 mockups (the chip uses the project bus layout).
3. **No interim builds:** Loadout, Personnel and Credentials go straight to their v2 designs. The sidebar is replaced in the frame step. Task 10's archive code is replaced, reusing its decode-before-swap and the Safari-safe on-screen check.

## 8. Left to the builder
- Exact token values for the node line, the photo crops and the scrim strength per photo.
- The step order inside each task.
- Which Task 10 code is reused in the hologram archive.

## 9. Amendment, 2026-12-04: Clive's live review (V15–V24)

Clive reviewed the built site after Task 12 step 2 and approved this list on 2026-12-04. It runs before the Task 12 final review. Only the Personnel shard and Secure Comms copy the mockup `.superpowers/brainstorm/1985-1796372796/content/section-transitions-v2.html`. Nothing else in that mockup is a reference.

- **V15. Refresh and scroll feel.**
  - A load or refresh without a `#hash` starts at the top, and every entrance plays again.
  - Each window holds for about half as long before the next one rises: `HOLD` goes from 0.28 to about 0.14 of the viewport. Clive tunes the final value by feel.
  - Scrolling stays native.
- **V16. Entrances everywhere.**
  - Gig Archive, Cyberware Loadout, Personnel, Credentials and Secure Comms each get an entrance when they rise into view. Today only Identity has one.
  - Each entrance plays once per page load, and takes 1.2 s or less after the section is in view.
  - Reduced motion shows the final state at once.
- **V17. Identity shard.**
  - The entrance is slower (about 1.6× its current length), so it can be watched.
  - The local time ticks live, with seconds, aligned to the second. Pixel's clock is unchanged.
  - Hover or keyboard focus on a readout item slides its small detail text out and grows it to a readable size: at least 14 px, at least 4.5:1. Reduced motion means no movement, only the size change.
- **V18. No hero.**
  - The hero window is removed, so Identity is window 1 (6 windows).
  - The gate shard docks onto Identity's portrait card under the same rule (`canDock`: wide layout, from the top only).
  - Clive's name in Identity becomes the page's only `h1`.
  - The hero code is deleted. Pixel is unchanged.
- **V19. Loadout details panel.**
  - The left core stays as built.
  - The right panel is redesigned, after research into cyberware and loadout interfaces (ideas only, no game assets) and 2–3 mockups. Clive picks one.
  - It must show each category, its skills and the projects that use them clearly, and stay content-driven.
  - **Picked (Clive, 2026-12-05): wiring board (mockup C, improved).**
    - Skills in a left column, the category's projects in a right column, joined by circuit traces (90° bends, square ports, one vertical lane per skill). Every real link is drawn faint at rest.
    - Picking a skill lights its traces (one-time draw-in) and its projects and dims the rest; picking a project lights the skills it used. Each skill shows its project count; each project its skill count.
    - Board only (Clive, 2026-12-05 live review): no proof strip under it. The header holds the category, its themed tag, the blurb and a "N skills → M projects" count. Skill rows are compact (32px, pointer layout); project targets stay ≥44px. The panel shows whole with no inner scroll: one 800px-tall screen at 1200px wide and up, otherwise the Skills window grows. The core column is slimmer (17–19rem) so the board has room.
    - Phones (≤45rem): no traces; each skill is a row with its count, and the picked row opens its project tags, which jump to the archive and focus that project's shard.
    - Reduced motion: no draw-in. Forced colors: traces use system colors. Project targets ≥44px.
  - Every Cyberpunk section uses a smaller left gutter (3rem) and a wider column (78rem) where the node rail shows, for more working space (Clive, 2026-12-05); the right edge still clears the rail.
- **V20. Personnel shard = mockup.**
  - A horizontal timeline with year marks and a tick per credential date.
  - Three record cards under it, built from `src/content` (education, organizations, the current status), with a staggered entrance.
  - It replaces the Data Tape.
- **V21. Credentials navigation.**
  - The Prev / Flip / Next bar is removed. This replaces the 2026-12-04 sticky-bar decision.
  - To move: swipe on touch, or drag with a pointer. Clicking the left or right card moves in that direction. Clicking the center card flips it.
  - Arrow keys move, and Enter or Space flips. The side cards are real buttons with accessible names.
  - Targets are at least 44 px.
- **V22. Secure Comms = mockup, with clearer links.**
  - The terminal bar, the boot lines and one `:ping` row per channel, from `src/content`.
  - Each row is a clear link or button: a channel icon, the address, a visible "open ›" cue, the corner-bracket hover, and a focus and pressed state. Copy feedback stays where a row copies.
- **V23. Sound effects (last).**
  - Before adding any sound, list every clickable element in Cyberpunk and group them by role: navigation, open, close, toggle or flip, link out, copy, page step. Clive approves the list.
  - Each group gets a distinct short sound in the existing Web Audio system (`src/lib/sound.ts`). There are no audio files and no new dependencies.
  - The sounds follow the existing sound preference, which is off until the visitor turns it on. Pixel's sounds are unchanged.

- **V24. Gig Archive polish (Clive, 2026-12-06; runs before V23).**
  - Hovering or focusing a shard shows a larger preview of that project.
  - A better "link" animation between the shard and the hologram (read as the conduit trace that lights from the rack to the emitter; Clive confirms at task start).
  - The hologram viewer loses its button bar (Previous / Next project, Close, the project list, Previous / Next panel), which feels cheap. The hologram itself is improved, and navigation moves into it: for example click or swipe on the panels, arrow keys, Esc and a click outside to close. Every action stays reachable by keyboard and screen reader.
  - 2–3 mockups first; Clive picks before the build. Pixel unchanged.

Builder check skipped to save tokens (Clive's token-thrift rule). Each task's implementer stops with NEEDS_CONTEXT instead of guessing.
