#!/usr/bin/env node
/**
 * Writes a readable HTML page for every address on the site, after `vite build`.
 *
 *   npm run build            (runs this last)
 *   npm run check:crawl      (reads what this wrote, the way a crawler does)
 *
 * The site is a React app, and the HTML the server sends was an empty
 * <div id="root">. A visitor's browser runs the script and sees the site; a
 * crawler that does not run JavaScript (most AI crawlers) saw nothing, and every
 * #address was the same page. So for each real address, /writing/many-heads/ and
 * the rest, this writes dist/<address>/index.html holding:
 *
 *   - the page's text as plain headings, paragraphs and lists, inside #root,
 *     where the app replaces it as it loads (index.html keeps it out of sight
 *     meanwhile, so nobody sees it flash)
 *   - a title, a description, the canonical address and link-preview tags
 *   - structured data: Dean as a Person, each piece as an Article
 *
 * It also writes sitemap.xml, llms.txt (an index for AI agents), llms-full.txt
 * (all the text as Markdown) and 404.html. robots.txt is a plain file in public/.
 *
 * Everything comes from src/content, the same files the app reads, so the two
 * cannot drift apart. What the app leaves out, this leaves out: hidden drafts,
 * placeholder projects and withheld evidence. Contact is LinkedIn only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://deandowling.com';
const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(here, '..', 'dist');
const content = (f) => JSON.parse(fs.readFileSync(path.join(here, '..', 'src', 'content', `${f}.json`), 'utf8'));

const profile = content('profile');
const about = content('about');
/* About is left out while about.json says hidden: no page, no links to it, nothing in llms.txt. */
const ABOUT = !about.hidden;
const screens = content('screens');
const LINKEDIN = profile.contact.links[0].url;
const entryArt = content('entry-art');
/* Share previews (scripts/gen-share-images.mjs draws the cards, 1200 by 630):
   Dean's card for the home page and About, a card per section, and for a piece
   its film poster or its own picture, else its section's card. */
const DEAN_CARD = 'media/share/dean.jpg';
const sectionCard = (sec) => `media/share/${sec}.jpg`;
const CARD_SIZE = { width: 1200, height: 630 };

/* ── the items, built the way App.tsx builds them ─────────────── */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (v) => { if (!v) return 'Present'; const [y, m] = v.split('-'); return m ? `${MONTHS[+m - 1]} ${y}` : y; };
const started = (s) => { const [y, m] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, 1) <= new Date(); };
const range = (s, e) => (started(s) ? `${fmt(s)} to ${fmt(e)}` : `From ${fmt(s)}`);
/* Same rewrite as App.tsx's asset(): v1 kept files under assets/. */
const asset = (u) => (u?.startsWith('assets/') ? u.replace('assets/', 'media/') : u);
const abs = (u) => (!u ? u : /^https?:/.test(u) ? u : `${SITE}/${asset(u).replace(/^\//, '')}`);

const fromEntry = (e, section, lead) => {
  const byId = new Map((e.evidence ?? []).map((ev) => [ev.id, ev]));
  const pub = (ev) => (ev && !ev.restricted && ev.url ? { title: ev.title, url: asset(ev.url), note: ev.note } : null);
  const cited = new Set((e.outcomes ?? []).flatMap((o) => o.evidence ?? []));
  return {
    section, id: e.id,
    title: lead === 'role' ? e.role : e.org,
    subtitle: lead === 'role' ? e.org : e.role,
    location: e.location,
    dates: e.start ? range(e.start, e.end) : undefined,
    summary: e.summary, context: e.context, actions: e.actions ?? [], skills: e.skills ?? [],
    outcomes: (e.outcomes ?? []).map((o) => ({ claim: o.claim, proof: (o.evidence ?? []).map((id) => pub(byId.get(id))).filter(Boolean) })),
    extraProof: (e.evidence ?? []).filter((ev) => !cited.has(ev.id)).map(pub).filter(Boolean),
    /* An employer's entry with its roles inside (Prophet). */
    roles: e.roles?.map((r) => fromEntry({ ...r, org: e.org }, section, 'role')),
  };
};
/* A folded entry is named for the employer; any other entry for itself. */
const nameOf = (x) => (x.roles?.length ? x.subtitle : x.title);

