# Handoff to Antigravity: Cyberpunk FUI v6 port, Tasks 6–11

**From:** Claude Code (primary full-stack). **To:** Antigravity (backup full-stack developer and backup documenter).
**Date:** 2026-12-06. **Why:** Claude Code's weekly tokens are low, so Clive assigned Tasks 6–11 to Antigravity.
**Repo:** `C:\Users\Clive\Documents\Portfolio`. **Branch:** `feature/cyberpunk-interactions` (local only). **HEAD:** `0544611`.
Nothing on this branch is pushed. Never push or deploy without Clive's explicit OK.

## 1. Read first, in order

1. Vault rules (`C:\Users\Clive\Documents\AEGIS`):
   - root `AGENTS.md`
   - `00-System/CLIVE.md`
   - `04-AI-Agents/Antigravity/ANTIGRAVITY.md`
   - `04-AI-Agents/CODING-SESSION-CLOSEOUT.md`
2. Clive's global rules: `C:\Users\Clive\AGENTS.md`.
3. Spec (approved, binding): `docs/superpowers/specs/2026-12-06-cyberpunk-fui-v6-design.md`.
4. Plan: `docs/superpowers/plans/2026-12-06-cyberpunk-fui-v6.md`. Do **Tasks 6–11 in order**.
5. Task log (ledger, git-ignored): `.superpowers/sdd/2026-12-06-cyberpunk-fui-v6/progress.md`. Read every `Ruling:`, `minor (deferred)`, `⚠️` and `Note (Clive` line.
   - `context.md` in that folder holds the binding global constraints and project rules, including the Pixel snapshot command.
   - The `task-N-report.md` files there show what Tasks 1–5 actually built.
6. Visual reference only (do not copy its code): `C:\Users\Clive\.gemini\antigravity\brain\dc055654-fd49-42b6-be19-e9fc4e19c56c\portfolio-redesign-mockup-v6.html`.
7. Fact source for project content: the "Verified GitHub Study" in `AEGIS/02-Projects/Portfolio/Updates/2026-12-06 - Portfolio Copy Compression, GitHub Study, and Cyberpunk FUI Mockups v1-v6 (Antigravity Handoff).md`.

## 2. Clive's decisions (2026-12-06; do not reopen)

- **Scroll:** native scroll plus a glitch on section arrival. Not a paged deck, and no scroll hijacking.
- **Tracker:** a right rail on desktop and a sticky top strip on phones.
- **Glitch timing:** fires at mid-rise (`useSectionSync` IntersectionObserver band). The glitch is **silent**.
- **"How it works" pipeline:** plays once, and replays on node hover or focus. It never loops.
- **CLI:** accepts free typing as well as the quick-command chips.
- **Contact pins:** steel at rest, cyan when lit. Yellow is reserved for action.
- **Accent bars:** remove every Cyberpunk `border-left` accent bar.
- **Review:** Clive reviews the finished product live and adjusts afterward, so build to the spec rather than pausing for mockups.

## 3. Done (Tasks 1–5: reviewed by a task reviewer, fix rounds closed)

| Task | What | Commits |
|---|---|---|
| — | Spec and plan | `4b8fc18` |
| 1 | `[data-cp-chamfer]` rule (`--cp-notch-a/-b`, `="frame"` ring variant) in `src/styles/cyberpunk-base.css`; no accent bars; `src/lib/contrast.ts` (`composite`, `contrastRatio`) | `fe3d3ce`..`10a20e8` |
| 2 | `src/lib/glitch.ts` (`decideGlitch`, settle 90 / cooldown 600 / GLITCH_MS 300), `useSectionGlitch`, `markJumping`/`isJumping` in `sectionStack.ts`, `cyberpunk-glitch.css`, QA group `glitch`; first-load deep link never glitches | `c3039f2`..`2161d08` |
| 3 | NodeLine: `data-lock` flicker and ring, `SYNC 042%` jitter via a ref, phone strip 12/6 plus 6 mini diamonds | `2869a3d`..`64131a6` |
| 4 | `Project.flow?` / `ownership?` (`types.ts`), all 4 projects filled from the GitHub study; `PageId = 'img' \| 'what' \| 'how' \| 'did' \| 'proof'` | `73cd419` |
| 5 | Real 5-panel `HoloPanel.tsx`, `src/lib/pipeline.ts` (`pipelineSchedule`), animated pipeline; `did` only when `owned` or `role` is non-empty; no empty lists | `0544611` |

Last verified (Task 5):

