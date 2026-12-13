# Phase 5 validation record

Results of the release-candidate checks. Status values: **Passed**, **Failed**, **Not run**, **Blocked**.

## Run 1 — 2026-11-22 (automated)

Target: local production build (`npm run build` + `vite preview`). The Vercel security headers in `vercel.json` are not served by `vite preview`, so they are checked in Phase 6 on the deployed URL.

### Build and dependencies

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | Passed |
| Type check and build | `npm run build` | Passed |
| Dependency audit | `npm audit` | Passed — 0 vulnerabilities |
| CI on push | GitHub Actions | Passed on `bab1bb4` |

### Links

Every external URL in `src/` was requested with `curl -L`.

| Link | Result |
|---|---|
| CareerTrack live site, SmartFeather live site | Passed (200) |
| GitHub: profile, CareerTrack, Pedalya, SmartFeather, Pasa-Buy-Project | Passed (200) |
| GitHub: `Clive-04/Pasa-Buy` | Failed (404) at first; the owner made the repository public again the same day, and it now returns 200 (Passed) |
| Credly profile and all 8 Credly badge pages | Passed (200) |
| Certiport verification | Passed (200) |
| LinkedIn | Not verifiable by script (LinkedIn answers bots with status 999); check by hand |
| Résumé PDF (`/Clive-Owen-Benito-Resume.pdf`) | Passed — served as `application/pdf`, both download buttons present |
| `target="_blank"` links | Passed — all have `rel="noopener noreferrer"` |

### Browser checks (headless Edge and headless Chrome, Playwright + axe-core 4.10)

48 checks, all **Passed** in both browsers after the fixes below.

- **axe-core (WCAG 2.2 AA + best practice):** no violations on the whole page at 1280px and 390px, on all six skills tabs, or in any of the four open case studies.
- **Keyboard:**
  - The first Tab reaches a visible "Skip to content" link, which moves focus to `<main>`.
  - All 34 tab stops have a visible focus style and stay clear of the sticky header once scrolled to.
  - Skills tabs: Arrow keys, Home and End work, with wrap-around. Tab leaves the tab list for the panel.
  - The ticker's pause button toggles with Enter or Space, and the drift animations really stop.
- **Case-study dialog:**
  - Focus moves into the dialog on open, and the dialog is named by the project title.
  - Tab never reaches the page behind. Native modal behavior: after the last control, focus passes to the browser UI, then wraps back.
  - Next opens the next case study. Escape closes it, and focus returns to that project's card.
- **Mobile menu (390px):**
  - Opens with Enter (`aria-expanded`), and Escape closes it, returning focus to the toggle.
  - Closed links are hidden and cannot be tabbed to.
  - The case study opens as a bottom sheet that fits the screen.
- **Reduced motion (`prefers-reduced-motion: reduce`):**
  - No animations are running after scrolling, and all content is fully visible.
  - The case study opens and closes instantly, and the pause button is hidden because nothing moves.
- **Default motion:** every scroll-revealed block ends fully visible.
- **Layout:** no horizontal scrolling at 320, 390, 768, 1024 or 1440px.
- **Other:** no console errors, all images load, one `<h1>`, `lang`, title and description present.

### Lighthouse 12.6 (headless Edge, production build)

| | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Mobile | 72 | 100 | 100 | 100 |
| Desktop | 97 | 100 | 100 | 100 |

Mobile performance is held back by Total Blocking Time. On this machine it varied between 0.9 s and 2.7 s across repeated runs of the **same** build. The trace shows the blocking task is the main thread waiting on the compositor/GPU for the first frame; JavaScript itself takes about 0.2 s. A/B runs with the grain, backdrop blur, masks or individual animations switched off did not separate from that noise. Headless Edge draws in software here, which exaggerates paint cost, so no design change was made on this evidence. **Re-measure with PageSpeed Insights on the deployed URL and on a real phone (Phase 6).**

Desktop CLS is 0.075 (the "good" threshold is 0.1), coming from the tech ticker as the web font swaps in.

### Fixed during this run

1. **Header overflowed at 320px** (WCAG 1.4.10 reflow: a 1280px screen at 400% zoom). The full name plus the Menu button needed about 341px. Below 22rem the name is now visually hidden but still in the link, so screen readers hear it; above that, it shrinks with an ellipsis instead of overflowing.
2. **Closed case-study dialogs downloaded every screenshot on page load.** Dialog images are now `loading="lazy"`.
3. **Screenshots converted from JPG to WebP** (same 1600×768): 294 KiB → 131 KiB.
4. **No `robots.txt`**, so the HTML page was served in its place. Added `public/robots.txt`, and SEO is now 100.

## Run 2 — 2026-11-22 (pre-deploy CSP check and production)

### CSP before deploying

`dist/` was served locally with the exact headers from `vercel.json`, and every interactive part of the page was exercised while listening for `securitypolicyviolation` events.

- **Found:** Vite inlined the 1.7 KB Cyrillic-ext font subset as a `data:` URI, which `font-src 'self'` blocks (a console error on the live site).
- **Fixed** in `vite.config.ts`: fonts are never inlined.
- **After the fix:** 0 violations, 0 console errors, and 48/48 checks pass under the real headers.

### Production: https://clive-benito.vercel.app/

| Check | Result |
|---|---|
| HTTPS | Passed |
| `http://` → `https://` | Passed (308 permanent redirect) |
| Security headers: CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, HSTS | Passed (all six served) |
| Deployed build matches `main` | Passed (asset hashes identical to the local build of `b5a1f9b`) |
| Résumé PDF, sharing image, robots.txt, screenshots, favicon | Passed (200 with correct types) |
| Compression | Passed (JS served at 85 KB) |
| Full suite against production (Edge and Chrome) | Passed (48/48 each) |
| CSP violations / console errors on production | Passed (none) |
| PageSpeed Insights API | Not run — the shared anonymous API quota was exhausted; run it at pagespeed.web.dev |

Lighthouse 12.6 from the test machine against production:

| | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS |
|---|---|---|---|---|---|---|---|
| Mobile (3 runs) | 67–73 | 100 | 100 | 100 | 1.4–1.5 s | 1.6–1.7 s | 0 |
| Desktop | 79 | 100 | 100 | 100 | 0.4 s | 0.4 s | 0.075 |

Load metrics are good: 170 KiB in total and LCP under 2 s on simulated slow 4G. The performance score is again pulled down only by Total Blocking Time, which swung from 1.5 s to 4.6 s across identical runs. This is the local-CPU noise described in Run 1.

## Run 3 — 2026-11-22 (manual, by the owner)

| Check | Result |
|---|---|
| NVDA (Windows): headings list, skills tabs and table, case-study title on open, "opens in a new tab" announcements | Passed |
| Real phone: menu, bottom-sheet case study, skills table, résumé download, motion smoothness | Passed |
| LinkedIn link, opened by hand | Passed |
| Browser zoom to 400% on a laptop | Passed — nothing cut off |
| Windows "Animation effects" off (Settings → Accessibility → Visual effects), browser restarted | Passed — sections appear without fading or sliding, the ticker is still and its pause button is hidden, and the case study opens and closes instantly |
| Firefox and Safari/iOS | Not run — skipped by the owner; Chromium (Edge, Chrome) and the phone browser were covered |

### PageSpeed Insights