const SECTIONS = {
  work: content('work').map((e) => fromEntry(e, 'work', 'role')),
  education: content('education').map((e) => fromEntry(e, 'education', 'role')),
  built: content('projects').filter((p) => !p.placeholder).map((e) => fromEntry(e, 'built', 'org')),
  writing: content('writing').filter((w) => !w.hidden).map((w) => ({ ...w, section: 'writing' })),
};
const SECTION_ORDER = ['work', 'education', 'built', 'writing'];
const screen = (s) => screens.find((x) => x.id === s);
const pathOf = (section, id) => `/${section}/${id ? `${id}/` : ''}`;
const allIds = new Map(SECTION_ORDER.flatMap((s) => SECTIONS[s].map((x) => [x.id, s])));

/* A Prophet case study is Prophet's text: its canonical address is Prophet's page. */
const isProphet = (w) => w.section === 'writing' && /^https:\/\/(www\.)?prophet\.com\//.test(w.href ?? '');
const metaOf = (w, label) => w.meta?.find((m) => m.label === label)?.value;
const isoMonth = (v) => {
  const m = v?.match(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/);
  return m ? `${m[2]}-${String(MONTHS.findIndex((x) => m[1].startsWith(x)) + 1).padStart(2, '0')}` : undefined;
};

/* ── HTML ─────────────────────────────────────────────────────── */

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const p = (t) => (t ? `<p>${esc(t)}</p>` : '');
const a = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const ext = (href, text) => (/^https?:/.test(href) ? `<a href="${esc(href)}" rel="noopener">${esc(text)}</a>` : a(`/${href}`, text));

/** A paragraph whose one link to another piece is written as a real link. */
const linked = (text, link) => {
  if (!link || !allIds.has(link.to)) return esc(text);
  const i = text.indexOf(link.phrase);
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + a(pathOf(allIds.get(link.to), link.to), link.phrase) + esc(text.slice(i + link.phrase.length));
};

const nav = () => `<header><nav aria-label="Site"><ul>
<li>${a('/', 'Dean Dowling')}</li>
${SECTION_ORDER.map((s) => `<li>${a(pathOf(s), screen(s).nav)}</li>`).join('\n')}
${ABOUT ? `<li>${a('/about/', 'About')}</li>` : ''}
<li><a href="${esc(LINKEDIN)}" rel="me noopener">LinkedIn</a></li>
</ul></nav></header>`;

const footer = () => `<footer><p>Dean Dowling. Contact on <a href="${esc(LINKEDIN)}" rel="me noopener">LinkedIn</a>.</p></footer>`;

const listItem = (x) => {
  const facts = [x.subtitle, x.dates].filter(Boolean).join(', ');
  return `<li><h3>${a(pathOf(x.section, x.id), x.title)}</h3>${facts ? `<p>${esc(facts)}</p>` : ''}${p(x.summary)}</li>`;
};

const essayHtml = (blocks) => blocks.map((b) => [
  b.heading ? `<h2>${esc(b.heading)}</h2>` : '',
  b.text ? (b.pull ? `<blockquote><p>${esc(b.text)}</p></blockquote>` : `<p>${linked(b.text, b.link)}</p>`) : '',
  b.points?.length ? `<ul>${b.points.map((pt) => `<li>${pt.lead ? `<strong>${esc(pt.lead)}</strong> ` : ''}${esc(pt.text)}</li>`).join('')}</ul>` : '',
  b.figure ? `<figure><img src="/${esc(b.figure.src)}" alt="${esc(b.figure.alt)}" loading="lazy">${b.figure.caption ? `<figcaption>${esc(b.figure.caption)}</figcaption>` : ''}</figure>` : '',
].join('')).join('\n');

const proofList = (proofs) => proofs.map((pr) => ext(pr.url, pr.title)).join(', ');

function entryBody(x) {
  const s = screen(x.section);
  if (x.section === 'writing') {
    const facts = (x.meta ?? []).filter((m) => m.label !== 'Kind').map((m) => m.value).join(' · ');
    const top = x.href ? `<p>${ext(x.href, x.hrefLabel ?? (isProphet(x) ? 'Read it on Prophet’s site' : 'Open the original'))}</p>` : '';
    const film = x.film ? `<figure><a href="/${esc(x.film.src)}"><img src="/${esc(x.film.poster)}" alt="${esc(`Poster for the film ${x.film.title}`)}"></a><figcaption>Film: ${esc(x.film.title)}, ${esc(x.film.duration)}</figcaption></figure>` : '';
    const credit = isProphet(x) ? `<p>Published by Prophet. The original is at ${ext(x.href, x.href)}.</p>` : '';
    return `<article>
<p>${a(pathOf('writing'), s.title)}</p>
<h1>${esc(x.title)}</h1>
${p(x.subtitle)}${facts ? `<p>${esc(facts)}</p>` : ''}${top}
${p(x.summary)}
${x.contribution ? `<p>My part: ${esc(x.contribution)}</p>` : ''}
${film}
${essayHtml(x.essay ?? [])}
${credit}
</article>`;
  }
  if (x.roles?.length) {
    return `<article>
<p>${a(pathOf(x.section), s.title)}</p>
<h1>${esc(x.subtitle)}</h1>
<p>${esc([x.location, x.dates].filter(Boolean).join(' · '))}</p>
${p(x.summary)}
${x.roles.map((r) => `<section id="${esc(r.id)}">
<h2>${esc(r.title)}</h2>
<p>${esc(r.dates)}</p>
${details(r, 'h3')}
</section>`).join('\n')}
</article>`;
  }
  const facts = [x.subtitle, x.location, x.dates].filter(Boolean).join(' · ');
  return `<article>
<p>${a(pathOf(x.section), s.title)}</p>
<h1>${esc(x.title)}</h1>
<p>${esc(facts)}</p>
${details(x, 'h2')}
</article>`;
}

