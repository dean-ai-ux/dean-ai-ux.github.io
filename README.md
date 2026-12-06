# verdevista

Dean Dowling's living resume. Vite, React, TypeScript and Tailwind, built on the
Verde design system.

Live at <https://deandowling.com/> (dean-ai-ux.github.io redirects there). Pushing to `main` builds and deploys it
through `.github/workflows/deploy.yml`.

```
npm run dev         # local dev server
npm run build       # tsc -b && vite build
npm run lint        # oxlint
npm run check:copy  # the word rules, on the build (runs in CI)
```

## Content

Everything the site says lives in `src/content/*.json`. The components read it;
none of it is written into the components themselves. Claims carry their own
evidence, and evidence marked `restricted` renders as a withheld note rather
than as a link.

## Generated assets

Four generators produce committed output, so a clean checkout builds without
running any of them. Re-run one only when its inputs change.

| Command | Produces | Needs |
|---|---|---|
| `node scripts/gen-ridge.mjs` | `src/generated/ridge.ts` | the Verde checkout, `VERDE=` to override |
| `node scripts/gen-app-icons.mjs` | `src/generated/app-icons.ts`, project marks | nothing |
| `node scripts/gen-work-crops.mjs` | `public/media/work-*.jpg` | the source photographs, `SOURCES=` to override |
| `npm run video:captures` | `public/media/film-*.jpg` | a built `dist/`, Chrome |
| `npm run video:render` | `public/media/intro.mp4` | Remotion, which downloads its own headless Chrome |

### Writing pieces

Every piece in `src/content/writing.json` opens as an article: a wide head, the
title, a facts line, a link to the published original where there is one
(`href`, labelled from its address, or `hrefLabel`), then the text in one 780px
column. The head is the piece's film if it has one, otherwise its photograph or
its tone. To give a piece a film, add:

```json
"film": { "src": "media/<file>.mp4", "poster": "media/<file>-poster.jpg", "title": "<name>", "duration": "0:39" }
```

The text is `essay`, a list of blocks, each with any of `heading`, `text`,
`points` (`[{ "lead", "text" }]`), `pull: true` for the line the piece turns on,
and `figure` (`{ "src", "alt", "caption" }`) for a still placed after that block.
Keep figures to two or three a piece.

When one piece cites another, link it once, as a newspaper does: give that
paragraph `"link": { "phrase": "<words in its text>", "to": "<entry id>" }`. The
first occurrence of the phrase is underlined and opens the other piece in the
same panel; Back returns to where the reader was. If the phrase is reworded
away, the paragraph shows as plain text. Many Heads and Institutional Memory
link to each other this way. A renamed entry keeps its old address working
through `RENAMED` in `src/App.tsx` (`company-brain` is now `institutional-memory`).

### Links to a piece

Every section, entry and the about panel has its own address, so a link opens
exactly what was on screen:

- `/writing/`: a section
- `/writing/many-heads/`: an entry, by its `id` in `src/content/`
- `/about/`: the about panel

The `id` is the link, so renaming one breaks links already shared; when one has
to change, add the old id to `RENAMED` in `App.tsx`. Opening, paging with the
arrow keys and closing all update the address, and the browser tab shows the
entry's title. Links from before real addresses (`/#writing/many-heads`) still
open their piece and are rewritten to the new address.

### Readable without JavaScript: search engines and AI agents

The app draws everything with JavaScript, and most AI crawlers do not run it.
So `npm run build` ends with `scripts/prerender.mjs`, which writes a plain HTML
page for every address from the same content files:

- `dist/<address>/index.html`: the page's text as headings, paragraphs and
  lists inside `#root`, which the app replaces as it loads (index.html keeps it
  hidden meanwhile, and shows it after four seconds if the app never arrives).
  Each also has a title, a description, the canonical address, link-preview
  tags and structured data (Dean as a Person, each piece as an Article).
- `sitemap.xml`, `llms.txt` (an index for AI agents) and `llms-full.txt` (all
  the text as Markdown).
- `404.html`, so an unknown address loads the app, which shows the landing.

`robots.txt` lives in `public/`. It lets in search engines and the crawlers
behind AI search answers, and blocks the ones that collect training data.

