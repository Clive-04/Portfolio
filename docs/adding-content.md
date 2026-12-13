# Adding content

Portfolio facts live in typed records under `src/content/`. Adding a project, a skill or a credential means editing one of those files (plus, for images, dropping a file in `public/`). No component changes. Both designs (Pixel and Cyberpunk, stored as `classic`) read the same records.

Use real facts only. The tests in `src/content/` (`noHardcodedFacts.test.ts`, `derived.test.ts`) and `npm test` catch many mistakes; run them after any edit.

## Add a project

Edit `src/content/projects.ts`: add one object to the `projects` array. Its type is `Project` in `src/content/types.ts`.

| Field | Notes |
|---|---|
| `slug` | Lowercase, unique, used in ids and links (`project-<slug>`). Skills point at it. |
| `title`, `summary`, `teamLabel` | `teamLabel` is a few words on the collapsed card, e.g. "Solo project". |
| `problem`, `role`, `collaboration` | Plain sentences; they fill the case study and viewer panels. |
| `status` | `completed`, `in-progress` or `planned`. Cyberpunk shows a themed word beside it ("Contract closed · Completed"). |
| `featured` | Boolean. |
| `stack` | `{ name, evidence }`. `evidence` is `confirmed` or `qualified` (present but not a core part of your work). |
| `features`, `validation`, `limitations` | String lists. |
| `links` | Optional `repository`, `history`, `live`. Leave out what is not ready. |
| `screenshots` | `{ src, alt, width, height }`. The first one is the cover. May be empty: the card then draws a placeholder from the title (a Cyberpunk phone card shows only its text). |

Screenshot: WebP, 1600 x 768 (the existing four), saved in `public/projects/<slug>.webp`, referenced as `/projects/<slug>.webp`. Set `width` and `height` to the file's real size. Write a real `alt`.

Order in the array is order on the page (and the shard numbers, GIG 01, GIG 02, and so on).

### Where it appears

| | Pixel | Cyberpunk |
|---|---|---|
| Projects section | A card (`ProjectCard`) with a case-study dialog | A shard in the rack (`ShardRack`, "GIG nn") that opens the hologram viewer (one panel per field above) |
| Skills section | Dot in the skills matrix, for each skill that lists the slug | A pin on the project bus (`Loadout`), for each skill that lists the slug |

## Add a skill

Edit `src/content/skills.ts`: add `{ name, projects: ['<slug>', ...] }` to a group's `skills`. The slugs must match `projects.ts`. Use `assisted: ['<slug>']` for projects where the skill came from AI-assisted work (shown as a hollow ring in Pixel).

A new group needs `title`, `blurb` and `skills`. Cyberpunk maps known group titles to implant slots (`SR10_SLOTS` in `src/lib/loadoutLinks.ts`); an unknown title falls back to its plain title.

## Add a credential

Edit `src/content/certifications.ts`: add one object to `certifications` (type `Certification`).

| Field | Notes |
|---|---|
| `name`, `issuer`, `issuerMark` | `issuerMark` is the short mark in the issuer seal, e.g. "PMI". |
| `kind` | `certification` (exam) or `course-badge` (course completion; labelled that way on the site). |
| `issued`, `expires` | ISO dates (`2026-05-01`). Omit if the issuer shows none. |
| `credentialId` | Optional. |
| `verificationUrl` | The Credly public link: `credly('<badge id>')`. The id is the UUID in the badge's Credly URL (`credly.com/badges/<id>/public_url`). Anyone can open it to verify. |
| `skills` | Short strings. |
| `image` | The badge image path, e.g. `/badges/<name>.webp`. Without it the wallet draws a glyph. |
| `motif` | Optional line art behind the card: `network`, `code`, `database` or `timeline`. |
| `asset` | Optional redacted certificate image or PDF in `public/`. |
| `published` | `false` hides an entry everywhere. |

Badge image: take the official 340 x 340 image from the credential's public Credly page, convert it to WebP, and save it in `public/badges/<name>.webp`. Add a row for it in `public/badges/CREDITS.md` (file and source URL). Only add images for your own credentials.

### Where it appears

| | Pixel | Cyberpunk |
|---|---|---|
| Certifications section | `CertificationList`: exam certifications and course badges in separate groups | The badge wallet (`BadgeWallet`): a holo badge card per credential, with the Credly link as its Verify action |
| Hero / about numbers | The "Credentials" count comes from `published` automatically | Same |

## How the growth check works

`npm run qa:cyberpunk -- --only growth` proves that content alone is enough. It serves a copy of `projects.ts` with a fifth project (`growth-sample`) and a copy of `skills.ts` where React lists it, through a Chrome DevTools Protocol `Fetch` intercept on the dev server. Nothing is written to the repo. It then checks that:

1. the Cyberpunk rack shows five shards and nothing overflows,
2. the viewer opens the fifth project with its title,
3. the loadout bus shows it under React,
4. the Pixel page shows five project cards.

If a future change breaks one of those, a component has started to assume a fixed number of projects.

## Checklist after any content edit

1. `npm test` and `npm run lint`
2. `npx tsc -b`
3. Look at both designs (`/` Pixel, switch to Cyberpunk) at desktop and phone widths.
4. `npm run build` before any release.