/** Summary, context, actions, outcomes, evidence and skills, under headings of level h. */
function details(x, h) {
  return `${p(x.summary)}${p(x.context)}
${x.actions.length ? `<${h}>What I did</${h}><ul>${x.actions.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
${x.outcomes.length ? `<${h}>Outcomes</${h}><ul>${x.outcomes.map((o) => `<li>${esc(o.claim)}${o.proof.length ? ` (${proofList(o.proof)})` : ''}</li>`).join('')}</ul>` : ''}
${x.extraProof.length ? `<${h}>Also on file</${h}><ul>${x.extraProof.map((pr) => `<li>${ext(pr.url, pr.title)}</li>`).join('')}</ul>` : ''}
${x.skills.length ? `<${h}>Skills</${h}><p>${esc(x.skills.join(', '))}</p>` : ''}`;
}

const sectionBody = (sec) => `<section>
<h1>${esc(screen(sec).title)}</h1>
${p(screen(sec).blurb)}
<ul>${SECTIONS[sec].map(listItem).join('\n')}</ul>
</section>`;

const homeBody = () => `<section>
<h1>Dean Dowling</h1>
${profile.bio.map(p).join('')}
${p(profile.statement)}
<p>${ABOUT ? `${a('/about/', 'More about Dean')} · ` : ''}<a href="${esc(LINKEDIN)}" rel="me noopener">LinkedIn</a></p>
</section>
${SECTION_ORDER.map((sec) => `<section>
<h2>${a(pathOf(sec), screen(sec).title)}</h2>
${p(screen(sec).blurb)}
<ul>${SECTIONS[sec].map(listItem).join('\n')}</ul>
</section>`).join('\n')}`;

const aboutBody = () => `<article>
<h1>About Dean Dowling</h1>
${essayHtml(about.essay)}
<p>Contact: <a href="${esc(LINKEDIN)}" rel="me noopener">LinkedIn</a></p>
</article>`;

/* ── structured data ──────────────────────────────────────────── */

const current = content('work')[0];
const college = content('education').find((e) => e.id === 'davidson-college');
const PERSON_ID = `${SITE}/#person`;
const person = {
  '@type': 'Person', '@id': PERSON_ID, name: profile.name, url: `${SITE}/`,
  description: profile.bio.join(' '),
  jobTitle: current.role,
  worksFor: { '@type': 'Organization', name: current.org, url: 'https://prophet.com/' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: college.org, url: 'https://www.davidson.edu/' },
  homeLocation: { '@type': 'Place', name: 'New York, NY' },
  sameAs: [LINKEDIN],
};
const crumbs = (list) => ({
  '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});

/* ── pages ────────────────────────────────────────────────────── */

/* At most 160 characters, cut at a word. */
const describe = (t) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= 160) return s;
  return `${s.slice(0, 157).replace(/\s+\S*$/, '')}...`;
};

const pages = [];
pages.push({
  path: '/', title: 'Dean Dowling', description: describe(profile.statement), type: 'profile', image: DEAN_CARD,
  body: homeBody(),
  ld: [{ '@type': 'ProfilePage', url: `${SITE}/`, mainEntity: person }],
});
if (ABOUT) pages.push({
  path: '/about/', title: 'About · Dean Dowling', description: describe(about.essay[0].text), type: 'profile', image: DEAN_CARD,
  body: aboutBody(),
  ld: [{ '@type': 'ProfilePage', url: `${SITE}/about/`, mainEntity: person }],
});
for (const sec of SECTION_ORDER) {
  const s = screen(sec);
  pages.push({
    path: pathOf(sec), title: `${s.title} · Dean Dowling`, description: describe(s.blurb), type: 'website', image: sectionCard(sec),
    body: sectionBody(sec),
    ld: [crumbs([['Dean Dowling', `${SITE}/`], [s.title, `${SITE}${pathOf(sec)}`]])],
  });
  for (const x of SECTIONS[sec]) {
    const url = `${SITE}${pathOf(sec, x.id)}`;
    const firstText = x.summary ?? x.essay?.find((b) => b.text)?.text;
    const page = {
      path: pathOf(sec, x.id), title: `${nameOf(x)} · Dean Dowling`,
      description: describe(firstText ?? [x.subtitle, x.dates].filter(Boolean).join(', ')),
      type: sec === 'writing' ? 'article' : 'website',
      image: x.film?.poster ?? entryArt[x.id] ?? sectionCard(sec),
      body: entryBody(x),
      ld: [crumbs([['Dean Dowling', `${SITE}/`], [s.title, `${SITE}${pathOf(sec)}`], [nameOf(x), url]])],
    };
    if (sec === 'writing') {
      const prophet = isProphet(x);
      page.canonical = prophet ? x.href : undefined;
      page.ld.push({
        '@type': metaOf(x, 'Kind') === 'Paper' ? 'ScholarlyArticle' : 'Article',
        headline: x.title, description: page.description, url,
        ...(isoMonth(metaOf(x, 'Date')) ? { datePublished: isoMonth(metaOf(x, 'Date')) } : {}),
        ...(page.image ? { image: abs(page.image) } : {}),
        ...(prophet
          ? { publisher: { '@type': 'Organization', name: 'Prophet', url: 'https://prophet.com/' }, isBasedOn: x.href }
          : { author: { '@type': 'Person', '@id': PERSON_ID, name: profile.name, url: `${SITE}/` } }),
        ...(x.film ? { video: { '@type': 'VideoObject', name: x.film.title, thumbnailUrl: abs(x.film.poster), contentUrl: abs(x.film.src), uploadDate: isoMonth(metaOf(x, 'Date')) } } : {}),
      });
    }
    pages.push(page);
  }
}

/* ── write ────────────────────────────────────────────────────── */

const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>') || !template.includes('<title>Dean Dowling</title>')) {
  console.error('prerender: dist/index.html is not the template it expects (an empty #root and the plain title).');
  process.exit(1);
}

const head = (pg) => {
  const canonical = pg.canonical ?? `${SITE}${pg.path}`;
  const image = abs(pg.image ?? DEAN_CARD);
  const card = /^media\/share\//.test(pg.image ?? DEAN_CARD);
  const ld = { '@context': 'https://schema.org', '@graph': pg.ld };
  return [
    `<meta name="description" content="${esc(pg.description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:type" content="${pg.type}" />`,
    `<meta property="og:site_name" content="Dean Dowling" />`,
    `<meta property="og:title" content="${esc(pg.title)}" />`,
    `<meta property="og:description" content="${esc(pg.description)}" />`,
    `<meta property="og:url" content="${esc(`${SITE}${pg.path}`)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    ...(card ? [`<meta property="og:image:width" content="${CARD_SIZE.width}" />`, `<meta property="og:image:height" content="${CARD_SIZE.height}" />`] : []),
    `<meta property="og:image:alt" content="${esc(pg.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    /* JSON inside a script: only "</" can end it early, so that is escaped. */
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/<\//g, '<\\/')}</script>`,
  ].map((l) => `    ${l}`).join('\n');
};

const render = (pg) => template
  .replace('<title>Dean Dowling</title>', `<title>${esc(pg.title)}</title>\n${head(pg)}`)
  .replace('<div id="root"></div>', `<div id="root"><div data-static>\n${nav()}\n<main>\n${pg.body}\n</main>\n${footer()}\n</div></div>`);

for (const pg of pages) {
  const dir = path.join(DIST, pg.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), render(pg));
}