The two Prophet case studies are Prophet's text, so their canonical address is
Prophet's page and they are left out of the sitemap. The home page opens with
`bio` from `profile.json`, the plain sentence an answer engine is most likely
to quote. Keep it current.

Share previews are 1200 by 630. `node scripts/gen-share-images.mjs` draws Dean's
card (home and About) and a card per section into `public/media/share/`, and
the output is committed. A piece uses its film poster or its picture in
`src/content/entry-art.json`, else its section's card.

Old addresses live in `src/content/redirects.json` (old id to new id). The app
opens the new entry, and the build writes a redirect page at each old address.
An employer's entry can hold its roles (`roles` in `work.json`, as Prophet
does); a folded role's old address opens the employer at that role.

`npm run check:crawl` reads the build without JavaScript and fails on a page
with no title, description, heading or text, a broken internal link, broken
structured data, or a hidden draft, withheld link or email address anywhere a
crawler can fetch. It runs in CI before every deploy.

### Checking it on a phone

```
npm run build && npm run check:mobile
```

`scripts/check-mobile.mjs` serves `dist/` and replays what a phone visitor does,
in the Chrome already on this machine (`CHROME=` to point elsewhere). It fails
on: anything wider than the screen, text under 13px or a tap target under 44px
at 360, 390 and 430 wide and held sideways; a section that opens with its header
off screen, from a tile or the menu; Back to the landing not returning to where
you were; a Work swipe that does not settle on a card; a detail panel that lets
the page behind scroll, or that Back does not close. It is not run in CI.

### Checking the copy

```
npm run build && npm run check:copy
```

`scripts/check-copy.mjs` holds the site to Dean's word rules. It reads the
built files for em dashes, and `src/content` for "the room", the land family,
British spellings, sentences over 35 words and serial (Oxford) commas. A Work,
Built or Education entry may carry at most two "this, not that" contrasts.
Deploys stop when it finds anything. Fix the copy, never the check.

A Writing entry marked `"verbatim": true` quotes its source (the Prophet case
studies, the paper's excerpts), so its essay text is skipped. Its title,
summary, facts line and captions are still checked, because the site wrote
those. The few commas the serial-comma pattern catches that do not end a list
are named in `NOT_A_LIST` inside the script.

### The landing films

The landing page opens on the Vista intro: the VISTA wordmark that opens
**Vista: Many Heads**, the brand film of Dean's article "Software isn't losing its
head. It's growing thousands.", made with his Vista video toolkit (a separate,
private repo). It plays silently over the page on a first visit, about two
seconds, then the landing page shows; a scroll, click or key press ends it
early. The clip is the film's first 2.45 seconds with the fade-up played at
double speed and nothing after the fade-out.

The **sizzle**, the film's 39 second cut, heads its article in Writing,
with three stills from it among the paragraphs. Its poster is the top left tile
of the landing grid, which opens the article (`/writing/many-heads/`); closing
the article returns to the landing. The film is only downloaded when someone
presses play in the article. The full 93
second film stays hosted as the Video Production Tool's evidence in Built.

The files are cut from the toolkit's renders. Each film's `film.json` in the
toolkit names its latest cut:

