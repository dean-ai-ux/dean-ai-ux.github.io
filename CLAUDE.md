# verdevista (dean-ai-ux.github.io)

## STATUS (updated 2026-11-29)
- State: Aligned with Dean's Ways of Working on Sunday November 29th, 2026. Many Heads plays v4 of the full film and the sizzle, the copy follows the voice rules with no Oxford commas, and `check:copy` runs in CI.
- Next: Rework "AI and Crypto" as an essay about AI wrapper startups. The draft goes to Dean as a commentable doc first, and the site changes only after Dean approves it. Then swap in Many Heads sizzle v5 if Dean approves that cut.
- Blocked on: Dean's review of sizzle v5 and of the AI and Crypto draft.

<!-- Everything below is durable. Edit a fact in place; do not layer dated corrections. -->

## What this is

Dean Dowling's living résumé, live at <https://dean-ai-ux.github.io/>. Pushing to `main` builds, checks and deploys it through `.github/workflows/deploy.yml`. The repository is public, so this file is published with it: keep anything private out.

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
- Every Writing piece opens as an article. Its figures are two or three stills from the piece's own film.
- Films are made in `~/vista-video-toolkit`, and each film's `film.json` there says which cut is current and what is waiting on Dean. The site plays only a cut Dean has approved.
- A media file carries its version in its name (`-v4`). GitHub Pages lets browsers cache media for 10 minutes, so a new cut gets a new name.
- Another session also works in the toolkit repo. Expect changes there that are not this session's, and leave them alone.