/* Old addresses (src/content/redirects.json): a page that sends the reader on,
   at once, to the entry it became, and tells a crawler where it went. A role
   folded into an employer's entry goes to that role's section. */
for (const [from, to] of Object.entries(content('redirects'))) {
  const sec = allIds.get(to);
  if (!sec) throw new Error(`redirects.json: ${from} points at ${to}, which is not an entry`);
  const target = SECTIONS[sec].find((x) => x.id === to);
  const dest = pathOf(sec, to) + (target.roles?.some((r) => r.id === from) ? `#${from}` : '');
  const dir = path.join(DIST, pathOf(sec, from));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="UTF-8" />
<title>${esc(nameOf(target))} · Dean Dowling</title>
<link rel="canonical" href="${SITE}${pathOf(sec, to)}" />
<meta name="robots" content="noindex" />
<meta http-equiv="refresh" content="0; url=${esc(dest)}" />
</head><body><p>This page moved to <a href="${esc(dest)}">${esc(nameOf(target))}</a>.</p></body></html>
`);
}

/* Unknown addresses: the app loads and shows the landing. Not indexed. */
fs.writeFileSync(path.join(DIST, '404.html'), template
  .replace('<title>Dean Dowling</title>', '<title>Not found · Dean Dowling</title>\n    <meta name="robots" content="noindex" />'));

/* The sitemap lists the addresses that are canonical here, so not the Prophet case studies. */
const listed = pages.filter((pg) => !pg.canonical);
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${listed.map((pg) => `  <url><loc>${SITE}${pg.path}</loc></url>`).join('\n')}
</urlset>
`);