| Check | Result |
|---|---|
| `npm test` | 358 pass |
| lint / build | clean |
| `qa:cyberpunk --only viewer,archive` | pass |
| Pixel snapshot | 0 differences |

## 4. Your work: Tasks 6–11

Follow the plan text for each task. Do them one at a time.

For each task:
1. Write the failing test or QA check first.
2. Implement.
3. Run the per-task checks in `context.md`.
4. Commit by path.
5. Self-review the diff.
6. Log a line in `progress.md`:
   - `Task N: complete (commits a..b)`, plus any `Ruling:` or `minor (deferred)` lines.

| Task | Scope | Carry-over notes |
|---|---|---|
| 6 | Cartridge shards, emitter screenshot, button-free Fresnel viewer (V24) | `HoloPanel` already gets a `front` prop. Pipeline `START_MS` (700 ms) assumes the current lift timing: if you change the open timeline, retune it. Chamfer shards with `data-cp-chamfer` at 14/6; pins steel→cyan. |
| 7 | Credentials deal / switch / flip / tilt | Card faces already use `data-cp-chamfer="frame"` (22/22). Keep V21 navigation. |
| 8 | Personnel scanner entrance | Check the real QA group name for this section in `scripts/qa/cyberpunk-shell.mjs` first. |
| 9 | Netrunner CLI | Text nodes only, never HTML. `test:dist` must still show the email isn't in the build. |
| 10 | Copy compression | `Section`'s `intro` prop stays (Pixel). Counts come from `derived.ts`; add derived helpers if missing. |
| 11 | Full checks, manual passes, Code Reviewer, closeout | See section 5. |

**Fold these Task 5 minors into Task 6** (same files):
- Move the pipeline packet `<i>` out of the `<ol>` into a wrapper.
- Add `role="list"` to `.pipeline`.
- Consider one `focusin` replay on the `<ol>` instead of 4 `tabIndex=0` nodes.
- Decide whether `project.collaboration` should show in the `did` panel. It is currently not rendered by any viewer panel.

## 5. Task 11 must also cover

- **Manual contrast samples:** `.pipeline li span` and `.group h4` in the viewer, over the worst-case backdrop. These were never measured.
- **Ledger minors:** triage every `minor (deferred)` line, Tasks 1–5. Notable:
  - The `frame` ring sits about 1 px inside the clip edge.
  - The control hover was not re-shot after the ring rework.
  - The glitch QA wobble check is `<= 1`.
  - The lite tier is not asserted.
- **Full suite once:** `npm test`, `lint`, `build`, `test:dist`, `qa:cyberpunk` (all), `qa:csp`, `qa:companion`, the Pixel snapshot and the Pixel state fingerprint.
- **Manual passes:**
  - 375 and 1280 wide for all 6 scenes.
  - Keyboard only.
  - NVDA.
  - Reduced motion.
  - Forced colors.
  - Trackpad wobble.
- **Code Reviewer pass:** run it over `54915de..HEAD`. Give the findings to Clive, and fix only what he approves.

## 6. Hard rules (summary; `context.md` is binding)

- **Pixel:** look, DOM and behavior never change. The Pixel snapshot must show 0 differences after every task.
- **Dependencies:** none new.
  - `cybercore-css` in the uncommitted `package.json` is Clive's reference only. Never import, commit or remove it.
  - Never stage `package*.json`, `.claude/`, `reports/` or `research_notes/`.
- **Git:** no stash, `reset`, `checkout --` or `clean`. Never push.
- **Motion:**
  - Animate only `transform`, `opacity` and `clip-path`.
  - No more than 3 flashes a second.
  - Reduced motion shows the final state at once.
  - Forced colors: no overlays.
- **Accessibility:**
  - Targets are at least 44 px.
  - Everything is keyboard reachable.
  - Decorative layers are `aria-hidden`.
- **Facts:** only from `src/content` or the verified GitHub study.

## 7. Documentation owed (Antigravity as backup documenter)

Claude Code did **not** write the AEGIS coding-session closeout for Tasks 1–5: implementation is complete and reviewed, but the documentation is handed over. In your closeout:

- One session record covering Claude Code's Tasks 1–5 (commits above) and your Tasks 6–11, kept as separate sections.
- The daily note `07-Daily-Notes/2026-12-06` (or the date you finish).
- `06-Tasks` for anything left open.
- A read-back.
- Flag it for Codex reconciliation with Portfolio Open Items, the Decisions Log and Project Evidence.

## 8. When done

Report to Clive:

- Each task's status and commits.
- Exact check results.
- What wasn't verified.
- The Code Reviewer findings.

Then wait for his live review. Do not push or merge.