| On the site | Toolkit render | Stills and poster, at |
|---|---|---|
| `vista-intro-v5.mp4` | `many-heads/renders/Vista-Many-Heads-v5.mp4` (relit, direction A; v6's opening is the same frame for frame) | intro poster 0.3s |
| `many-heads-v6.mp4` | `many-heads/renders/Vista-Many-Heads-v6.mp4` (the Option 1 colors) | film poster 7.5s |
| `many-heads-sizzle-v6.mp4` | `many-heads-sizzle/renders/Vista-Many-Heads-Sizzle-v6.mp4` (v4's 39s cut, relit) | poster 7s, figures 21.6s, 27s, 34s |
| `institutional-memory-sizzle-v5.mp4` | `company-brain/renders/Vista-Context-Isn-t-a-Prompt-sizzle-v5.mp4` (relit) | poster 6.93s, figures 20s, 26.5s |
| `rules-in-a-crisis-v3.mp4` | `rules-in-a-crisis/renders/Vista-Rules-in-a-Crisis-v3.mp4` (relit) | poster 16.03s, figures 39.77s, 55.43s, 96s |
| `reorganize-the-knowledge-sizzle-v1.mp4` | `reorganize-the-knowledge/renders/Vista-Reorganize-the-Knowledge-sizzle-v1.mp4` | poster 6.6s, figures 28.6s, 41.6s (the third figure is Dean's own diagram) |

Relit cuts keep their film's timing, so a still is taken again at the same
time. Posters are 960 wide except Institutional Memory's and Reorganize the
Knowledge's (1600); figures are 1600 wide. The Many Heads sizzle on the site
is v6, v4's cut relit while its voiceover cut (v7) waits on Dean's recording.

Each file carries its version in its name. GitHub Pages lets browsers cache
media for 10 minutes, so a new cut gets a new name, never the old one.

```
# the intro, from the full film
ffmpeg -i Vista-Many-Heads-v5.mp4 -filter_complex \
  "[0:v]trim=0:0.9,setpts=0.5*(PTS-STARTPTS)[a];[0:v]trim=0.9:2.45,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1,fps=30[v]" \
  -map "[v]" -an -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart public/media/vista-intro-v5.mp4
ffmpeg -ss 0.3 -i Vista-Many-Heads-v5.mp4 -frames:v 1 -q:v 3 public/media/vista-intro-v5-poster.jpg
ffmpeg -i Vista-Many-Heads-v5.mp4 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart public/media/many-heads-v5.mp4

# the sizzle, its poster and the article's three stills (21.6s, 27s, 34s)
ffmpeg -i Vista-Many-Heads-Sizzle-v6.mp4 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart public/media/many-heads-sizzle-v6.mp4
ffmpeg -ss 7 -i Vista-Many-Heads-Sizzle-v6.mp4 -frames:v 1 -vf scale=960:-1 -q:v 3 public/media/many-heads-sizzle-v6-poster.jpg
ffmpeg -ss 21.6 -i Vista-Many-Heads-Sizzle-v6.mp4 -frames:v 1 -vf scale=1600:-1 -q:v 3 public/media/sizzle-v6-fig-1.jpg
```

The films pass the toolkit's music level check (no drop of more than 8 LU in
0.6 seconds, no jump of more than 6 LU in 0.3 seconds) as published here; the
relit cuts kept their scores. Sizzle v5 used a cloned voice; v7 will use Dean's
own recording and replaces v6 once he approves it.

### The Remotion film (not in use)

The film below played over the landing page until October 2026. The site no
longer loads it; the source stays so it can be rendered again.

A 28 second film, Apple keynote
style with liquid glass, in three chapters taken from the bio, each followed by
the work behind it, with diagrams where there is information to show. It ends on
the landing tile.

Two cuts from one set of shots: `Intro` (1920x1080) for laptops and
`IntroPortrait` (1080x1920) for phones. `src/components/ui/intro.tsx` picks one
before the video element mounts, so each device downloads only its own file.
Shots live in `remotion/shots/`, listed in `remotion/shots/index.ts`; each is also
its own composition in both orientations for previewing.

Type has a floor in `remotion/layout.ts`: nothing under 44px in the laptop cut or
48px in the phone cut, so text never renders below about 17px on a phone. Glass
that frames words is sized from their measured width. The forward guidance chart
is drawn from `remotion/data/unrate-2012-2014.json` (BLS via FRED) and the FOMC
statements of December 2012 and March 2014.

```
npm run video:studio    # preview and iterate
npm run video:captures  # re-photograph the site and the game
npm run video:all       # both cuts and both posters
npm run video:render    # public/media/intro.mp4 (laptop)
npm run video:render:portrait  # public/media/intro-portrait.mp4 (phone)
```

The film shows the real site and the real game, photographed from `dist/` by
`scripts/gen-film-captures.mjs`. Run `npm run build` before the captures, and
re-run them whenever the site's appearance changes, or the film will keep
showing an older design.

Every transition is DOM-based on purpose. The shader presentations in
`@remotion/transitions` render at roughly five seconds a frame here against
0.2 for everything else, which turns a one-minute render into six.

The composition reads the same `src/content/*.json` the site does, so the film
cannot contradict the page. It does go stale: re-render after changing content
that appears in it. CI does not render the film.

Remotion is free for individuals and for companies of up to three people, and
needs a paid Company License above that.