/* ── llms.txt and llms-full.txt ───────────────────────────────── */

const md = (blocks) => blocks.map((b) => [
  b.heading ? `## ${b.heading}` : '',
  b.text ? (b.pull ? `> ${b.text}` : b.text) : '',
  b.points?.length ? b.points.map((pt) => `- ${pt.lead ? `**${pt.lead}** ` : ''}${pt.text}`).join('\n') : '',
  b.figure ? `![${b.figure.alt}](${abs(b.figure.src)})${b.figure.caption ? `\n*${b.figure.caption}*` : ''}` : '',
].filter(Boolean).join('\n\n')).filter(Boolean).join('\n\n');

const entryMd = (x) => {
  const url = `${SITE}${pathOf(x.section, x.id)}`;
  if (x.section === 'writing') {
    const facts = (x.meta ?? []).map((m) => `${m.label}: ${m.value}`).join(' · ');
    return [`# ${x.title}`, `${url}`, facts, x.href ? `Original: ${abs(x.href)}` : '', x.summary ?? '', x.contribution ? `My part: ${x.contribution}` : '',
      x.film ? `Film: ${x.film.title}, ${x.film.duration} (${abs(x.film.src)})` : '', md(x.essay ?? []),
      isProphet(x) ? `Published by Prophet. The original is at ${x.href}.` : ''].filter(Boolean).join('\n\n');
  }
  const body = (r) => [r.summary, r.context,
    r.actions.length ? r.actions.map((t) => `- ${t}`).join('\n') : '',
    r.outcomes.length ? `Outcomes:\n${r.outcomes.map((o) => `- ${o.claim}${o.proof.length ? ` (${o.proof.map((pr) => abs(pr.url)).join(', ')})` : ''}`).join('\n')}` : '',
    r.skills.length ? `Skills: ${r.skills.join(', ')}` : ''];
  if (x.roles?.length) {
    return [`# ${x.subtitle}`, url, [x.location, x.dates].filter(Boolean).join(' · '), x.summary,
      ...x.roles.map((r) => [`## ${r.title}`, r.dates, ...body(r)].filter(Boolean).join('\n\n'))].filter(Boolean).join('\n\n');
  }
  return [`# ${x.title}, ${x.subtitle}`, url, [x.location, x.dates].filter(Boolean).join(' · '), ...body(x)].filter(Boolean).join('\n\n');
};

fs.writeFileSync(path.join(DIST, 'llms.txt'), `# Dean Dowling

> ${profile.bio.join(' ')}

${profile.statement}

${ABOUT ? `- [About Dean](${SITE}/about/): ${describe(about.essay[0].text)}\n` : ''}- [LinkedIn](${LINKEDIN}): the way to get in touch
- [All of the text below, in one file](${SITE}/llms-full.txt)

${SECTION_ORDER.map((sec) => `## ${screen(sec).title}

${SECTIONS[sec].map((x) => `- [${x.title}${x.subtitle && sec !== 'writing' ? `, ${x.subtitle}` : ''}](${SITE}${pathOf(sec, x.id)})${x.summary ? `: ${x.summary}` : ''}`).join('\n')}`).join('\n\n')}
`);

fs.writeFileSync(path.join(DIST, 'llms-full.txt'), [
  `# Dean Dowling\n\n${SITE}/\n\n${profile.bio.join(' ')}\n\n${profile.statement}\n\nContact: ${LINKEDIN}`,
  ...(ABOUT ? [`# About\n\n${SITE}/about/\n\n${md(about.essay)}`] : []),
  ...SECTION_ORDER.flatMap((sec) => SECTIONS[sec].map(entryMd)),
].join('\n\n---\n\n') + '\n');

console.log(`prerender: ${pages.length} pages, sitemap (${listed.length} addresses), llms.txt, llms-full.txt, 404.html`);