[Mobile report](https://pagespeed.web.dev/analysis/https-clive-benito-vercel-app/8k6gdzlxz2?form_factor=mobile) · [Desktop report](https://pagespeed.web.dev/analysis/https-clive-benito-vercel-app/8k6gdzlxz2?form_factor=desktop), captured 2026-11-22 1:41 PM GMT+8 with Lighthouse 13.6.0.

| | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|---|---|---|
| Mobile (Moto G Power, slow 4G) | 100 | 100 | 100 | 100 | 0.9 s | 1.5 s | 0 ms | 0 | 1.1 s |
| Desktop | 100 | 100 | 100 | 100 | 0.2 s | 0.3 s | 0 ms | 0 | 0.4 s |

This settles the Total Blocking Time question from Runs 1 and 2. On Google's hardware TBT is 0 ms, so the 1–4.6 s seen locally came from the test machine drawing in software, not from the site. There is no field (CrUX) data yet, because the site is too new to have enough real-visitor traffic.

Remaining suggestions (none affect the score): about 38 KiB of unused JavaScript, possible image savings (29 KiB on mobile, 116 KiB on desktop), and one render-blocking request (about 150 ms on mobile).

## Result

Phase 5 is complete. Every check passed except Firefox and Safari/iOS, which the owner chose to skip.

## Open items found

- ~~`github.com/Clive-04/Pasa-Buy` returns 404.~~ Resolved on 2026-11-22: the owner made the repository public again, and the link returns 200.

## Run 4 — 2026-11-25 (pixel redesign shell, branch `feature/pixel-theme`, automated)

Scope: the pixel shell only (tokens, fonts, sidebar, mobile menu, display controls, sound switch, first-visit sound prompt). The page sections are not restyled yet, so this is not the release gate; the full Phase 5 set (NVDA, real phone, 400% zoom, PageSpeed, Firefox/Safari decision) is repeated for Day and Night before Pixel ships.

### Commands

| Command | Result |
|---|---|
| `npm run lint` (oxlint, `--deny-warnings`) | Passed, 0 warnings |
| `npm test` (Node test runner) | Passed, 27/27 |
| `npm run build` (`tsc -b && vite build`) | Passed |

### Browser checks (headless Edge, Playwright + axe-core 4.10, `dist/` served with the `vercel.json` headers)

Three looks (Classic, Pixel Day, Pixel Night) × three widths (1280, 390, 320 px), plus reduced motion at 1280 px: 12 runs, **137 checks passed, 0 failed**.

| Check | Result |
|---|---|
| `data-design` / `data-color-theme` applied from saved choices before React loads | Passed |
| CSP violations, console errors | 0 in every run |
| Horizontal scrolling at 1280, 390, 320 px | None |
| axe-core WCAG 2.0/2.1/2.2 A and AA | 0 violations in every run |
| Skip link is the first Tab stop and moves focus to `main` | Passed |
| Narrow menu: hidden links leave the Tab order, Tab enters the open menu, Escape closes it and returns focus to the button | Passed (Classic and Pixel) |
| Pixel header controls at least 44 px tall | Passed after fix `fc086ea` (brand link was 36 px) |
| Pixel: fixed 240 px sidebar at 1280 px, top bar with menu button at 390/320 px | Passed |
| Pixel: Pixelify Sans on `h1`, Plus Jakarta Sans on paragraphs | Passed |
| No `AudioContext` created on page load (sound never autoplays) | Passed in every run |
| First-visit sound prompt shown in Pixel, never in Classic | Passed |
| Reduced motion: no running animations | Passed |

Also checked by hand in the in-app browser: the Pixel mode switch keeps keyboard focus when the layout changes; Day/Night and sound choices persist across reloads; "Not now" removes the prompt, moves focus to `main`, and it stays dismissed after reload; turning Sound on creates the audio context inside that click, and each action plays its own cue (dialog open 3 notes, close 2, section link 1). Sound output itself was not listened to.

Known and expected at this stage (superseded in part by Run 5): the hero, sections, and footer still use Classic shapes and a few hard-coded teal decorative colors (orbit rings, glows, status pill) until the R4 section restyle.

## Run 5 — 2026-11-25 (R4 batch 1: shared pieces and hero, automated)

Scope: pixel section headings with motif labels, pixel buttons, squared chips, and the pixel hero (status pill, title banner, halftone portrait, stats strip). Commits `f149f55` to `0a95be1`.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 28/28 (the new globe icon adds one grid test) |
| `npm run build` | Passed |
| Browser suite from Run 4 (same 12 runs: Classic, Day, Night × 1280/390/320 px, plus reduced motion) | **137 passed, 0 failed**: 0 axe violations, 0 CSP violations, 0 console errors, no horizontal scrolling |

New color pairs, measured before use (WCAG 2.x): vermilion label on the Day band 5.01:1, white on vermilion 5.63:1, navy on Night coral 6.71:1, coral on the Night band 6.28:1. Motif labels and section numbers are hidden from assistive technology, so headings read "Skills", "About", and so on.

Screenshots (headless Edge, reduced motion) were reviewed for Day and Night at 1280 and 390 px. Classic was checked to be unchanged: no motif labels, original headings, orbit rings, and the unfiltered photo. The halftone portrait is CSS-only over the unchanged `public/profile.jpg`.

Not covered yet: the remaining sections (Projects and the case-study dialog, Skills, About, Certifications, Résumé, Contact, footer) still carry Classic shapes and some hard-coded teal decoration; the moving technology list between the hero and About is unchanged.

## Run 6 — 2026-11-25 (R4 batch 2: Projects, automated)

Scope: pixel project cards and the case-study dialog (CSS only; markup, evidence, links, and dialog behavior unchanged). Commits `c80e54b` and `52f6a85`.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 28/28 |
| `npm run build` | Passed |
| Browser suite (Run 4's 12 runs, plus new dialog checks in the 9 runs without reduced motion) | **155 passed, 0 failed** |

New dialog checks, run in Classic, Day, and Night at 1280, 390, and 320 px: opening a case study from the keyboard moves focus inside the dialog; axe finds 0 violations in the open dialog; Escape closes it and focus returns to its "View case study" button.

Screenshots reviewed: the project grid (Day, 1280 px) and the open dialog (Day 1280 px, Night 390 px). Screenshots stay whole at 25:12. The Classic green window dot and teal glows are replaced in Pixel by vermilion, yellow, and cobalt; the projects' own screenshots keep their real colors as evidence.

Noted, not a regression: on the phone bottom sheet, headless Edge draws the dialog's reserved scrollbar space as a solid strip at the right edge. Classic shows the same strip, and phone browsers overlay their scrollbars, so it should not appear on a real phone; confirm during the R6 real-phone check.

## Run 7 — 2026-11-25 (R4 batch 3: Skills, About, technology strip, automated)

Scope: pixel Inventory (Skills), Adventurer card (About), and the moving technology strip; CSS only. Commits `96269d0`, `7a21bdb`, and `7433029`.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 28/28 |
| `npm run build` | Passed |
| Browser suite (as in Run 6) | **155 passed, 0 failed** |

Screenshots reviewed: Skills (Day 1280 and 390 px; the Backend tab at Night to confirm AI-Assisted cells), About (Day 1280, Night 390), and the strip (Night 1280).

- AI-Assisted marking: Built is a filled pixel circle and AI-Assisted a hollow pixel ring, with the same "Built / AI-Assisted" key; table cells still announce "Used", "AI-assisted", or "Not used".
- Layout decision: in Pixel, About's numbers tile is hidden because the hero stats strip already shows the same three counts; Classic keeps it. The counts are still computed from `src/content/*`.
- The Classic teal fills and glows in these components (the "Looking for" gradient, matrix dot glows, clock dots, marquee stars) are replaced in Pixel by cobalt, yellow, and navy.

Not covered yet: Certifications (Emblem case), Résumé (Save file), Contact, and footer.

## Run 8 — 2026-11-25 (R4 batch 4: Certifications, Résumé, Contact, footer, and a font fix; automated)

Scope: pixel Emblem case, Save file, footer rule, and a legibility fix for Pixelify Sans. Commits `096b4de`, `35cca36`, `afbdb79`, and `566fb9a`. This completes the R4 section restyle.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 28/28 |
| `npm run build` | Passed |
| Browser suite (as in Run 6, font check updated to the new family name) | **155 passed, 0 failed** |

Legibility defect found and fixed: at weights above about 500, Pixelify Sans closes its capital "C" so it reads as "O" ("Clive" looked like "Olive"; "CERTIFICATIONS" like "OERTIFIOATIONS"). A glyph sheet at weights 400, 500, 600, and 700 confirmed it. The pixel design now uses the same self-hosted files registered as "Pixelify Sans UI" with `font-weight: 400`, so bold requests clamp to 400, synthetic bold is off, and the hero name no longer sets per-letter weights in Pixel. Screenshots after the fix show "Clive Owen S. Benito" and "CERTIFICATIONS" correctly. The contact email and the footer copyright stay in their readable fonts (monospace and Plus Jakarta Sans), so the address and name can't be misread.

Other checks: exam-certification emblems are vermilion and course badges cobalt, each with a yellow verified tick that is not clipped; every Verify link is at least 44 px tall in Pixel; verification links and wording are unchanged.

## Run 9 — 2026-11-25 (interface sound coverage, automated)

Reported by the owner: Skills, Certifications, and Contact buttons made no sound. Cause: the shared listener only handled section links, downloads, and dialogs. Fixed in `9c22aa3`, `528e620`, and `3af54bd`; the rule for which control plays which cue is now `src/lib/soundFor.ts` with unit tests.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 34/34 (6 new `soundFor` tests) |
| `npm run build` | Passed |
| Browser suite (as in Run 6) | **155 passed, 0 failed** |
| New click-through check: every control with sound on, counting scheduled notes (navigate 1, confirm 2, back 2, open 3, download 4) | **22 passed, 0 failed** |

Covered: sidebar and footer section links, Day/Night (no double cue), skill tabs by click and arrow keys (silent when the same tab is clicked), project Live and Code, opening, Next, and closing a case study, Credly and Verify, the résumé download, Contact Email/LinkedIn/GitHub, the technology-strip pause, the phone menu open/close, and two controls with sound off (silent). Two bugs found by this check and fixed: the phone menu cues were reversed, and Next played the dialog close and open cues on top of navigate.

## Run 10 — 2026-11-25 (more distinct sounds, automated)

Owner request: the sounds felt repetitive; links that open another tab and the Skills buttons should each sound different. Added three original cues in `5267ed5` (notes can now slide between pitches) and routed controls to them in `6149836`:

| Cue | Controls |
|---|---|
| external (upward sweep + sparkle) | LinkedIn, GitHub, Verify, Credly, project Live and Code |
| tab (soft dipping note) | Skill category tabs, by click or arrow keys |
| page (double tick) | Case-study Previous / Next |

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 37/37 (new tests: the new cues differ from every other cue; new-tab links map to external) |
| `npm run build` | Passed |
| Browser suite (as in Run 6) | **155 passed, 0 failed** |
| Click-through check, now identifying each cue by its pitches rather than counting notes | **22 passed, 0 failed** |
| Sound lab in headless Edge | 0 errors |

How the cues sound has still not been judged by ear; the owner tunes them in the sound lab.

## Run 11 — 2026-11-25 (About icons, stronger hover, pixel favicon; automated)

Owner request before shipping: icons on the About section, a more noticeable hover on cards and buttons, and a favicon that matches the design. Commits `b303a2c`, `745dfa2`, `b1fb018`, and `b75c2fc`.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 45/45 (eight new icon grids) |
| `npm run build` | Passed; `dist/favicon.svg` present |
| Browser suite (as in Run 6) | **155 passed, 0 failed** |
| Sound click-through (as in Run 10) | **22 passed, 0 failed** |

- About (Pixel only, decorative, hidden from assistive technology): ID card, briefcase, map pin, and star icons, plus generic symbols on the focus chips (atom, TS block, bolt, accessibility figure). Icons were reviewed on a sheet at 16, 32, and 64 px; the first atom drawing was redrawn twice before it read clearly. Classic About was checked to be unchanged.
- Hover (Pixel only): cards lift 4 px onto an 8 px hard shadow with a cobalt keyline, also on keyboard focus inside a card; buttons and small controls lift 2 px onto a 4 px shadow. Screenshots mid-hover were reviewed in Day and Night; Night uses a mid-blue hover shadow because the near-black one was not visible on navy.
- Favicon: a 16 × 16 pixel "CB" tile in the approved palette, reviewed at 16, 32, and 64 px on light and dark browser tabs.

## Run 12 — 2026-11-25 (R6 manual release checks, by the owner)

Reported by Clive; recorded as stated, not re-run by Claude Code.

| Check (Pixel Day and Night) | Result |
|---|---|
| NVDA screen reader | Passed |
| Real phone, including the case-study sheet | Passed |
| 400% browser zoom | Passed |
| Windows "Animation effects" off (reduced motion) | Passed |
| PageSpeed Insights | Passed |
| Firefox | Not run: the owner does not have Firefox installed |
| Safari / iOS | Not run: no access |

Sound: the owner listened and found the cues too quiet (audible only at 60–80% system volume). Fixed in `5936825` (master level 0.05 → 0.15, triangle notes lifted 1.6×); a re-listen at about 30% is still to confirm. Layout: the About bio card had a large empty area under its text on wide screens; fixed in `d7a04ef` by moving Focus to a full-width row.

## Run 13 — 2026-11-25 (Pixel becomes the main design, automated)

Pixel is now the default for first-time visitors (`28e9fff`), and Classic is a "Switch to Classic" button instead of a "Pixel mode" switch. A saved Classic choice is still honoured. Preview image redrawn in `b0ff86e`.

| Command | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 47/47 (defaults now Pixel; a saved Classic choice is kept; the pre-paint script matches `DEFAULT_DESIGN`) |
| `npm run build` | Passed |
| Browser suite, now with a first-visit run (nothing saved) at 1280, 390, and 320 px | **212 passed, 0 failed**; first visit lands on Pixel with the sound prompt |
| Design button, keyboard only | Enter switches Pixel → Classic → Pixel, focus stays on the button, its label updates, the choice is saved and survives a reload, 44 px tall |

Remaining: Firefox is untested on real hardware.

## Run 14 — 2026-11-25 (Day/Night diamond wipe, automated)

Owner request: replace the color fade when switching Day/Night. The new theme is now revealed through a diamond that grows from the pressed button in ten steps over 600 ms (View Transitions API); color transitions are switched off during the change so nothing fades.

| Check | Result |
|---|---|
| `npm run lint` / `npm test` / `npm run build` | Passed / 47 of 47 / Passed |
| Browser suite and sound click-through | **212 passed, 0 failed** and **22 passed, 0 failed** |
| Wipe, motion allowed (headless Edge) | One view transition with the `theme-diamond-wipe` animation (600 ms); color transitions `0s` during the switch; Night applied and saved; the switching flag is removed afterwards; 0 CSP violations, 0 errors |
| Wipe, reduced motion | No view transition; the switch is instant (no fade); Night applied and saved |
| Halfway screenshot | The diamond edge is visible part-way across the page |

Found during the check: the first version sized the diamond at 300vmax, so it covered the screen within one step; the radius is now computed from the button to the farthest screen corner. Browsers without View Transitions (including current Firefox) switch instantly. Automated Firefox checks are possible with Playwright's Firefox build if the owner approves downloading it.

## Run 15 — 2026-11-25 (scrolling pixel companion, local motion preview, automated)

Owner approved sprite sheet v7.2; this run covers the integration on `feature/pixel-companion` for the next checkpoint (local Day/Night motion preview). Not merged, pushed, or deployed. Headless Edge driven over the DevTools protocol (scratch script), dev server, 1280 × 800 unless noted.

| Check | Result |
|---|---|
| `npm run lint` / `npm test` / `npm run build` | Passed / 91 of 91 (19 new route tests) / Passed |
| Route at 1280 | Ledges found: hero/marquee edge, Projects, the Pasa-Buy card top, Skills, Résumé, Certifications, Contact, footer. Skipped as unsafe: About (no clear 64 px above), CareerTrack and the second card row (gap smaller than the sprite). Walks down where the lane is clear (Projects → card, Résumé → Certifications, Contact → footer); teleports elsewhere |
| Never covers content | Every route box is checked against every text line (6 px margin), link/button/control (8 px, for focus rings) and image (2 px). Card screenshot: feet on the card border, clear of the "Completed" badge and the intro text |
| Day / Night | Day: no rim needed. Night: 1-sprite-pixel light rim visible on the route and in the sidebar slot |
| Bottom of page | Teleports into the sidebar mark: "CB" tile hidden, thumbs-up sprite at 1× beside the name; brand link and name unchanged |
| Scrolling back up | 400 px up: slot plays the teleport out, "CB" returns exactly as before, the sprite reappears on the route |
| Fallbacks | 800 px wide, reduced motion (also at the bottom), and Classic: no sprite, no `data-companion`, "CB" visible. Live switch wide → narrow → wide stops and restarts cleanly |
| Keyboard / screen reader | Sprite is one empty `aria-hidden` element, not focusable; tab stops unchanged (52) |
| Case-study dialog | Opens as modal above the sprite (top element at the sprite's position is the dialog) |
| 125% display scaling | 3 device pixels per sprite pixel (2.4 CSS px), positions snapped to device pixels |
| Layout shift / overflow | CLS 0.0011 with and without the companion (already present before it); no horizontal overflow |
| Performance (same scripted scroll to the bottom and back, 2 runs each, baseline = commit 37999fe) | No long tasks either way. Script 96 → 109 ms, style 185 → 205 ms, all tasks 1468 → 1640 ms over ~15 s of scrolling. Route measure ≈ 5 ms, only on resize/layout change (debounced). JS bundle 88.45 → 94.96 kB gzip (sprite sheet inlined) |
| Console / CSP | 0 errors in every scenario |

Not yet checked: Firefox and Safari/iOS (not installed), a real screen reader, 320 px / 400% zoom (the companion is off below 56rem, so these fall under the narrow fallback). No teleport sound was added; the optional sound cue is still open.

## Run 16 — 2026-11-25 (companion stays docked; speech bubbles; automated)

Owner requests: once the companion reaches the name it stays there until the page is reloaded, and he introduces sections in speech bubbles. Same headless Edge setup as Run 15, 1280 × 800, Day and Night.

| Check | Result |
|---|---|
| `npm run lint` / `npm test` / `npm run build` | Passed / 94 of 94 (3 new bubble-placement tests; docking test now expects it to stay) / Passed |
| Stays docked | Docked at the bottom; still docked after scrolling back to the top, and after a narrow → wide restart of the companion. A reload starts him on the route again |
| Lines said (scroll top to bottom) | All 7 reachable: start, Projects, project card, Skills, Résumé, Certifications, Contact; each once per visit (back at the top, no repeat). About has no clear spot at this width; the footer line was dropped (he docks before reaching it) |
| Bubble never covers content | Checked at every change of the bubble (shown, moved): 0 overlaps with text lines, links, buttons, images, or focusable elements. It sits above his head, or to his left when text is above, or is skipped |
| Day / Night | Day: navy text on the surface colour with a navy keyline. Night: cream text on raised navy with the light keyline |
| Console / CSP | 0 errors |

Bubbles are `aria-hidden` like the sprite: they are flavour, and each section's own heading and intro already carry its content. Lines live in `src/content/companion.ts` and can be edited there.

## Run 17 — 2026-11-25 (companion actions, anchor placement, responsive route; automated)

Owner brief: section-specific actions instead of constant running or teleporting; placement attached to the page composition through measured anchors (top / ledge / below / beside / brand slot); responsive routes; annotated placement review before merging. Also covers the earlier card-ledge change (afcd01e). Headless Edge over the DevTools protocol, dev server. Not merged, pushed, or deployed.

| Check | Result |
|---|---|
| `npm run lint` / `npm test` / `npm run build` | Passed / 126 of 126 (new: anchor resolution, fallbacks, layouts) / Passed; JS 99.02 kB gzip (was 94.96) |
| Sprite (pixel-art-sprites review) | 23 clips, 79 frames, 24 × 32, 14 colours, 3.8 KB indexed PNG; actions reuse three poses with small props; each read at 1× (lens rounded and pouch moved to the hip after the 1× review) |
| Anchor plans (Day and Night identical) | Desktop 1280: 29 anchors → 9 top, 8 ledge, 9 below, 0 beside, 3 skipped; 26 route points, 7 teleports. Tablet 820: 7 / 8 / 7 / – / 7 skipped; 24 points. Phone 390: 4 / 8 / 6 / – / 11 skipped; 14 points. Annotated full-page captures in `docs/design/companion/placement/` |
| Never in front of content | Sprite box (real rendered size) clear of text (6 px), links and controls (12 px), images (2 px), other cards, and the content column edges; no horizontal overflow |
| Section actions (desktop) | Hero: tie then wave; About: sit; Projects: inspect; Résumé: document (after the settle fix below); Certifications (Night): polish and nod |
| Reactions | Night switch → lantern; Day switch → shield; sound on → music; résumé download → thumbs-up |
| Overlays | Case study open → he stops and takes notes; mobile menu open → hidden, back when closed |
| Dock | Desktop sidebar and phone top bar: thumbs-up replaces "CB" |
| Reduced motion | No companion; "CB" unchanged |
| Console | 0 site errors (Edge's own assistant script logs one unrelated error in headless) |

Found and fixed during the run: he rested between anchors when scrolling stopped mid-walk; he now finishes the walk to the nearest anchor in view once scrolling pauses for 0.6 s. He stood partly in front of the card above the "Based in" tile; placements now treat other cards as obstacles.

Not yet checked: Firefox, Safari/iOS, a real screen reader, the owner's own motion review.

Run 17 follow-up, same day (owner: "the companion is not on top of cards on the skills page"): the Skills anchor moved from the tabs-and-panel wrapper to the panel card, and a focusable card no longer blocks standing on its own border; instead he steps out of view while a keyboard focus ring would touch him. Desktop Day and Night: feet exactly on the panel's top border, pouch action played; with the panel focused by keyboard he is hidden, and back once focus moves away. Tablet and phone: the tabs sit directly on the panel, so he stands below it. Plans re-captured (desktop: 10 top, 8 ledge, 8 below, 3 skipped). 126 of 126 tests pass.

Run 17 follow-up 2, same day (owner: appear on the first card of each section, walk there, teleport to the next section's first card, until the last section): the route is now one stop per section (pickStops: first safe card, else next card, else heading) walked along as the reader scrolls (tour), with a teleport between sections. Headless Edge, reader-paced scroll top to bottom: desktop hero edge → About bio card → first project card (inspect) → Skills panel (pouch) → first Résumé block (document) → first certification card (polish) → Contact → docked; phone the same with Skills below its panel. 7 stops, 6 teleports at desktop, tablet, and phone. About sit plays when the reader pauses there. 127 of 127 tests pass.

Run 17 follow-up 3, 2026-11-26 (owner: walk briefly on top of the card, stop, teleport to the next section when scrolled, walk briefly again, stop and talk): each stop is now a timed 64 px walk on arrival, after which he stops; his line starts only once he is standing still. Arrivals (page load, section teleports, catch-up teleports) begin at the start of the short walk. The bubble can also extend right or sit to his right (new left-pointing tail), and the clear-view check only needs him fully visible (below the top bar on narrow screens), so lines are no longer lost near the top of the screen. At the bottom he docks only after finishing the last stop. Headless Edge, desktop Day, timeline at 50 ms resolution for every section: teleport → walk 59–63 px in about 0.9 s → stop → line (all 7 sections, Hero to Contact) → dock after the Contact line. 130 of 130 tests pass.

## Run 18 — 2026-11-26 (fast-scroll fixes, Contact goodbye, sidebar sizing; automated)

Owner brief: under fast scrolling the companion missed its card, text looked dragged into the next section, some text stayed hidden, and actions fell out of sync. Also: a Contact email-press and goodbye sequence, a sidebar sprite sized to the name, and regression coverage. Reproduced first with a DevTools-protocol harness (real wheel events, momentum trains, scrollbar-style jumps, Page Up/Down, Home/End, rapid reversals) against the dev server and the production build. Not merged, pushed, or deployed.

### Problems, root causes, fixes

| Problem | Reproduced? | Root cause | Fix |
|---|---|---|---|
| Text dragged into the next section | Yes: after a fast wheel or a jump to the bottom, "Hi, I'm Clive!" was still showing beside him at Contact | His speech bubble was deliberately carried across teleports (up to 6 s), so a line from one section rode into another | A line belongs to the stop where it was said; any teleport ends it. (Classic's large drifting section numbers also cross section edges by design; hidden in Pixel and left unchanged) |
| Misses his card / out of sync after fast scrolls | Yes: after 6 rapid Page Downs he was still at About while the reader was at Résumé; scrolling up from Certifications he lagged a section | Movement walked the route one teleport at a time, and each teleport committed to its destination before its 0.5 s departure, so a fast scroll became a queue of stale teleports (and stale arrival lines) | `nextMove()` derives what to do from the latest scroll position only: stay, finish the short walk, or teleport straight to the reader's stop however many sections were skipped, up or down. The destination is re-read after the departure; a scroll that skips more than one section skips the departure. One generation token owns him at a time (idle beats, actions, teleports, reactions, docking, dialog notes); any newer claim ends older sequences at their next frame |
| Feet off the card after re-measuring | Partly: measurements taken during a reveal included its 20 px `translate` | `getBoundingClientRect` includes in-flight animation transforms | When finite content animations are running, he re-measures as soon as they finish (`Animation.finished`), not after a delay |
| Text left hidden | Not reproduced: dense audits every 100 ms during and after fast input at 1280, 320, and 320 × 4× found no hidden, half-faded, or offset text | The reveal is one-way, but content that a jump carried past the viewport was never marked revealed (it only faded in when scrolled back to) | Content above the viewport is revealed too (IntersectionObserver entries above the viewport, plus one check per frame after scrolling), so returning never finds hidden text; the animation still has no forward fill |

### New behaviour

- Placement per section: top, below, beside (nearest clear spot on the card's ground line, within four sprite widths), else the heading ledge. Above/below are tried first everywhere; beside is a last resort on narrow screens.
- Contact: beside the Email button he faces it, presses (the button shows only its own pressed look through `data-companion-press`; no click, focus, or `mailto:`), steps back, waves, and teleports to the brand slot. Where there is no room beside Email he waves from the nearest safe spot and skips the press. Scrolling away cancels it and clears the press look. A visitor's own click on Email is never delayed or prevented (he gives a thumbs-up afterwards).
- Sidebar: the sprite is the largest whole number of device pixels per sprite pixel that keeps it no taller than the name (or the 36 px mark when the name is hidden), centred, pixelated; "CB" stays when nothing fits or the sheet cannot load.
- Reduced motion: a still figure near Contact, then a still sprite in the brand slot; no walking, pressing, waving, or teleporting.

### Results

| Check | Result |
|---|---|
| `npm run lint` / `npm test` / `npm run build` | Passed / 141 of 141 (new: `nextMove` across sections and directions, clamping, `stopStart`, beside along the ground line, `brandScale`) / Passed |
| `npm run qa:companion` (new browser suite, dev server) | **31 passed, 0 failed**: slow scroll, very fast wheel, momentum fling, scrollbar drag to the bottom, one update across several sections, Page Down × 6, Page Up × 4, End then Home, rapid reversal (each at 1280 and 320 px: on the reader's stop or docked, no bubble from another section, no section action out of place, no hidden or offset text, no overflow); placement after resizing; Contact press-wave-dock; the automatic press never clicks, focuses, or opens the Email link; cancelling the goodbye; brand slot at 1x, 2x, 125%, phone 3x, 400% zoom, tablet 1x ("CB" kept); reduced motion; Classic unchanged; no console errors |
| Before/after recording (same fling) | Companion stranded in an off-screen section or showing another section's line: before 81 of 152 samples (53%), after 15 of 151 (10%, all during half-second departures). `docs/design/companion/fast-scroll/` |
| Production build under the real CSP (`vercel.json` headers), desktop, tablet, 320 px, 400% zoom; Day and Night; reduced motion | 0 CSP violations, 0 console errors, no horizontal overflow, no hidden text in view, sprite `aria-hidden` with nothing focusable, tab stops unchanged |
| Layout shift | Desktop 0.0011 (as before). Tablet 0.022 and reduced motion 0.009 come from the technology marquee and hero content; Classic shifts more on the same scroll (0.038), so not from the companion |
| Placement captures | `docs/design/companion/placement-review.html` (desktop, tablet, phone; Day and Night; Contact frames; sidebar at actual size) |

Not checked: Firefox, Safari/iOS, a real screen reader, axe (not installed in this environment).

## Run 19 — 2026-11-26 (companion dialogue, Contact goodbye line, placement and reveal fixes; automated)

Owner brief:
- the Contact goodbye pressed Email, waved, and docked without his line;
- the opening line was missed on 390 and 320 px phones, and the Contact line at 820 and 320 px;
- all seven lines should play once per visit where a safe presentation is possible.

Also the rewritten lines (owner request, 2026-11-26: speak to the visitor while introducing the portfolio). Not merged, pushed, or deployed.

### Problems, root causes, fixes

| Problem | Root cause | Fix |
|---|---|---|
| Contact goodbye without his line | His line went through the ordinary "say it when standing still" path. Where the bubble had no clear spot beside him (820, 390, 320 px) it was silently dropped. At 390 px the Contact stop is the heading, which had no action, so the goodbye never ran there | The goodbye owns the line: (press) > line > about 2.6 s to read > step back > wave > line closes > dock. The Contact stop always plays the goodbye, wherever it is |
| Lines dropped when nothing beside him is clear | The bubble had four spots, all next to him, and all had to be clear of text | Order of preference: clear beside him; a clear spot touching him (tail pointing at him); beside him **over text** (above his head first); the nearest clear spot in view. Owner decision (2026-11-26): a bubble may cover text while he speaks; it never covers a link, control, or image |
| Contact line placed below him or far away (owner report, desktop and phone) | The clear-spot fallback picked the nearest clear area, which was below him or in the section heading row | Covered by the order above: the Contact line now sits above his head with its tail down at every width checked (1100–1920 px desktop, 820, 390, 320) |
| Bubble outline and tail invisible on the dark Contact panel in Day | The bubble used Day's dark border on a navy panel | On dark panels the bubble's outline and tail use the sprite's light rim colour (#9fb3d6) |
| Bubble could sit behind the phone top bar or cover a Contact button | Placement ignored the fixed top bar and the viewport; the Email and GitHub buttons are anchors (he stands beside them), so they were not bubble obstacles | Out-of-view areas and the top bar count as obstacles when he speaks; bubbles avoid every control, anchors included |
| Opening line missed on phones | The hero is taller than a phone screen, so his first stop (the technology strip) was below the fold and About took over before he could be seen | An "early" spot beside the "Open to internships" status, used only when the usual first stop is below the first screen |
| Opening bubble blinked out and back at 320 px during load | It was re-placed while the hero entrance was still moving content, and briefly found no spot | While he speaks, a re-placement that finds nothing keeps the line where it is if that spot is still in view and off every control |
| He stood 2–3 px off the status, or stopped part-way along a card, after some fast scrolls (intermittent) | He re-measured only after animations that were already running when he measured, and only after all of them (the status dot's 7 s pulse held back the hero's correction). Reveals that started later never triggered one, so his talk spot could come from content still 20 px off its place | He re-measures whenever any content animation ends (`animationend`) |
| `TypeError: Cannot read properties of undefined (reading 'blink')` in the production build at 320 px and 400% zoom; he then stopped following the route | A re-measure can produce a shorter route; `nextMove` read his old position index before it was clamped to the new route | `nextMove` clamps the position to the route (unit test added) |
| Two certification cards stayed blank after a fling at 820 px (a reader stopping there saw an empty band where their badge and title were) | A reveal waited until 8% of a card was above a line 8% up from the bottom; a tall card stopping just inside the screen never qualified | Reveal once any part is 40 px into view (`src/lib/useReveal.ts`; shared by Classic and Pixel) |
| The first browser-suite run on the dialogue change failed 4 placement checks | The suite rebuilt his route with the old rule while the engine had a new one | One shared `planRoute()` in `measure.ts` plans the route for the engine and the suite |

### Browser suite changes (`npm run qa:companion`)

- Layouts: desktop 1280 × 800, wide desktop 1536 × 864 (the owner's Contact report), tablet 820 × 1000, phone 390 × 844, phone 320 × 640.
- Scroll styles at every layout, alternating Day and Night: slow scroll, very fast wheel, momentum fling, scrollbar drag to the bottom, one update across several sections, Page Down × 6, Page Up × 4, End then Home, rapid reversal.
- He must reach the reader's stop within 8 s, checked every half second. Before, a single snapshot at 4 s failed whenever he was still finishing a walk, which made the result depend on machine load. At Contact, his two 8 px goodbye steps are accepted. At the bottom he has 12 s to finish the goodbye and dock.
- Read-through at every layout in Day and Night:
  - all seven lines, each once, in view, never over him or a control, pointing at him;
  - the Contact order: (press) > line > wave > line closes > dock, with the line up at least 2.5 s;
  - text a bubble briefly covers is reported, not failed.
- axe-core 4.14.1 (new dev dependency), WCAG 2.0, 2.1 and 2.2 A and AA rules, run on:
  - every layout in Day and Night with his opening line showing;
  - desktop at the bottom, docked;
  - Classic.
- Companion, bubble, and brand sprite inside `aria-hidden` and not focusable.
- The suite closes its browser when stopped with Ctrl+C.

### Results

| Check | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 151 of 151. New tests cover the early stop, the Contact goodbye at any stop, the bubble fallbacks, and a route that became shorter |
| `npm run build` | Passed (JS 306.7 kB, 96.4 kB gzip) |
| `npm run qa:companion` (dev server, headless Edge) | **81 passed, 0 failed** on the final code. Breakdown: 45 scroll checks (9 styles × 5 layouts); 10 read-throughs (all seven lines at every layout in Day and Night; the Contact line briefly over text at wide desktop and 320 px, where it sits above his head); 12 axe scans with 0 violations; accessibility; resizing; the Contact press and goodbye; the press never clicks, focuses, or opens Email; cancelling the goodbye; 6 brand-slot sizes; reduced motion (says goodbye, no motion, docks); Classic; no console errors. Earlier runs during this work failed on the problems in the table above |
| Production build under the real CSP (`vercel.json` headers); desktop, tablet, 320 px, 400% zoom; Day and Night; reduced motion at desktop and 320 px (12 runs) | 0 CSP violations and 0 console errors in all 12 runs; no horizontal overflow; no hidden text in view; companion `aria-hidden` with nothing focusable; tab stops unchanged |
| Brand slot after the scripted fling | Docked in every run except tablet at 1× ("CB" kept by design: no whole-pixel sprite fits beside the name). 320 px Day reported "not docked" at 6 s; with a 10 s wait it docked (the goodbye with the Email press takes about 6 s) |
| Layout shift | As in Run 18: desktop 0.0011, tablet 0.022, reduced motion 0.009 |
| axe-core | 0 violations in every scan. `color-contrast` came back "needs review" on every page: axe cannot judge text over the patterned and layered backgrounds, so contrast is still the one recorded in earlier runs |

### Reported by the owner (not automated)

- 2026-11-26: on their own browser, "everything looks good now" after the Contact line moved above his head.

### Not checked

- Firefox, Safari/iOS, a real phone, and a real screen reader.
- Text contrast under the companion bubble on every panel; covered by the earlier contrast work, not re-measured here.

## Run 20 — 2026-11-26 (desktop room beside Email, owner decisions, test-browser fix; automated)

Owner decisions (2026-11-26):
1. Make a small Pixel-only desktop Contact layout change so the companion has room beside Email: **approved**.
2. Tablet at 1× density, where no whole-pixel sprite fits beside the name: **keep "CB"** (no change).
3. Review screenshots and recordings: **keep a small final set**, and leave the rest out of the repository's history.

### Changes

| Change | Detail |
|---|---|
| Room beside Email (Pixel, 56rem and wider) | 5rem more space after "Email me". He now stands between Email and LinkedIn and presses Email at every desktop width checked: 920, 1100, 1280 (and 1280 at 125%), 1366, 1440, 1536, 1920 px. Tablet, phone, and Classic are unchanged |
| Review images | `docs/design/companion/` went from 8.3 MB to 1.3 MB: the approved sprite review sheet plus `final/` (nine captures, about 100 KB, with a README). The placement review and the fast-scroll recording were removed from the branch's history as well as its files |
| Browser suite: test browser | Runs 3, 7, 9, and 13 during this work failed intermittently: he stopped part-way along a card and his lines stayed silent. Cause: in a fresh Edge profile, an installed extension sometimes opened its welcome tab in front of the test page. A background tab gets no animation frames, so his walk paused. The suite now starts Edge with extensions and first-run pages disabled, closes any other tab before each page load, and stops with an error if its page is ever in the background. This corrects Run 19, which put those failures down to measuring before reveals: that fix stands on its own, but it was not their cause |
| Browser suite: brand slot | Waits up to 15 s for docking. Desktop now plays the full goodbye with the Email press (about 6 s) before docking |

### Results

| Check | Result |
|---|---|
| `npm run lint` | Passed, 0 warnings |
| `npm test` | Passed, 152 of 152 |
| `npm run build` | Passed (JS 307.2 kB, 96.5 kB gzip) |
| `npm run qa:companion` (dev server, headless Edge; test page confirmed in front at 61 frames per second) | **81 passed, 0 failed**. Desktop and wide desktop read-throughs: press > line > wave > closes > dock |
| Production build under the real CSP (`vercel.json` headers); desktop, tablet, 320 px, 400% zoom; Day and Night; reduced motion (12 runs) | 0 CSP violations, 0 console errors, no horizontal overflow, no hidden text in view, companion `aria-hidden` with nothing focusable, tab stops unchanged. Docked in every run except tablet at 1× ("CB" kept, decision 2) |
| Layout shift | Unchanged: desktop 0.0011, tablet 0.022, reduced motion 0.009 |

### Not checked

Firefox, Safari/iOS, a real phone, and a real screen reader.

## Run 21 — 2026-11-26 (Contact gap closes after the companion docks; automated)

Owner report: once the companion teleported to the sidebar, the space after "Email me" (Run 20) looked like an awkward gap between the three buttons. Owner's choice, from three options: keep the layout and close the gap after he docks.

### Change

- The engine marks the page `html[data-companion="tour"]` once his sprite sheet has loaded (not with reduced motion, not when he is already docked), then re-plans around the new layout. It becomes `sidebar` when he docks.
- The 5rem space after Email (Pixel, 56rem and wider) exists only while `tour` is set. When he docks, LinkedIn and GitHub step back in a 300 ms, three-step slide (instant with reduced motion).
- No gap ever opens:
  - in Classic;
  - with reduced motion (he does not press there);
  - if the sprite sheet cannot load;
  - on tablet and phone.

### Results

| Check | Result |
|---|---|
| Gap, measured in headless Edge | Pixel 1280 and 1920 px: 92 px while he tours, he presses Email, 12 px (the normal spacing) after he docks. Reduced motion, Classic, tablet 820 px: 12 px throughout |
| `npm run lint` / `npm test` / `npm run build` | Passed / 152 of 152 / Passed (JS 307.2 kB, 96.5 kB gzip) |
| `npm run qa:companion` | **81 passed, 0 failed** |
| Production build under the real CSP (12 runs, as in Run 20) | 0 CSP violations and 0 console errors in every run; no overflow, no hidden text; tab stops unchanged; docked everywhere except tablet at 1× ("CB" kept) |
| Layout shift | Desktop 0.0022 (was 0.0011; the buttons stepping back after he docks, well under the 0.1 "good" threshold). Tablet 0.022 and reduced motion 0.009 unchanged |

### Not checked

Firefox, Safari/iOS, a real phone, and a real screen reader.

## Run 22 — 2026-11-27 (Cyberpunk redesign Phase 0 and 1: Pixel baseline, design isolation; automated)

Scope: Phases 0 and 1 of the Cyberpunk redesign only. Classic is shown as **Cyberpunk**; the stored and runtime value stays `classic`. Pixel must not change. Ownership model and Pixel regression checklist: `docs/design/design-mode-ownership.md`.

### Changes

- The design switch reads "Switch to Cyberpunk" / "Switch to Pixel" (`DESIGN_LABELS` in `src/lib/preferences.ts`). Storage, `data-design`, and `public/theme-init.js` are unchanged.
- `src/styles/tokens.css` now holds only shared tokens (fonts, type scale, weights, spacing, motion timing, layout).
- The original Classic presentation tokens moved unchanged to the new `src/styles/cyberpunk-tokens.css`, scoped to `html[data-design="classic"]` plus `html:not([data-design])` as a no-script fallback.
- The same file adds the Cyberpunk palette and semantic `--cp-*` foundation tokens, with reduced-motion, more-contrast, and forced-colors fallbacks.
- First visible Cyberpunk changes: a cyan keyboard focus ring (`#00f0ff`, 13.08:1 on the current background) and browser theme color `#050608`. The rest of the Cyberpunk view keeps the original Classic look until Phase 2.
- New `npm run qa:snapshot` (`scripts/qa/design-snapshot.mjs`, no new dependencies) captures full-page screenshots, every `<html>` custom property, and a computed-style fingerprint of every element, then compares two captures.

### Results

| Check | Result |
|---|---|
| Baseline before changes: `npm run lint` / `npm test` / `npm run build` | Passed / 152 of 152 / Passed |
| `qa:snapshot` stability (two captures, no code change) | **Passed**: 0 differences in all 4 Pixel states |
| After changes: `npm run lint` / `npm test` / `npm run build` | Passed / **164 of 164** (12 new: label map, real `theme-init.js` run with saved and invalid values, style isolation and contrast) / Passed (CSS 108.17 kB, 18.45 kB gzip; JS 307.24 kB, 96.50 kB gzip) |
| Pixel regression: `qa:snapshot` compare, Day and Night × desktop 1280 and mobile 390, reduced motion | **Passed**: 0 differences in every state (about 1,520 elements and 112 tokens each). The only Pixel change is the button text, "Switch to Classic" → "Switch to Cyberpunk", which the fingerprint does not record (checked in the browser). |
| `npm run qa:companion` (companion route and docking, scroll reveals, axe in Day, Night, and Classic) | **81 passed, 0 failed** |
| Browser pane (dev server) | Saved `classic` and `pixel` both load. Switching both ways sets and saves `classic` / `pixel`. Reload keeps the choice. `--cp-*` tokens are unset in Pixel. Keyboard Tab shows the cyan ring in Cyberpunk. With `data-design` removed, the full dark token set still applies. |
| Reduced motion (headless Edge emulation) | `--cp-duration-*` 0.01ms, `--cp-depth-*` 0px, `--cp-tilt-max` 0deg in Cyberpunk |

Baselines (git-ignored, local): `qa-baselines/2026-11-27-pixel-before-phase1/`, `qa-baselines/2026-11-27-pixel-after-phase1/`, `qa-baselines/2026-11-27-cyberpunk-phase1/`.

### Not checked

- The production build under the real CSP (`vite preview`).
- The eight Pixel interaction rows in the regression checklist, by hand. Navigation, Day/Night, sound prompt, project cards, case-study dialog, and contact actions were covered only to the extent of the suites above.
- Firefox, Safari/iOS, a real phone, and a real screen reader.

## Run 23 — 2026-11-27 (Phase 0/1 gate: production CSP preview, manual Pixel pass, decisions)

Scope: finish the Phase 0/1 checks before any Phase 2 work. No Phase 2 code was written.

### Reconciliation with Run 22

Working tree matches Run 22 and the Phase 0/1 handoff.

- Branch `feature/pixel-companion`: HEAD, `main`, `origin/main`, and `origin/feature/pixel-companion` all at `5efa19e`. Nothing committed or pushed.
- `public/theme-init.js`, `pixel-tokens.css`, `pixel-font.css`, `vercel.json`, and `package-lock.json` are byte-identical to HEAD. Only the `qa:snapshot` script was added to `package.json`; no dependencies.
- Production (`clive-benito.vercel.app`) serves `index-cvFWDZVK.js`, the pre-change build, which contains "Switch to Classic".

### Production build under the real CSP

`npm run build`, then `dist/` served by a local static server that applies every header from `vercel.json` (all six security headers confirmed with `curl -I`, CSP byte-identical). Checked with a headless Edge DevTools-protocol script, Edge on Windows 11, at desktop 1280×800 and mobile 390×844, Pixel Day, Pixel Night, and Cyberpunk.

| Check | Result |
|---|---|
| CSP violations (`securitypolicyviolation` events and console) / console errors / exceptions / failed requests | **Passed**: 0 in every state |
| Fonts | **Passed**: Plus Jakarta Sans everywhere; Pixelify Sans UI in Pixel |
| Images | **Passed**: all images outside closed dialogs load. The 4 lazy copies inside closed case-study dialogs load only when a dialog opens (by design, commit `9caff43`); each one was seen loading on open in the manual pass. |
| Saved `pixel` / `classic` load as `data-design="pixel"` / `"classic"` | **Passed** |
| Switching through the real button writes `classic` / `pixel` only (every `setItem` recorded: pixel, classic, pixel); reload keeps the choice | **Passed** |
| `--cp-*` unset in Pixel, set in Cyberpunk | **Passed** |
| Keyboard focus ring | **Passed**: Pixel cobalt `rgb(36 90 165)`, Cyberpunk cyan `rgb(0 240 255)`. The first read was taken mid-transition (the brand link has `transition: all`); after 400 ms both match. |
| No `data-design` (scripts disabled) | **Passed**: dark `color-scheme`, `--color-bg` `#0b1615`, `--cp-surface-page` `#050608` |
| Total | **47 passed, 0 failed** |

### Manual Pixel interaction pass (browser pane, production build under the CSP)

Real clicks, keys, and wheel scrolling; JavaScript only read state.

| # | Row | Desktop Day | Desktop Night | Mobile Day | Mobile Night |
|---|---|---|---|---|---|
| 1 | Navigation and active section | Passed | Passed (one unreproduced misplaced jump, see below) | Passed (menu link) | Passed (active section while scrolling; menu opens, Esc closes, focus returns to Menu) |
| 2 | Day/Night switching (diamond wipe, `aria-pressed`, saved, reload) | Passed (Day→Night) | Passed | Passed | Passed (switched in menu) |
| 3 | Cyberpunk/Pixel switching | Passed | Passed | Not Run separately (same control as mobile Night) | Passed (in menu) |
| 4 | Sound prompt and preference | Passed ("Not now", switch on/off, reload) | Not Run separately | Passed ("Enable sound", then off from the menu switch) | Not Run separately |
| 5 | Companion tour, lines, goodbye, docking | Passed | Passed | **Blocked**: browser pane hidden, page got 0 animation frames per second, companion froze at Contact. Covered by `npm run qa:companion` (390 px Day: route, goodbye, docking). | Passed |
| 6 | Project cards (hover lift, links) | Passed (−4 px, 8 px shadow, cobalt keyline; 7 card links `_blank` + `noopener noreferrer`) | Passed | Passed (tap opens) | Not Run separately |
| 7 | Case-study dialog: open, Next, Previous, Close / Esc, focus return, scroll lock | Passed (mouse; Esc and Close) | Passed (keyboard: Enter, Previous, Esc) | Passed (tap; Next, Previous, ✕) | Not Run separately |
| 8 | Contact actions | Passed (mailto, LinkedIn, GitHub targets; résumé PDF 200 `application/pdf`, 179,687 bytes) | Passed (layout; same links) | Passed (layout, Back to top) | Passed (layout, no overflow) |

Email, LinkedIn, and GitHub were checked by their link targets; no mail client or external site was opened.

Observations, not caused by Phase 0/1 (no navigation or companion code changed):

- **Active section stays on the last section after Back to top.** Mobile, after scrolling to the end, Back to top lands on the hero, but "Contact" stays `aria-current`. Reproduced on production (pre-change build `index-cvFWDZVK.js`), so it is existing behavior.
- **One misplaced section jump right after a scripted reload.** Desktop Night: clicking Skills landed in Certifications once. It did not reproduce in four later attempts, including two right after reloads. Root cause unknown; likely the browser's scroll restoration racing the smooth scroll. Recheck later.
- **Back to top passes the first-visit sound prompt.** The prompt sits above `#top` in normal page flow, so Back to top scrolls past it. Existing layout.

### Automated regression

| Check | Result |
|---|---|
| `npm run lint` | **Passed** (exit 0) |
| `npm test` | **Passed**: 164 of 164 |
| `npm run build` | **Passed**: same asset hashes as Run 22 (`index-BYVIdDVG.css`, `index-iUpEt0Xg.js`) |
| `npm run qa:snapshot -- compare qa-baselines/2026-11-27-pixel-before-phase1 qa-baselines/2026-11-27-pixel-pre-phase2-gate` | **Passed**: 0 differences in all 4 Pixel states. The Phase 0 baseline was not touched. |
| Baseline rebuilt from `5efa19e` (temporary worktree, port 5175) vs the Phase 0 baseline | **Passed**: 0 differences, after the compare step was changed to ignore the page's own `localhost:<port>` origin (the brand sprite URL differed only by port) |
| `npm run qa:companion` | **Passed**: 81 passed, 0 failed |

### Decisions

Clive approved all six pending choices on 2026-11-27: cyan focus; one red for warning and error, told apart by icon, label, and surface; display font chosen in Phase 2; minimal visible use in Phase 1; no `<noscript>` for now; baselines stay out of git. Recorded in `docs/design/design-mode-ownership.md`.

### Not checked

Firefox, Safari/iOS, a real phone, and a real screen reader. Mobile Day companion docking by hand (blocked; see row 5).

## Run 24 — 2026-11-28 (Cyberpunk shell, roadmap Phase 2; automated and manual)

Scope: the Cyberpunk shell from `docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md`, built from `docs/superpowers/plans/2026-11-27-cyberpunk-shell.md` on branch `feature/cyberpunk-shell`. Pixel must not change.

### What was built (Cyberpunk only, stored as `classic`)

- **Status strip:** CB mark, name, `CLV-04 // NETRUNNER PROFILE`, Switch to Pixel. It scrolls away on wide screens with a mouse and stays pinned on phones and touch screens.
- **Dot line:** diamonds on the right edge with cyan hologram labels on hover and keyboard focus. The current node glows yellow; there is no current node on the hero, and none after Back to top. Shown only at ≥ 56rem with a fine pointer; the current label stays visible only at ≥ 104rem.
- **Phone and touch menu:** node rows (`NODE 02 / GIG ARCHIVE / Projects`).
- **Headings and chips:** themed headings with short plain anchors ("GIG ARCHIVE / Projects"); themed status chips ("CONTRACT CLOSED · Completed").
- **Look:** Chakra Petch (self-hosted, 4 files, about 38 kB); red-structure color roles; a static red grid and scanline backdrop.
- **Literal cleanup:** all 31 Classic teal and pine literals removed from shared rules, with one rule allowlisted (see the ownership doc).

### Results

| Check | Result |
|---|---|
| `npm run lint` | **Passed** (exit 0) |
| `npm test` | **Passed**: 180 of 180 (16 new: vocabulary, dot-line logic, font file, base file, red-role contrast, Classic-literal guard) |
| `npm run build` | **Passed** (CSS 122.56 kB, 19.88 kB gzip; JS 310.96 kB, 97.58 kB gzip; Chakra Petch shipped as separate `.woff2` files) |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1` after every task and after the review fixes | **Passed**: 0 differences in all 4 states each time. The compare step now skips elements hidden (`display: none`) in both captures; a planted rendered change and a `display` flip are still reported. |
| Pixel hover styles: production (pre-change build) vs local production build, 14 targets × Day/Night | **Passed**: 0 differ (buttons, project and cert cards, sidebar link) |
| `npm run qa:cyberpunk` (new) | **Passed**: 27 of 27, including touch at 1024px, no overlap at 896/1024/1280px, label not over content at 1440px, footer focus, contrast of the current phone row, reduced motion, forced colors, deep link, design switching, and "pixel: no Cyberpunk markup" |
| `npm run build && npm run qa:csp` (new; serves `dist/` with every `vercel.json` header) | **Passed**: 47 of 47. 0 CSP violations and 0 console errors in all states; Pixel never downloads Chakra Petch; only `classic` or `pixel` is ever written; no-script fallback is dark. |
| `npm run qa:companion` | **Passed**: 81 of 81 (Pixel companion, axe in Day, Night, and Cyberpunk) |
| Manual Cyberpunk keyboard pass (browser pane, 1280×800) | **Passed**: the skip link appears on the first Tab and moves focus into the page; cyan rings throughout; a case study opens by keyboard with focus on Close; the dialog covers the dot line |
| Final whole-branch review (fresh reviewer) | "With fixes". One critical issue (wide touch screens had no navigation) and four important ones (dot line over content at mid widths, persistent label over content at 1440px, yellow footer focus, current phone row contrast 3.86:1), each fixed test-first; the minor items are recorded in the plan's ledger |

### Not checked

- Firefox, Safari/iOS, and real phones and tablets (touch is emulated in headless Edge).
- A real screen reader.
- A full manual Pixel interaction pass. Not repeated this run: Pixel CSS changes were limited to removing declarations Pixel already overrides. Covered by the snapshot (0 differences), the hover comparison (0 differences), and the companion suite.

## Run 25 — 2026-11-28 (Cyberpunk entry gate and identity card, roadmap Phase 3; automated and manual)

Scope: the entry gate from `docs/superpowers/specs/2026-11-28-cyberpunk-gate-design.md`, built from `docs/superpowers/plans/2026-11-28-cyberpunk-gate.md` on branch `feature/cyberpunk-gate`. Pixel must not change.

### What was built (Cyberpunk only, stored as `classic`)

- **Entry gate:** a full-screen modal with Clive's holographic profile (cyan-tinted cut-out photo, scanlines, wireframe frame), name, role, and availability. It has Dive into the net, Skip intro, and Switch to Pixel buttons. It opens once per browser tab session, on a Cyberpunk load at the top of the page or right after switching from Pixel. Section links (`#projects`) skip it.
- **Pre-paint cover:** `theme-init.js` covers the page before the first paint when the gate will open, so the site never flashes first. The cover clears itself after 3 s if React never mounts.
- **Dive:** an original shard slides into the socket. The photo breaks into points sampled from its real pixels, and the points stream into the hero portrait while the name, role, and status glide down (View Transition). Mid-page, the points fade in place and the scroll position is kept. Reduced motion gets a 200 ms fade. Skip and Esc stop any phase.
- **Hero:** the Cyberpunk hero is now the same identity card (pointer tilt up to 6°, mouse only, no idle motion); the name stays the page's only `h1`.

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b` | **Passed** (exit 0) |
| `npm test` | **Passed**: 202 of 202 (22 new: gate rules, pre-paint flag, particle sampling, tilt math, dive plan, hologram content) |
| `npm run build` | **Passed** (CSS 131.14 kB, 21.52 kB gzip; JS 325.00 kB, 102.34 kB gzip) |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1`, after every task and after the review fixes | **Passed**: 0 differences in all 4 states each time |
| Pixel hover styles: live production vs local production build, 14 targets × Day/Night | **Passed**: 0 differ |
| `npm run qa:cyberpunk` | **Passed**: 44 of 44, including 17 new gate checks (once per session, section links and Pixel, Esc and Skip, Switch to Pixel, reform, mid-page reload and switch keep scroll, double Dive, reduced motion, no View Transitions, CLS 0, cover never traps the page, and the four review fixes) |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49. A full motion dive under the production headers: 0 CSP violations, 0 console errors. With the app bundle blocked, the cover is drawn and then hidden after 3 s. |
| `npm run qa:companion` | **Passed**: 81 of 81 (Pixel companion, axe in Day, Night, and Cyberpunk) |
| Dive frames (headless Edge, 1280×800 and 390×844) | **Passed**: shard, dissolve, reform, and final hero reviewed frame by frame; ends with no dialog, no canvas, hero at full opacity, focus on `<main>`, scroll 0 |
| Manual keyboard pass (browser pane, production build) | **Passed**: focus starts on Dive; Tab cycles Dive → Skip → Switch to Pixel inside the gate with a visible ring; Enter dives; focus ends on `<main>` |
| Final whole-branch review (fresh reviewer) | "With fixes". 0 critical. One important issue: the dive's View Transition styles were removed about 350 ms early, causing a stale-frame flash. Three minors were re-graded to important: the gate text was hidden 0.5 s under reduced motion, faded controls could take focus during the dissolve, and diving mid swing-in sampled a squashed photo. Each was fixed test-first. Five minors are deferred and recorded in the plan's ledger. |

### Known issue

- `reload mid-page: dive keeps scroll` failed once in three full `qa:cyberpunk` runs (scroll read as 0 after the reload). Eight isolated repeats all restored the position before the gate rendered and kept it through the dive, so the product behaves correctly. The flaky part is the browser's own scroll restoration timing on the dev server. The test is unchanged.

### Not checked

- The browser pane stayed hidden, so the animations were reviewed from headless frame captures, not watched live.
- Firefox, Safari/iOS (View Transitions fallback is covered only by deleting the API in Edge), and real phones and tablets.
- A real screen reader.
- A full manual Pixel interaction pass. Pixel's code is unchanged apart from the shared `heroActions` refactor; covered by the snapshot, the hover comparison, and the companion suite.

## Run 26 — 2026-11-28 (Phase 3 refinement: neural insertion and handoff; automated and manual)

Scope: Clive's review of the first gate build (spec §8, approved R1–R6), built from Tasks 8–12 of `docs/superpowers/plans/2026-11-28-cyberpunk-gate.md` on `feature/cyberpunk-gate`. Still Phase 3; no Phase 4 work. Pixel must not change.

### What changed (Cyberpunk only, stored as `classic`)

- **Insertion:**
  - The shard rides in the Dive button's port and lifts out.
  - It lines up over the keyed socket and holds there, then slides in with deceleration and a 1 px overshoot lock.
  - The contacts flash and the socket lights. Circuit traces carry the pulse up into the frame, the brackets light bottom to top, and a scan sweep triggers the dissolve.
- **Handoff:**
  - The page is revealed through an opening that grows from the card.
  - The frame, name, role, and status travel and scale to their exact hero positions, while the points stream into the hero portrait.
  - Each gate line steps aside the moment its hero line starts reconstructing.
  - No View Transitions.
- **Buttons:** Dive is the clear primary action: 64 px tall, larger type, glow, and the shard port. Skip intro is small, quiet text underneath, with a 44×44 px target.
- **Text:** lines reconstruct in offset scan bands with a short glyph scramble, through `aria-hidden`, inert copies. The real text is never rewritten.
- **Gate name:** same typography as the hero name.

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b` | **Passed** |
| `npm test` | **Passed**: 214 of 214 (12 new: shard path, handoff deltas, text scale, opening radius, glyph scramble, beat plan) |
| `npm run build` | **Passed** (CSS 132.24 kB, 21.80 kB gzip; JS 334.44 kB, 105.39 kB gzip) |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1`, after every task and the fixes | **Passed**: 0 differences in all 4 states |
| Pixel hover: live production vs local build, 14 targets × Day/Night | **Passed**: 0 differ |
| `npm run qa:cyberpunk` | **Passed**: 62 of 62 (18 new: CTA hierarchy at 1280 and 390, gate name style, text reconstruction ×3, beat order, shard alignment, handoff lands on the hero lines at 1280 and 390, no blank frame, no leftovers after completion, Esc at every one of the 8 beats, hidden tab, plus the 5 review checks) |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49; full motion dive under the production headers: 0 CSP violations, 0 console errors |
| `npm run qa:companion` | **Passed**: 81 of 81 |
| Frame captures (headless Edge, 1280×800 and 390×844) | Reviewed at eject, align, insert, pulse, dissolve, early/mid/late handoff, landing, reconstruction, and final hero. One visual bug was found and fixed: traces stayed as a static box. |
| Keyboard-only (production build, browser pane) | **Passed**: focus on Dive; Tab → Skip (visible ring); Shift+Tab → Switch to Pixel; Enter dives; ends on `<main>`, scroll 0 |
| Reduced motion; forced colors | **Passed**: plain fade, no canvas, text visible at once |
| No View Transitions support | **Passed** (`startViewTransition` deleted; same result; the refinement no longer uses it) |
| Double activation; Skip/Esc at every beat; hidden-tab timers; mid-page scroll | **Passed** |
| Final review (fresh reviewer, Opus) | "With fixes". 0 critical. Two important issues: a mid-page release hid a partly visible hero, and an error mid-dive could leave the gate stuck. Three minors were re-graded to important: the focused Skip was invisible during the handoff, link copies were focusable inside `aria-hidden` layers, and forced colors played the handoff over an opaque sheet. All five were fixed test-first. Eight minors are deferred in the ledger. |

### Found and fixed during the build

- **Scroll-reveal collision:** the gate's opening first used `data-reveal`, which the site's scroll-reveal system hides. The whole gate vanished for 67 frames of the handoff. It's now `data-aperture`.
- **Layout shift:** copies of the per-letter hero name reflowed as glyphs scrambled (CLS 0.0123). They're now plain text (CLS 0).
- **Double effects:** React's development double effect let a stale reconstruction un-hide lines. Each line now has one owner.

### Not checked

- Animations watched live in a visible browser pane (reviewed from headless frame captures).
- Firefox and Safari (`@property` and custom-property animation, the scan bands), and real phones.
- A real screen reader.
- `package.json` / `package-lock.json` list `cybercore-css`: Clive added it as a reference only (not to be used). Nothing imports it; it's left uncommitted and untouched.

## Run 27 — 2026-11-28 (Phase 3 second refinement: visible first load and a 3D shard in the neck port; automated and manual)

Scope: Clive's second review (spec §9 and §9.4), built from plan Tasks 13–16 on `feature/cyberpunk-gate`. Still Phase 3. Pixel must not change.

### Why

- **The arrival played before the photo existed.** It started when React mounted, not when the photo was ready. On a cold, throttled load (fresh profile), the swing-in ran 1290–2490 ms while the photo arrived at 2962 ms.
- **It was too short.** Even on a fast connection, the arrival was over about 1.5 s after the page opened.
- **The shard looked flat.** Clive asked for a bigger, realistic, 3D shard inserted the way shards are slotted in the game and the series (a neck port under the ear), with a zoom into his photo.

### What changed (Cyberpunk only, stored as `classic`)

- **Boot:**
  - The gate shows "Establishing link…" until the photo is decoded and the display font has loaded, at most 2.5 s.
  - It then arrives: the hologram projects up from a scanline and swings in over 1.6 s with an even ease, the text reconstructs at 1.3 s, and the Dive port lights once.
  - A Dive pressed while booting gets the plain fade. A Dive pressed mid-arrival settles the text at once.
- **The 3D shard:**
  - A six-face slab: smoked glass with a layered data core, bright glass edges, a carbon grip cap with the index stripe, and brass contacts.
  - Drawn at 32×82 px, carried on its side in the Dive button.
- **The neck-port insertion:**
  1. A neural port opens under the hologram's right ear, and the camera pushes in on it: up to 2.2×, adapted so phones keep the shard on screen (about 1.5× at 390 px).
  2. The shard spins edge-on, levels with the port, holds on guide ticks, and slides into the neck in two stages until only the grip cap shows.
  3. It locks with sparks. The hologram glitches as it reads, and "SHARD ACCEPTED // IDENTITY" types beside the neck.
  4. A pulse ripples out as the camera pulls back, then the dissolve and handoff continue as before.
  5. The card port and circuit traces are gone.

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b` | **Passed** |
| `npm test` | **Passed**: 219 of 219 (5 new: `settleWithin`, neck insertion path, port point) |
| `npm run build` | **Passed** (CSS 135.82 kB, 22.70 kB gzip; JS 339.80 kB, 107.06 kB gzip) |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1`, after every task and the fix | **Passed**: 0 differences in all 4 states |
| Pixel hover: live production vs local build, 14 targets × Day/Night | **Passed**: 0 differ |
| `npm run qa:cyberpunk` | **Passed**: 78 of 78. New checks cover:<ul><li>the arrival waits for the photo; the boot line shows until ready; the arrival is slow enough to see</li><li>the neck port waits hidden on the hologram; the shard is a 3D object lying in the Dive port</li><li>the shard lies level with the port; the zoom pushes in and returns before the dissolve</li><li>the shard goes into the neck; the readout types</li><li>the zoom never makes the gate scroll, at 1280 and 390</li><li>Dive and Skip while booting; Dive mid-arrival</li></ul> |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49; the full motion dive under the production headers: 0 CSP violations, 0 console errors |
| `npm run qa:companion` | **Passed**: 81 of 81 |
| Frame captures (headless Edge) | Reviewed:<ul><li>the arrival strip (boot, projection, text)</li><li>the insertion at 1280×800 and 390×844: approach, lined up, detent, seated, read, pulse</li></ul>Fixed from them:<ul><li>a port on the jawline (moved onto the neck)</li><li>clutter while zoomed</li><li>a cropped readout</li><li>a phone zoom that pushed the shard off screen</li></ul> |
| Final review (fresh reviewer, Opus) | "With fixes". 0 critical. Important: the zoom made the gate scrollable (classic Windows scrollbars would shift the card off the shard's path; QA hides scrollbars). Fixed, proven RED without the fix and GREEN with it. Also important: one vacuous QA check and missing booting / mid-arrival / phone coverage, now added. Eight minors deferred in the ledger. |

### Not checked

- The animation watched live in a visible browser (reviewed from headless frame captures).
- Firefox and Safari (CSS 3D faces, `@property`), real phones, a screen reader.
- Classic (non-overlay) scrollbars in a real Windows browser; covered by the computed-overflow check, since QA hides scrollbars.

## Run 28 — 2026-11-28 (Phase 3: the shard goes into a side port on the card; automated and manual)

Scope: Clive asked for the shard to go into a port jutting out of the card, on the side, instead of the neck (spec §9.5, plan Task 17) on `feature/cyberpunk-gate`. Still Phase 3. Pixel must not change.

### What changed (Cyberpunk only, stored as `classic`)

- **The port:**
  - A dark-metal housing with a keyed slot, a status light, and the yellow index stripe juts out of the card's left side, level with the middle of the photo.
  - It's mounted on a lit stretch of the frame's left edge, so it reads as part of the card.
  - At rest it sits folded flush; Dive extends it.
- **The camera** zooms (up to 2.2×) and pans so the shard's approach, the housing, and the readout fit on screen: about 1.9× at 390 px, 2.2× at 1280.
- **Unchanged:** the readout (now centered above the port), sparks, glitch, pulse, dissolve, and handoff.
- **Removed:** the neck port on the hologram.

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b` | **Passed** |
| `npm test` | **Passed**: 222 of 222 (new: `cameraFor` caps the zoom, fits narrow screens, never zooms below 1, and centers the span) |
| `npm run build` | **Passed** |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1` | **Passed**: 0 differences in all 4 states |
| `npm run qa:cyberpunk` | **Passed**: 81 of 81. New checks:<ul><li>the side port juts out of the card, folded at rest (RED before the build)</li><li>the camera keeps the shard and readout on screen at 1280 and 390</li><li>the shard goes into the card port</li><li>forced colors draws no side port (RED before the fix)</li></ul> |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49, 0 CSP violations |
| `npm run qa:companion` | **Passed**: 81 of 81 |
| Frame captures (headless Edge), 1280×800 and 390×844: rest, eject, approach, aligned, detent, seated, read, pulse | Reviewed. Fixed from them: the housing floated beside the hologram (no solid card edge), so it now mounts on a lit frame rail |
| Fresh review (Opus) | 0 critical. Important, fixed: the port showed in forced colors at rest (test-first); the ownership doc still described the neck port. Minors deferred (below) |

### Deferred minors

- The camera measures before `data-stage` hides a classic scrollbar, so its pan can be off by about 8 px there.
- The camera fits the shard's approach and readout but not the start of its flight from the Dive button, so on phones the shard enters the zoomed view mid-flight.
- The readout is measured once before the display font may have loaded; the on-screen nudge covers it.
- `readoutOn` could be stronger (assert no nudge was needed).

### Not checked

- The animation watched live in a visible browser (headless frame captures instead).
- Firefox and Safari, real phones, a screen reader.

## Run 29 — 2026-11-29 (Phase 3: a smaller shard seated in a machined slot; automated and manual)

Scope: Clive asked for the shard and port to connect properly, be smaller, and look realistically designed (spec §9.6, plan Task 18) on `feature/cyberpunk-gate`. He approved after a still preview. Still Phase 3. Pixel must not change.

### What changed (Cyberpunk only, stored as `classic`)

- **Smaller:** the shard is 24 × 60 × 5 (was 32 × 82 × 7); the camera stops at 1.8× (was 2.2×); the Dive-button bay is 76 × 32.
- **A real slot:**
  - The side port is a machined 3D block (front plate with screws and status light, top, bottom, a dark throat with cyan light deep inside).
  - Its end plate is built around a slit cut to the shard's cross-section (26 × 7), with a lit lip and a yellow key notch.
  - It's turned slightly toward the viewer so the slit shows.
- **Connected:** the flying shard is a child of the port's 3D world, so the housing's front plate hides the inserted part (the clip at an edge is gone).
- **Review fixes (approved by Clive: 1, 2, 3, 5):**
  1. The start is corrected for the card's pointer tilt by measuring where the shard lands. A real mouse click was 15.3 px off; now 0.1 px.
  2. A 3D identity matrix keeps every approach keyframe on one interpolation path.
  3. The stage is drawn above the Dive button for the whole dive, and Skip is lifted above the zoomed stage. Before this, **Skip couldn't be clicked with a mouse during the zoom**. An intermediate version let the fading Dive button cover the shard at the align beat; frame captures caught it.
  5. Stronger QA (below).

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b`, `npm run build` | **Passed** |
| `npm test` | **Passed**: 222 of 222 |
| `npm run qa:cyberpunk` | **Passed**: 88 of 88. New or changed checks:<ul><li>shard is 24 × 60; the slit is cut to its height and thickness</li><li>the flight starts over the Dive button (0 px), and after a real mouse click with the card tilted (0.1 px; 15.3 px before the fix)</li><li>the shard goes into the card port inside the 3D world with nothing flattening it, at 1280 and 390</li><li>the insert zoom is 1.6–1.8×</li><li>the approach keyframes share one matrix type</li><li>Skip stays on top during the zoom, at 1280 and 390</li><li>the shard is drawn above the Dive button at eject and align</li></ul>Each new check failed before its fix (RED); the layering check was also proven RED against the intermediate rule. |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49, 0 CSP violations |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1` | **Passed**: 0 differences in all 4 states |
| `npm run qa:companion` | **Passed**: 81 of 81 |
| Frame captures (headless Edge), 1280×800 and 390×844, magnified port crops | Reviewed: the slit, lip, and key show; seated, only the cap and a sliver of glass stay outside; the shard is crisp above the Dive button at eject |
| Fresh review (Code Reviewer subagent, Opus) | 0 critical, 0 important, 7 minor. Clive approved fixes 1, 2, 3, and 5 (done above). Not taken: 4 (the `SLIT_H` constant has no effect), 6 (stale "rim" wording; sparks drift slightly when the card is tilted), 7 (the approach spin now uses the card's flatter perspective; judge by eye) |

### Not checked

- The animation watched live in a visible browser (headless frame captures only).
- Firefox and Safari (3D depth sorting of intersecting planes, `@property`), real phones, a screen reader.

## Run 30 — 2026-11-29 (Phase 4a: the "seat and lock" interaction layer; automated)

Scope: Phase 4a of the interactions spec (`docs/superpowers/specs/2026-11-29-cyberpunk-interactions-design.md`; the re-scope box wins) on `feature/cyberpunk-interactions`. Commits: `4b45df9`, `badd2fe`, `7558a28` (the shared acquire layer and tokens), `cdd8649`, `4924364` (buttons and the magnet), and `cbd67c4` (controls, links, and Dive). Pixel must not change. The results below were run at the end of Task 5, after the review fixes (cert-card lift cancelled, decode made safe to overlap). Results from earlier tasks are in their own task reports, not repeated here.

### What changed (Cyberpunk only, stored as `classic`)

- **Brackets and acquire:**
  - Four corner brackets lock onto a target on hover (fine pointers) or keyboard focus.
  - The hooks render only in Cyberpunk (`cpHooks`).
- **Buttons:**
  - Base, circuit, and plate layers.
  - A magnetic pull of at most 3 px on the plate, with the box never moving.
  - Press seats the plate, one pulse runs, and the icon nudges.
  - Secondary buttons turn yellow on acquire.
- **Controls:** the design switch, the Verify pills (they keep their pill), and the gate's Skip intro and Switch to Pixel. Each gets brackets, a yellow frame on acquire, and a 2 px inset on press. No layers and no magnet. The old shared press scale is cancelled. SoundPrompt is hooked, but it renders only in Pixel.
- **Text links:**
  - Plain body links (`a:not([class])`) and the footer's Back to top get a thicker underline trace (1 px → 3 px, yellow) on hover and on focus alike.
  - On press, one short segment runs along the trace.
  - No segment under reduced motion or forced colors.
- **Dive:** brackets only (I11). Its existing 1 px press translate is unchanged.
- **Decode helper:** `src/lib/decode.ts` (an `aria-hidden` overlay copy; the real text is never changed) with a pure, tested `decodeFrame`. A second decode on the same label stops the running one and restores only the label's original opacity. Nothing calls it yet; the hero buttons come with the Shard Reader.
- **No hover lift (I6):** certificate cards no longer lift 4 px on hover in Cyberpunk (review fix), so the Verify pills stay put. Project cards already didn't lift.
- **Unchanged:** the skip link, the card family's brackets and shadow (later), nav, and tabs.

### Results

| Check | Result |
|---|---|
| `npm run lint`, `tsc -b`, `npm run build` | **Passed** |
| `npm test` | **Passed**: 245 of 245. New: `decodeFrame` settles to the real text at t = 1, keeps the label's length at every t, is scrambled before the end, keeps spaces, and is deterministic. It was RED first (module missing) |
| `npm run qa:cyberpunk` | **Passed**: 113 of 113 (after the review fixes). New in Task 5:<ul><li>controls carry the hook with no layers</li><li>controls: hover equals focus (yellow brackets and frame), and focus adds a solid ring</li><li>controls: the raw viewport box never moves (Verify included; RED until the certificate-card lift was cancelled), the frame insets 2 px on press, and there is no magnet</li><li>links: the underline thickens on hover and focus alike, with no brackets</li><li>links: one segment on press, gone after 400 ms</li><li>links: no segment under reduced motion or forced colors</li><li>the skip link's focused look is unchanged</li><li>Dive: brackets on focus and hover, no layers in the gate</li><li>Skip intro and Switch to Pixel get the control treatment</li><li>decode: two overlapping runs on one label (the module loaded in the page) leave it visible at opacity 1, its text unchanged, and no copy behind; RED before the fix (left at opacity 0)</li></ul>The first version of these checks went RED before the build (2 passed, 6 failed). The existing dive checks still pass: the flight starts over the Dive button at 0 px scripted and 0.1 px with a real mouse (limit 4 px) |
| `npm run build && npm run qa:csp` | **Passed**: 49 of 49 |
| Pixel snapshot vs `qa-baselines/2026-11-27-pixel-before-phase1` | **Passed**: 0 differences in all 4 states |
| Pixel state fingerprint vs `qa-baselines/2026-11-29-pixel-states-before-phase4` | **Passed**: 0 differences in all 8 states (hover, focus, pressed; both motion modes) |

### Not checked

- `npm run qa:companion` (not run in Task 5).
- Frame captures at 1280 and 390 for the UI Designer, and Clive watching it live.
- The code review at the end (Code Reviewer).
- Firefox and Safari, real phones, a screen reader.
- The plain-link segment also runs on classless links that have no underline (the Skills matrix headers); those belong to the tabs family, which comes later.

## Run 31 — 2026-12-10 (Pixel JRPG Phase 1: sky canvas, RPG windows, top HUD; automated and manual)

Scope: Phase 1 of the Pixel 16-bit JRPG plan (`docs/superpowers/plans/2026-12-10-pixel-jrpg-phase1.md`; spec in AEGIS `02-Projects/Portfolio/Portfolio Pixel 16-bit JRPG Redesign Plan.md`) on `feature/pixel-jrpg`, branched from `main` = `ad6bd6e`. Commits `702370d`..`abe34c2` (12). Cyberpunk must not change. Results below were run after the final-review fix wave.

### What changed (Pixel only)

- **Sky:** `src/lib/sky.ts` (pure, tested scene model) and `src/components/PixelSky/` (fixed `<canvas>`, integer-scaled, Day clouds and birds, Night stars, moon, fireflies and lit windows, two-layer horizon). Cursor and scroll parallax, hover reactions, click sparkle (Day) or shooting star (Night) in the sky gutters only. Pauses while the tab is hidden; reduced motion draws one static frame.
- **Windows:** sections, hero and footer float as opaque stepped-corner windows over the sky (`--pixel-window-shadow`, Night `#34558f`).
- **HUD:** `src/components/PixelHud/` replaces the fixed left sidebar on PixelPage. Collapsed plates (brand + six section icons, the active one glows), expanded on hover or keyboard focus into labels plus DisplayControls; phones and touch tablets (`hover: none`) use the Menu sheet. `--header-height` is 5.5rem at all widths. `SiteHeader` is now unused (Phase 6 cleanup).

### Results

| Check | Result |
|---|---|
| `npm run lint`, `npm run build` | **Passed** |
| `npm test` | **Passed**: 396 of 396 (new `sky.test.ts`: 11, RED first; `designIsolation` covers both new modules) |
| `npm run test:dist` | **Passed** |
| `npm run build && npm run qa:csp` | **48 of 49**. The failing check, "Cyberpunk dive", is pre-existing on `main`: it waits for `dialog[aria-labelledby="gate-name"]`, but `Gate` is no longer mounted since HeroIntro replaced it. The check needs updating, not the site |
| `npm run qa:companion` | **Passed**: 81 of 81 (after the fix wave; the first run failed "reduced motion … docks": the HUD name was 26.4 px, too short for a whole-pixel 32 px sprite at 1x, fixed with a 32 px line box). The script then crashes in its temp-profile cleanup (`EPERM` on `rm`), after all checks |
| Browser (in-app, dev server) | Sky at 1440×900: backing 360×225, crisp, Day and Night. Windows over the sky with no horizontal overflow at 1440, 1280, 1024, 384. HUD collapsed and hover-expanded at 1280; 384 px plate: six 45×44 links plus a 44 px Menu |
| Pixel snapshot compare | **Not run on purpose**: Pixel's layout was replaced, so every element differs. Cyberpunk safety rests on the diff (no Cyberpunk file changed) and `designIsolation` |

### Not checked

- Reduced motion and `hover: none` in a real browser (the in-app browser cannot emulate them; the companion suite covers reduced motion for the companion only).
- A real touch tablet or phone, Firefox, Safari, a screen reader; 600–900 px layouts by eye.
- Visual calls left for Clive: the Night moon reads as a ring; the expanded HUD wraps to two rows below ~1400 px and covers the brand plate while open; the first window sits close under the HUD; shooting star and sparkle are smaller than the designer's values.

## Run 32 — 2026-12-11 (Pixel JRPG Phase 2: RPG hero, Adventurer sheet; automated and manual)

Scope: Phase 2 of the Pixel 16-bit JRPG plan (`docs/superpowers/plans/2026-12-10-pixel-jrpg-phase2.md`) on `feature/pixel-jrpg`, commits `52f4977`..`d9e21a1` (8) after Phase 1 and the moon fix `653f8d0`. Cyberpunk must not change.

### What changed (Pixel only)

- **Hero:** `src/components/PixelHero/` replaces the inline hero. Quest badge ("Quest" visually hidden on phones), name with a gradient bar, the title as a notched ribbon, the hologram cut-out in a stepped portrait frame (grayscale and halftone tint, full color on hover and always on touch), and an RPG stat bar. The old hero CSS left `App.module.css`.
- **TechMarquee removed** (component, `marqueeItems` and its test). Its companion "start" ledge moved to the hero stats (`data-companion-place="below"`).
- **About:** `src/components/AdventurerSheet/` replaces `AboutBento` (deleted). It has Class, Base and Status badges, the bio as a dialogue box with a "Clive" nameplate, a Current quest card, a Manila card with a sun or moon from the real Manila hour (`manilaHour`, `isManilaDaytime` in `useManilaTime.ts`, tested), and Equipped skills slots.
- **QA harness:** `scripts/qa/companion-browser.mjs` now records a companion line already showing when its watcher attaches. On phones the greeting appeared before the watcher (headless: line at 1702 ms, watcher at 1889 ms), so it was reported "start silent".

### Results

| Check | Result |
|---|---|
| `npm run lint`, `npx tsc -b`, `npm run build` | **Passed** |
| `npm test` | **Passed**: 397 of 397 (new Manila helper tests; `noHardcodedFacts` strip widened to `(?:use|is)Manila\w*`) |
| `npm run test:dist` | **Passed** |
| `npm run qa:companion` | **Passed**: 81 of 81 after `7f1cc55` (before it: 77/81, four phone "start silent"). Known `EPERM` crash in temp-profile cleanup after the checks |
| Final review (Opus) | Ready with fixes: two narrow-screen label overflows plus invisible Night portrait bands, fixed in `d9e21a1` and re-reviewed (3/3 addressed) |
| Label fit (headless, fix wave) | No skill slot or stat label overflows its cell at 320, 360, 414, 660, 800, 1024, 1440, Day and Night; no page overflow |
| Browser (in-app) | Day 1440: hero and sheet correct, Manila card sun and "Daytime". Night 1440: portrait bands visible. 800 and 375: no horizontal page overflow |

### Not checked

- `qa:csp` (still the stale Gate check from Run 31).
- A real phone. In-app Chromium showed the phone greeting about 4.8 s after load, while the headless QA browser showed about 1.7 s; this gap was not explained.
- Portrait mask in Safari; reduced motion and `hover: none` in a real browser; Firefox; a screen reader.

## Run 33 — 2026-12-11 (Pixel Field Guide: whole redesign, cleanup, review fixes; automated and manual)

Scope: the Pixel design rebuilt as the "Monster Field Guide" from the approved mockups (`docs/mockups/`), on `feature/field-guide` cut from `feature/pixel-jrpg` `4b71044`. Plan: `docs/superpowers/plans/2026-12-11-pixel-field-guide.md`. Commits `b6b2862`..`6aeb8bf` (14). Cyberpunk must not change.

### What changed (Pixel only)

- **Sections:** opening route hero, trainer profile with the night fair, skills satchel, credentials passport, quest board console, quest view at `?quest=slug` (lantern trail, replaces the case study dialog), field notes, evolution route, end credits (replaces the contact section and footer).
- **Shell:** expedition rail with an "Explored" meter, Lumikit guide (replaces the sprite companion), three screen wipes (blinds, sweep, tiles), DotGothic16 self-hosted.
- **Removed:** Day/Night theme (preference, `theme-init.js`, tokens, switch transition), Pixelify, the Companion engine with its QA script and exporter, and every old Pixel component this branch orphaned (52 files deleted).
- **Copy:** facts from `src/content` only; Clive confirmed the field notes and journey text, including the quest month ranges and "Scored 100".

### Results

| Check | Result |
|---|---|
| `npm run lint`, `npx tsc -b`, `npm run build` | **Passed** |
| `npm test` | **Passed**: 295 of 295 (fewer than Run 32 because the companion, sky and onScreen tests were deleted with their code; new tests for scenery, transitions, field guide content, quest routing and the route) |
| `npm run test:dist` | **Passed** |
| `npm run build && npm run qa:csp` | **34 of 35**. The failing "Cyberpunk dive" check is the pre-existing stale Gate check (Run 31). The first run caught Pixel body text asking for an unregistered "Plus Jakarta Sans"; fixed in `b4ba222` |
| `npm run qa:cyberpunk` | **171 of 223**. The base commit `4b71044` fails 51 of 235 (stale checks). Every failure new on this branch checks the old Pixel page (pixel-guards, "5 project cards", Pixel `#contact`, "Pixel has no scan"); every Cyberpunk group result matches the base |
| Review Focus 2 (reduced motion) | **Passed**: the snapshot capture (reduced motion) has 0 animated elements of 3,359; wipes, passport, insert and credits use their static paths |
| Review Focus 4 (design switch) | **Passed**: after Cyberpunk and back, no `.wipe.k-*` node and idle `requestAnimationFrame` calls steady (36 then 35 per 2 s) |
| Pixel snapshot | **Re-baselined** at `qa-baselines/2026-12-11-field-guide` (pixel-night desktop and mobile); every Pixel element changed, so no compare |
| Final review (Opus) | 3 Important, 13 Minor. Clive approved fixing all but the `package.json` items; fixed in `6aeb8bf` and checked in the browser: insert then design switch leaves no `?quest`, double "Next" adds one history entry, Lumikit's live region holds the whole line, the tab title is restored |
| Browser (in-app) | 1280 and 375: no horizontal overflow; passport turns and focus; quest board, quest view, Prev/Next, Back to the board with focus on the cartridge; notes trail and evolution stops by scroll; credits |

### Not checked

- A real phone, Firefox, Safari, a screen reader (the live-region fixes are checked in the DOM only).
- Reduced motion by the operating-system setting (covered by the snapshot's emulation only).
- `package.json` still lists `qa:companion` (its script is deleted) and `@fontsource-variable/pixelify-sans` (unused): waiting for Clive's OK, as that file also holds his `cybercore-css` change.

### Release (2026-12-11)

Clive approved the merge and deploy. `main` fast-forwarded from `ad6bd6e` to `6f429e4` (42 commits: Pixel JRPG Phases 1–2 from `feature/pixel-jrpg` plus the Field Guide). On `main` before the push: `npm test` 295/295, lint, build and `test:dist` **Passed**. Vercel production deploy **Passed** (commit status success). Live check at https://clive-benito.vercel.app: Pixel design with the eight Field Guide sections, Plus Jakarta Sans and DotGothic16 loaded, `theme-color` `#07111f`, `?quest=pedalya` opens the quest view with 5 camps, 0 console errors.

## Run 34 — 2026-12-12 (Pixel: package cleanup, cartridge insert timing, button sounds)

Scope: two follow-ups to Run 33 on `feature/field-guide`, each fast-forwarded to `main` and deployed with Clive's approval.

- `f02eac9`: `package.json` drops the `qa:companion` script (its file was deleted in Run 33) and `@fontsource-variable/pixelify-sans` (unused); lockfile updated with `npm uninstall --package-lock-only`. Clive's uncommitted `cybercore-css` edit was kept out of the commit and restored afterwards.
- `35b9fad`: the quest console shakes, lights and boots only once the cartridge is seated (it used to start on click). The quest wipe starts while the cartridge is still in the slot (it used to fly back to the shelf first). Nine new synthesised cues (`select`, `peek`, `insert`, `boot`, `stamp`, `flip`, `chirp`, `lantern`, `travel`), set per button through `data-sound`; `soundFor` reads cue names from the cue table.

### Results

| Check | Result |
|---|---|
| `npm test` | **Passed**: 295 of 295 after `f02eac9`; 296 of 296 after `35b9fad` (new test: every Field Guide cue is accepted through `data-sound`; the existing cue test checks each cue is distinct and at most 0.4 s) |
| `npx tsc -b`, `npm run lint`, `npm run build` | **Passed** |
| Browser (dev server, insert order) | **Passed** with the flight animations finished by script, because the hidden browser pane paused animations: flying, no shake or boot; seated, shake, LED and boot screen on and the `boot` cue plays; about 1.4 s later the tile wipe covers with the cartridge still in the slot. Cartridge click plays `select` (988 then 1319 Hz) |
| Vercel production deploys | **Passed** for `f02eac9` and `35b9fad` (commit status success) |
| Live site | **Passed**: 8 sections, Plus Jakarta Sans and DotGothic16 loaded, `data-sound` present on cartridges and stamps, 0 console errors |

### Not checked

- The new sounds by ear, and the cartridge flight at real speed.
- `qa:csp` and `qa:cyberpunk` were not rerun (Pixel-only changes; Cyberpunk files untouched except the shared sound table, which only gained cues).
- Code Reviewer pass skipped for these two small changes (token thrift).

## Run 35 — 2026-12-13 (Pixel: phone layout)

Scope: the approved phone layout (`docs/mockups/pixel-phone/`, untracked) built into the Pixel page at 52rem and below, on `feature/field-guide`. Not pushed or deployed.

- The expedition rail becomes a strip that names the current section and opens a menu: eight sections, Sound and Switch to Cyberpunk. New areas are announced in the strip.
- Only Lumikit floats at the bottom; his bubble hides after 3 seconds and all of it closes it. On the quest page the controls end the page.
- Skill details open under the tapped row with a quest list; six pockets in two columns.
- Cartridges are a swipe row; the console slot and Insert share one screen.
- Larger tap targets and text, one-row sound offer, "Tap" wording.
- Also fixed, at every width: the "New area" notice could stay on screen after scrolling quickly back to a visited area.

### Results

| Check | Result |
|---|---|
| `npm test` | **Passed**: 299 of 299 (3 new: row end for skill details, and the breakpoint matching `phone.css`) |
| `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed** |
| `npm run build && npm run qa:csp` | **34 of 35**. The failing "Cyberpunk dive" check is the stale Gate check recorded in Runs 31 and 33 |
| Snapshot, desktop Pixel (1280) and Cyberpunk (desktop and mobile) | **Passed**: 0 differences. The first Pixel desktop baseline had one odd margin; a recapture of the original code matched the new build exactly |
| Headless Chromium at 320, 360, 375, 390, 414, 640, 768, 812x375 and 832 | **Passed**: no sideways overflow on the home page; console slot to Insert spans 461 to 548 px, which fits every portrait size but not 812x375; tap targets at least 44x43 px except "Scroll to explore" (34 px tall); the rail returns at 833 |
| Behavior at 375 | **Passed**: menu opens, closes on Escape (focus returns), outside tap and link tap; a tapped skill does not move (0 px); the picked cartridge centers; insert opens the quest; Back restores focus to the cartridge; design switch from the menu; resize across the breakpoint keeps one set of controls; 0 console errors |
| Code Reviewer | 1 Important, rejected after checking (`SoundPrompt` renders only in Pixel); 4 minor and 1 nit, left for Clive |

### Not checked

- A real phone, Safari, Firefox, a screen reader.
- The quest page was measured at 375 only.
- `qa:cyberpunk` was not rerun (no Cyberpunk file changed; its snapshot is identical).

## Run 36 — 2026-12-13 (Cyberpunk: phone layout)

Scope: the approved phone layout (`docs/mockups/cyberpunk-phone/`, untracked) built into the Cyberpunk page at 760px and below, on `feature/field-guide`. Not pushed or deployed. On a phone held sideways, the header, section spacing and skill categories change too.

- The bar names the current section, its node and the sync, and opens the menu; the name moved into the menu. Sideways, the bar stays on screen.
- Each project card carries its own picture; the preview emitter is gone on phones.
- Skill categories sit two across (three sideways). The résumé years stay inside the strip.
- One row of credential filters, a shorter badge card, Previous and Next instead of ten ticks, the Credly link last.
- Contact commands sit two across, with touch wording and the email address on one line.
- Text of 12 px and targets of 44 px at least, in the page and the project viewer, upright.

### Results

| Check | Result |
|---|---|
| `npm test` | **Passed**: 299 of 299 (no new tests) |
| `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed** |
| Snapshot, Pixel (desktop and mobile) and desktop Cyberpunk (1280) | **Passed**: 0 differences against a build of `be0168d`. The first baseline had one odd margin that a recapture of the old build did not |
| Headless Chromium at 320, 360, 375, 390, 414, 600, 760, 761, 768, 667x375, 812x375 and 932x430 | **Passed**: no sideways overflow, no clipped badge backs. Up to 600 wide and at 667x375, no page text under 12 px and nothing under 44 px except the hidden skip link. The viewer's five panels were measured at 375 only |
| Behavior at 375 | **Passed**: the section button opens the menu, Escape closes it and returns focus, a link jumps, the viewer opens and closes with focus back on the card, Previous and Next work, rotating and resizing to 1280 and back keeps one header |
| 320x200 (1280x800 at 400% zoom) | **Passed**: the bar still scrolls away and nothing overflows |
| `qa:cyberpunk`, full run on the old build and on this one before the last spacing fix | Old build: 150 passed, 60 failed (stale checks). This build: 141 passed, 61 failed; the new failures were the `topbar` group and one press check |
| `qa:cyberpunk --only topbar,controls` after updating its phone checks | **24 of 26**. Both failures also happen on the old build |
| Code Reviewer | No must-fix; 4 should-fix, all fixed (see below); 6 minor, left as they are |
| After the review fixes | **Passed**: tests 299 of 299, tsc, lint, build, `test:dist`; the same three snapshots at 0 differences; `qa:cyberpunk --only topbar` 20 of 20 |

Review fixes, with Clive's approval: the viewer's light stays at its own emitter when the open project's card is off screen (checked at 375x667 after a switch); the section button names the menu it controls; a project without a screenshot uses the full card width (checked by removing one picture).

### Not checked

- A real phone, Safari, Firefox, a screen reader.
- The updated `archive` and `wallet` phone checks have not run in the suite: both groups stop earlier on stale checks. The same facts were measured directly.
- Sideways, above 760px wide, small text and buttons are not raised, and the project viewer's first panel needs scrolling to reach its links.
- `qa:csp` was not rerun.

## Run 37 — 2026-12-13 (Cyberpunk: How it works on phones, interface sounds)

Scope: two changes Clive asked for before shipping, on `feature/field-guide`. Not pushed or deployed.

- "How it works" runs down the panel on phones: full-width stages joined by short upright cables with their labels. Before, half-width stages sat beside cables pointing at nothing, because a later rule undid the one that hid them.
- Cyberpunk has its own synthesized sounds for buttons, links, menus, the dive, section cuts, the viewer, the process signal, skills, badges and contact. The Sound switch now shows in Cyberpunk. Off by default, one choice for both designs.

### Results

| Check | Result |
|---|---|
| `npm test` | **Passed**: 300 of 300 (1 new: Cyberpunk cues are short and distinct) |
| `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**; the build now warns that the main script is just over 500 kB |
| Snapshot against `be0168d` | **Passed** for Pixel, desktop and mobile: 0 differences. Desktop Cyberpunk: 11 differences, all the new switch |
| Notes recorded in headless Chromium, 1280 and 375 | **Passed**: silent by default, after switching off, and with sound saved on before the first tap; every action tried plays its cue. The viewer's close sound comes late, see below |
| Process panel at 320, 375, 740, 768, 1280 | **Passed**: no cut-off text; 768 and 1280 keep the row layout |
| Sound switch at 896, 1024, 1280 | **Passed**: covers no section text after a jump |
| `qa:cyberpunk`, full | 150 passed, 60 failed, the same totals as the old build. One press check failed here that passed then; it also fails on the old build in repeat runs |
| Code Reviewer | No must-fix; findings left for Clive. Confirmed: the viewer's close sound plays 1.4 to 1.5 s after the tap, when the closing animation ends |

### Not checked

- How the sounds actually sound: no one has listened to them yet. A real phone, Safari, Firefox, a screen reader.

## Run 38 — 2026-12-13 (Cyberpunk: richer sounds, cues for the animations, Run 37 findings)

Scope: Clive asked for more futuristic sounds, sounds for the animations, and fixes for Run 37's four findings. On `feature/field-guide`, not pushed or deployed.

- The sound engine can now use noise, sweeping filters, detuned voices, frequency modulation, and a short echo behind a limiter. Cyberpunk's cues moved to `src/lib/cyberCues.ts`. All still synthesized; no audio files.
- New cues follow the hero dive beat by beat, each section's first entrance, the project viewer opening, closing, switching and changing panels, the process signal, and the contact console's answer.
- Fixed: the close sound starts with the close; a section link on desktop plays only the cut; the process is silent once the viewer starts closing; the active stage sits level on phones.

### Results

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 300 of 300 tests |
| All 25 Cyberpunk cues rendered offline and measured | **Passed**: highest peak 0.31 of full scale; loudness balanced after a first uneven pass |
| Cues recorded with their times in headless Chromium: 1280, 375, and 1280 with reduced motion | **Passed**: silent when off and before the first click; dive beats on time; close sound within 2 ms of the click (was 1.4 to 1.5 s). Reduced motion gets short cues only |
| Pixel: 17 cues compared with the previous commit, note by note | **Passed**: 0 differ |
| Snapshots against Run 37's build, all four views | **Passed**: 0 differences |
| Code Reviewer | No must-fix; two should-fix and three minor findings left for Clive |

### Not checked

- How the sounds actually sound. A real phone, Safari, Firefox, a screen reader. `qa:cyberpunk` was not rerun after Run 37.

## Run 39 — 2026-12-13 (Cyberpunk: audio start fixes, fewer sounds)

Scope: Clive approved Run 38's two should-fix findings, and asked not to overuse sounds. On `feature/field-guide`, not pushed or deployed.

- Audio now starts inside the visitor's click or key press, and starts again after the phone pauses it. The reviewer's version (start it when sound is enabled) would also have run at page load, outside a click.
- A browser without the echo and limiter parts plays the cues plain instead of staying silent.
- Removed: the section entrance scan, the cable ticks, the skill and project buttons on the skills board, and three of the dive's six sounds. One sound per action is left; the process has two (tap, arrival) and the dive three.

### Results

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests (1 new: cues still play without the echo parts) |
| Audio start in headless Chromium, with sound saved on | **Passed**: nothing at load; created inside the first click; restarts on a click after being paused. Same with the echo parts removed |
| Cues recorded at 1280, 375, and 1280 with reduced motion | **Passed**: as listed above, silent when off and before the first click |
| Pixel: 17 cues compared note by note | **Passed**: 0 differ |

### Not checked

- Real Safari and Firefox, a real phone, a screen reader, and how the sounds sound. No separate Code Reviewer pass: small fixes plus removals.

## Run 40 — 2026-12-13 (Cyberpunk: dark sound set)

Scope: Clive found the sounds not dark enough and the glitch a poor fit, and wanted the sounds removed in Run 39 replaced, not just gone. On `feature/field-guide`, not pushed or deployed.

- Every Cyberpunk cue rewritten: low growling saws, heavy metal, muffled static, uneasy low intervals. The engine adds distortion and a dark reverb (replacing the echo).
- The glitch is now one growl chopped in three by the cut, then a power drop.
- Gaps filled without more cues per action: one long build covers the dive until the shard seats, one hum runs along the process cables, skill buttons get the quietest click, and the glitch's tail covers a section settling in (desktop).

### Results

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests |
| All 21 cues rendered offline and measured | **Passed**: average pitch about 160 to 590 Hz (the first set: about 440 to 2000 Hz); highest peak about 0.33 of full scale; balanced for full range and above 300 Hz, roughly what a phone speaker plays |
| Cues recorded at 1280, 375, and 1280 with reduced motion | **Passed**: one per action; dive three, process two |
| Audio start, and a browser without the new engine parts | **Passed** |
| Pixel: 17 cues compared note by note | **Passed**: 0 differ |

### Not checked

- How the sounds sound to a person. Real Safari and Firefox, a real phone, a screen reader. No separate Code Reviewer pass.

## Run 41 — 2026-12-13 (Cyberpunk: sound candidates in the lab)

Scope: Clive rejected Run 40's dark set and settled a new character with me: a sleek hacker interface. The sound lab (`sound-lab.html`, dev server only) now has 3 versions of 19 sounds to pick from. **The site still plays the rejected cues**, through a cleaner output, until he has picked. Not pushed or deployed.

- The engine's distortion and dark reverb are gone; a small soft room and the limiter stay.

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests; the picker is not in the built site |
| Lab in headless Chromium, 1280 and 375 | **Passed**: all 57 play buttons start audio, no errors; picks and notes survive a reload; no sideways overflow |
| Loudness of the 57 versions, measured offline | **Passed**: matched within a group to about 1 dB, one version about 2 dB lower |
| Pixel: 17 cues compared note by note | **Passed**: 0 differ |

Not checked: how they sound (Clive picks by ear). No Code Reviewer pass: a local tool; the winners get one once wired in.

## Run 42 — 2026-12-13 (Cyberpunk: Clive's 19 picked sounds)

Scope: the versions Clive picked by ear in the sound lab now play on the site, and the picker is gone. On `feature/field-guide`, not pushed or deployed.

- Filters, skill categories and Copy have their own sounds. The dive and the project viewer share nothing.
- Run 41's loudness matching was wrong: the limiter holds back the first moments of a fresh audio context, so sounds starting at 0 measured up to about 10 dB too quiet. Remeasured with the limiter settled and corrected, so a few play quieter than they did in the lab: section links, skills, closing a menu and closing a project by about 7 to 8 dB.

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests |
| Each wired sound compared with the picked version, before the level correction | **Passed**: the same, within 0.7 dB |
| Loudness after correction | **Passed**: buttons about -27 dB, frequent ones -29, dive and project opening -24. Pixel's range is -24.5 to -31.5 |
| Cues recorded at 1280, 375, and 1280 with reduced motion | **Passed**: each action its own cue, on time; silent when off and before the first click. Copy at 1280 only, Previous / Next at 375 only |
| Pixel: 17 cues compared note by note | **Passed**: 0 differ |
| Code Reviewer | No must-fix or should-fix. One outdated comment corrected; two notes left as they are |

Not checked: real Safari, Firefox, a phone, a screen reader. The Sound control by the Dive button is only mocked up.

## Run 43 — 2026-12-13 (Cyberpunk: the dive sound matches the dive)

Scope: Clive reported that the hero's sound does not match its animation. On `feature/field-guide`, not pushed or deployed.

- Cause 1: the opening was one 1.9 s swell that peaked near the end, while the shard appears at about 0.4 s, flies fastest at about 1.25 s and slows to line up. The touch and the push into the socket had no sound.
- Cause 2: when Dive is the page's first click, the browser's audio starts late (about 80 to 110 ms in headless Chromium), so the whole opening trailed the shard.
- Fix: the notes are rewritten around the measured motion, keeping the same soft tones and noise as the version Clive picked, and the opening is split in two (`charge`, `unfold`) so the flight starts on its own beat.

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests |
| Note times against the shard's measured motion, 1280 and 375 | **Passed**: shard appears, lift, flight peak, touch, lock and screen swap each have their note. The first 0.4 s can still start about 0.1 s late if Dive is the first click |
| Loudness of the dive | **Passed**: -23.9 dB, target -24 (measured before the split, same notes) |
| Pixel: 17 cues compared note by note | **Passed**: 0 differ |

Not checked: how the new dive sounds to a person; a real phone, Safari, Firefox. No Code Reviewer pass (note data and one added beat).

## Run 44 — 2026-12-13 (Cyberpunk: Sound switch under the Dive button)

Scope: the placement Clive chose (A). The same Sound setting as the header's switch, through a shared `useSoundToggle`. On `feature/field-guide`, not pushed or deployed. Clive also approved the dive sound from Run 43.

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests |
| Click and Space turn it on and off, and both switches agree: 1280x800, 1280x600, 768x1024, 375x812, 375x667, 320x568 | **Passed**: confirmation sound on, "back" off, choice saved, no horizontal overflow, 44 px tall, clear of the scroll hint |
| Phone held sideways, 812x375 and 667x375 | **Passed, with a limit**: the switch starts just below the screen edge; a short scroll or Tab brings it into view. The hero was already taller than the screen there (408 px, now 462) |
| Dive timing with the switch in place, 1280 and 375 | **Passed**: the beats have not moved |
| Pixel snapshot, old build against new, desktop and mobile | **Passed**: identical |
| Code Reviewer | One minor finding, open: during about 1.8 s of the dive the actions area fades to 16%, so the keyboard focus ring on the switch fades too. The Dive button already had this |

Not checked: real phone, Safari, Firefox, screen reader.

## Run 45 — 2026-12-13 (Pixel: Next in the Credentials passport)

Scope: Clive reported that Next does not work properly in Pixel's Credentials section. On `feature/field-guide`, not pushed or deployed.

| Cause | Fix |
|---|---|
| Below about 1456 px wide, the side menu's "Credentials" label covered Next and took its clicks. At 1280 px, Next could not be clicked | Between the phone layout and 91rem, the menu's labels show on hover or focus only, and only its dots take clicks |
| Entries differ in height, so Next moved away from the pointer | The page scrolls by the difference, so the pressed button stays in place |
| Clicks during the 0.9 s page turn were ignored | A press during a turn continues from the entry it is turning to |

| Check | Result |
|---|---|
| `npm test`, `npx tsc -b`, `npm run lint`, `npm run build`, `npm run test:dist` | **Passed**: 301 of 301 tests |
| Next: 7 slow clicks in one spot, then 5 clicks 350 ms apart, at 1280, 900 and 375 | **Passed**: every click counted, in order. Before the fix, 0 of 7 at 1280 and 3 of 7 at 375 |
| Previous, quick direction changes, Back during a turn, keyboard; 1280, 1536, 375, and 1280 with reduced motion | **Passed**; focus lands on the new entry or the stamp. Run before the menu rule was limited to the side menu; the passport code has not changed since |
| Side menu at 833 and 1024, phone menu at 375, 768 and 832 | **Passed**: both open and go to Credentials |
| Code Reviewer | Found that the first version of the menu rule would also have blocked the phone menu; fixed. Left as they are: on tablets with the side menu, the current section's name no longer shows; the current dot's click area slightly overlaps the one above |

Not checked: real phone, Safari, Firefox, screen reader.
