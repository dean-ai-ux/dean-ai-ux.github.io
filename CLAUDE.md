# verdevista (deandowling.com)

## STATUS (updated 2026-11-29)
- State: Live on Sunday November 29th, 2026. A UX review (desktop and phone) was run, and Dean chose fixes that are now shipped: the arrow keys no longer page away from a playing film; a panel is one dialog with Close inside it, Tab stays in it and focus returns to the card that opened it; every article ends with "Want to discuss?" and a LinkedIn link; Built actions name where they go, the two Vista films play in the site's own player, MAIA links straight to prophet.com and the Course Compass flyer is a fixed copy (-v2, hyphens restored); the Work track has previous and next buttons; phone Writing tiles hold their scrim behind the label. AI and Crypto is off the site for now (`"hidden": true`, entry kept, media unlinked).
- Next: The review's other findings wait on Dean: who he is on the home page and About in the desktop nav, the desktop Writing layout, email and a résumé, tile order. The space under each section is the ridge's reveal and stays unless Dean says otherwise. Swap Many Heads to sizzle v6 once Dean approves it. The AI and Crypto rework (https://claude.ai/artifact/2A8Gk5swnLuWrGzf1N4avJ) is paused with five open questions. MAIA v1 and Synthetic Survey v1 are in review.
- Blocked on: Dean's choices on the remaining review findings, and his review of the films.

<!-- Everything below is durable. Edit a fact in place; do not layer dated corrections. -->

## What this is

Dean Dowling's living résumé, live at <https://deandowling.com/> (the GitHub Pages address, dean-ai-ux.github.io, redirects there). Pushing to `main` builds, checks and deploys it through `.github/workflows/deploy.yml`. The repository is public, so this file is published with it: keep anything private out.

## Commands

```
npm run dev -- --port <port>   # check what is running first, and pass the port
npm run build                  # tsc -b && vite build
npm run check:copy             # the word rules, on the build (also in CI)
npm run check:mobile           # phone layout, in local Chrome (not in CI)
npm run lint                   # oxlint
```

## Rules that bite here

- Everything the site says lives in `src/content/*.json`. The README explains each kind of entry.
- `check:copy` must pass before a push. When it trips, fix the copy, never the check.
- Entries marked `"verbatim": true` quote their source word for word: the two Prophet case studies (copied from prophet.com and labeled "Published by Prophet") and the paper's excerpts. Never edit their essay text.
- Prophet work shows only what Prophet has published: no product interface, no unsourced numbers. Prophet is named as where the work happened.
- Every Writing piece opens as an article, and Dean's own pieces are labeled "Article", never "Essay" (subtitle, Kind fact, buttons and blurbs). The paper and the case studies keep their own labels. Its figures are two or three stills from the piece's own film.
- Films are made in `~/vista-video-toolkit`, and each film's `film.json` there says which cut is current and what is waiting on Dean. The site plays only a cut Dean has approved.
- A media file carries its version in its name (`-v4`). GitHub Pages lets browsers cache media for 10 minutes, so a new cut gets a new name.
- Another session also works in the toolkit repo. Expect changes there that are not this session's, and leave them alone.
