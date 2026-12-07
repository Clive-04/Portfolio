# Handoff to Antigravity: Cyberpunk Shard Reader v2, Tasks 8–12

**From:** Claude Code (primary full-stack). **To:** Antigravity (backup full-stack developer and backup documenter).
**Date:** 2026-12-03. **Why:** Claude Code's tokens are low. Clive assigned the remaining tasks to Antigravity.
**Repo:** `C:\Users\Clive\Documents\Portfolio`. **Branch:** `feature/cyberpunk-interactions` (local only). **HEAD:** `18fd41b`.
**Production:** `5efa19e` (main). Nothing on this branch is pushed.

## 1. Read first, in order

1. Vault rules (`C:\Users\Clive\Documents\AEGIS`):
   - root `AGENTS.md`
   - `00-System/CLIVE.md`
   - `04-AI-Agents/Antigravity/ANTIGRAVITY.md`
   - `04-AI-Agents/CODING-SESSION-CLOSEOUT.md`
2. Clive's global rules: `C:\Users\Clive\AGENTS.md`.
3. Spec: `docs/superpowers/specs/2026-12-02-cyberpunk-shard-reader-v2-design.md`. It is approved, and it amends `2026-11-29-cyberpunk-shard-reader-design.md`.
4. Plan: `docs/superpowers/plans/2026-12-02-cyberpunk-shard-reader-v2.md`. Do Tasks 8–12 in order.
5. Task log (ledger, not in git): `.superpowers/sdd/2026-12-02-cyberpunk-shard-reader-v2/progress.md`, especially every `Clive`, `Ruling:` and `minor (deferred)` line. The same folder holds `implementer-rules.md`, `global-constraints.md`, `pixel-checks.md` and `reviewer-instructions.md`, all binding.
6. Mockups, the visual source of truth: `.superpowers/brainstorm/282-1796213359/content/`.
   - Task 8: `content-loadout.html` (concept A) and `content-loadout-scale.html`
   - Task 9: `content-personnel.html` (concept A)
   - Task 10: `content-credentials-v2.html`
   - Task 11: `content-comms.html` (concept A)

## 2. Done (Tasks 1–7, all verified locally)

| Task | What | Commits |
|---|---|---|
| 1 | Section photo backdrops, gradient scrim, alpha-aware contrast QA | `ce65cf1`..`000ce19` |
| 2 | Hologram card in the hero; gate docks only from the top (`canDock(wide, scrollY)`) | `54c0f51`..`cfd5c2e` |
| 3 (milestone) | Right-edge `NodeLine` and top bar; ReaderRail removed | `4da0564`..`42820aa` |
| 4 | Identity dossier; `profile.location`, `status`, `education.short` | `2aa6ffc`..`d116ce0` |
| 5 | Shard rack, page emitter, non-crossing conduits | `467b8fb`..`690e462` |
| 6 | Layered 3D hologram viewer (native dialog, paged panels, "Panel N of 8") | `e2bcd03`..`32b67fa` |
| 7 (milestone) | One continuous open/close/switch motion, once-only effects, icon-only top bar, hover glow, drawer reveal | `6f21dfc`..`18fd41b` |

Last full gate: `qa:cyberpunk` 270/270 and `npm test` 313/313. The Pixel snapshot and state fingerprint show 0 differences, `qa:companion` 81/81, `qa:csp` 49/49.

## 3. Left: Tasks 8–12

Follow the plan. Task 12 is a milestone. Its final review and copy review need Clive.

## 4. Clive's rules for this work (binding)

- **One task at a time.**
  - Build only what the task's brief names. Make a brief with `C:/Users/Clive/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/subagent-driven-development/scripts/task-brief <plan> N`, or read the task in the plan.
  - If a change beyond the brief seems needed, or you're unsure, **stop and ask Clive**. Don't guess.
- **After each task:**
  1. A code review.
  2. Ask Clive which findings to fix.
  3. One fix round.
  4. Document it in the vault: session record with `agent: Antigravity`, Open Items, daily note, and a read-back.
  5. Give Clive a Codex prompt for the canonical notes.
  6. **Ask Clive to confirm tokens are left before starting the next task.**
- **Pixel is the default design.** Its look, DOM and behavior must never change. The Pixel appearance snapshot must show 0 differences after every task (see `pixel-checks.md`).
- **Git:**
  - Stage by path only.
  - Never stage `.claude/`, `package.json`, `package-lock.json`, `reports/` or `research_notes/`. Clive has uncommitted work there, including the reference-only `cybercore-css`: never import, use or remove it.
  - Never use `git stash`, `checkout --`, `reset` or `clean`.
  - **Never push, PR, merge or deploy.**
- **Content:**
  - No new dependencies; the CSP is unchanged; no WebGL; no perpetual motion.
  - Reduced motion means instant changes; forced colors means plain styling.
  - Text contrast is at least 4.5:1.
- **Content-driven:** adding a project, skill or credential is only a `src/content` entry. Nothing hardcodes counts. Facts come only from `src/content`, and the `noHardcodedFacts` test guards it.
- **QA:**
  - While working: `npm run qa:cyberpunk -- --only <group>`. Smoke always runs.
  - Run the full suite once per task, before its final commit.
  - Run the Pixel state fingerprint, `qa:companion` and `qa:csp` at the Task 12 milestone, or when a file Pixel renders changes.
  - Never run two browser QA suites at once.
  - The dev server is `npm run dev` on port 5173.
- **Copy:** wording is provisional (spec V12). Clive reviews it after the build. US English.
- **Explain briefly:** Clive is a student, so give one or two plain sentences on why.

## 5. Open items and deferred minors

- The phone top bar's `#projects` deep link lands at 72 or 102 px between runs. Its tolerance was loosened; the cause is unknown.
- In Chrome, a second Esc in one dialog session can't be cancelled, so with the Projects drawer open a second Esc closes the whole viewer.
- Not built from the mockup: the wireframe ghosts and floor grid (V6e).
- Every other `minor (deferred)` line in the ledger belongs to the Task 12 final review.
- Safari and real phones are untested.

## 6. Ready-to-paste prompt for Antigravity

```text
You are Antigravity, acting as backup full-stack developer for Clive's Portfolio. Claude Code's tokens are low.

First:
1. Read C:\Users\Clive\Documents\Portfolio\docs\superpowers\handoffs\2026-12-03-shard-reader-v2-antigravity.md completely.
2. Read every file in its section 1, in order.
3. Capture the pre-task baseline (branch, HEAD, git status), per CODING-SESSION-CLOSEOUT.

Then start Task 8 (Loadout implant chip with project bus) of docs/superpowers/plans/2026-12-02-cyberpunk-shard-reader-v2.md, and only Task 8.

Follow section 4's rules exactly:
- one task at a time; ask me before anything outside the brief
- Pixel never changes
- stage by path only; never push or deploy

After the task:
- review it
- ask me which fixes to make
- do the vault closeout as agent: Antigravity
- give me a Codex prompt
- ask me if tokens are left before Task 9
```
