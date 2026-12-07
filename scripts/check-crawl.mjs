#!/usr/bin/env node
/**
 * Reads the built site the way a crawler or an AI agent does, with no
 * JavaScript, and fails if any address would come back empty or unlabelled.
 *
 *   npm run build && npm run check:crawl
 *
 * Runs in CI before every deploy. For every address prerender.mjs wrote:
 *
 *   - one title, a description, a canonical address, one h1, link previews
 *   - structured data that parses; the home page names Dean, with LinkedIn
 *   - enough text to be worth reading (a page that is only a header fails)
 *   - every link to another page on the site goes somewhere that exists
 *
 * And across everything a crawler can fetch (the pages, llms.txt and
 * llms-full.txt): no hidden draft, no withheld evidence link, no email
 * address. Plus robots.txt and the sitemap agree with what was built.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://deandowling.com';
const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(here, '..', 'dist');
const content = (f) => JSON.parse(fs.readFileSync(path.join(here, '..', 'src', 'content', `${f}.json`), 'utf8'));
const failures = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);
const read = (rel) => fs.readFileSync(path.join(DIST, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(DIST, rel));

if (!exists('sitemap.xml')) {
  console.error('No dist/sitemap.xml. Run `npm run build` first.');
  process.exit(1);
}

/* Every address that should exist, from the content. */
const writing = content('writing');
const routes = [
  ['/', 150], ...(content('about').hidden ? [] : [['/about/', 150]]),
  ...['work', 'education', 'built', 'writing'].map((s) => [`/${s}/`, 40]),
  ...content('work').map((e) => [`/work/${e.id}/`, 25]),
  ...content('education').map((e) => [`/education/${e.id}/`, 25]),
  ...content('projects').filter((e) => !e.placeholder).map((e) => [`/built/${e.id}/`, 25]),
  ...writing.filter((w) => !w.hidden).map((w) => [`/writing/${w.id}/`, 150]),
];
const prophet = new Map(writing.filter((w) => !w.hidden && /^https:\/\/(www\.)?prophet\.com\//.test(w.href ?? '')).map((w) => [`/writing/${w.id}/`, w.href]));

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const count = (html, re) => (html.match(re) ?? []).length;
const metaContent = (html, attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];

for (const [route, minWords] of routes) {
  const file = path.join(route, 'index.html');
  if (!exists(file)) { fail(route, 'no page was built'); continue; }
  const html = read(file);
  if (count(html, /<title>/g) !== 1) fail(route, 'needs exactly one <title>');
  if (/<title>Dean Dowling<\/title>/.test(html) && route !== '/') fail(route, 'title is the bare site name');
  const desc = metaContent(html, 'name', 'description');
  if (!desc || desc.length < 30) fail(route, `description missing or under 30 characters: "${desc ?? ''}"`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const want = prophet.get(route) ?? `${SITE}${route}`;
  if (decode(canonical ?? '') !== want) fail(route, `canonical is ${canonical}, expected ${want}`);
  for (const og of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (!metaContent(html, 'property', og)) fail(route, `no ${og}`);
  }
  const image = decode(metaContent(html, 'property', 'og:image') ?? '');
  if (image.startsWith(`${SITE}/`) && !exists(image.slice(SITE.length + 1))) fail(route, `og:image ${image} is not in the build`);

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  let graph = [];
  try { graph = JSON.parse(ld)['@graph']; } catch { fail(route, 'structured data missing or does not parse'); }
  if (route === '/') {
    const person = graph.find((n) => n['@type'] === 'ProfilePage')?.mainEntity;
    if (person?.name !== 'Dean Dowling' || !person.sameAs?.some((u) => u.includes('linkedin.com'))) fail(route, 'no Person for Dean with LinkedIn');
  }
  if (route.startsWith('/writing/') && route !== '/writing/' && !graph.some((n) => /Article$/.test(n['@type']))) fail(route, 'no Article in the structured data');

  const body = html.slice(html.indexOf('<div id="root">'));
  if (!body.includes('<div data-static>')) { fail(route, 'no prerendered text in #root'); continue; }
  if (count(body, /<h1>/g) !== 1) fail(route, `needs exactly one <h1>, has ${count(body, /<h1>/g)}`);
  const main = body.slice(body.indexOf('<main>'), body.indexOf('</main>'));
  const words = decode(main.replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean).length;
  if (words < minWords) fail(route, `${words} words of text, expected at least ${minWords}`);
  for (const [, href] of body.matchAll(/href="(\/[^"#]*)"/g)) {
    const target = decode(href).replace(/^\//, '');
    if (!exists(target.endsWith('/') || target === '' ? path.join(target, 'index.html') : target)) fail(route, `links to ${href}, which is not in the build`);
  }
}

/* What a crawler can fetch must not carry what the site keeps back. */
const fetchable = [...routes.map(([r]) => path.join(r, 'index.html')).filter(exists), 'llms.txt', 'llms-full.txt'];
const drafts = writing.filter((w) => w.hidden).map((w) => w.title);
const withheld = ['work', 'education', 'projects'].flatMap((f) => content(f)).flatMap((e) => e.evidence ?? [])
  .filter((ev) => ev.restricted && ev.url).map((ev) => ev.url);
for (const rel of fetchable) {
  if (!exists(rel)) { fail(rel, 'not built'); continue; }
  const text = decode(read(rel));
  const crawlable = rel.endsWith('.html') ? text.slice(text.indexOf('<div id="root">')) + text.slice(0, text.indexOf('<script type="module"')) : text;
  for (const t of drafts) if (crawlable.includes(t)) fail(rel, `hidden draft "${t}" is in it`);
  for (const u of withheld) if (crawlable.includes(u)) fail(rel, `withheld evidence link ${u} is in it`);
  const email = crawlable.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  if (email) fail(rel, `an email address is in it (${email[0]}); contact is LinkedIn only`);
}
if (!read('llms.txt').startsWith('# Dean Dowling')) fail('llms.txt', 'does not open with "# Dean Dowling"');

/* Every old address in redirects.json has a page that sends the reader to a page that exists. */
for (const [from, to] of Object.entries(content('redirects'))) {
  const sec = routes.map(([r]) => r).find((r) => r.endsWith(`/${to}/`))?.split('/')[1];
  if (!sec) { fail('redirects.json', `${from} points at ${to}, which has no page`); continue; }
  const file = path.join(sec, from, 'index.html');
  if (!exists(file)) { fail(`/${sec}/${from}/`, 'no redirect page'); continue; }
  const dest = read(file).match(/http-equiv="refresh" content="0; url=([^"#]+)/)?.[1];
  if (dest !== `/${sec}/${to}/`) fail(`/${sec}/${from}/`, `redirects to ${dest}, expected /${sec}/${to}/`);
}

/* The sitemap lists every canonical address here, and only those. */
const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const expected = routes.map(([r]) => r).filter((r) => !prophet.has(r)).map((r) => `${SITE}${r}`);
for (const u of expected) if (!locs.includes(u)) fail('sitemap.xml', `missing ${u}`);
for (const u of locs) if (!expected.includes(u)) fail('sitemap.xml', `lists ${u}, which is not a canonical page here`);

/* robots.txt: search crawlers in, training crawlers out, sitemap named. */
const robots = exists('robots.txt') ? read('robots.txt') : '';
const groups = robots.split(/\n(?=User-agent:)/).map((g) => ({ agent: g.match(/User-agent:\s*(\S+)/)?.[1], blocked: /Disallow:\s*\/\s*$/m.test(g) }));
for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended']) if (!groups.some((g) => g.agent === bot && g.blocked)) fail('robots.txt', `${bot} is not blocked`);
for (const bot of ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot', 'Bingbot', '*']) if (groups.some((g) => g.agent === bot && g.blocked)) fail('robots.txt', `${bot} is blocked`);
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail('robots.txt', 'does not name the sitemap');

if (failures.length) {
  console.error(`check:crawl found ${failures.length} problem${failures.length === 1 ? '' : 's'}:`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`check:crawl passed: ${routes.length} pages readable without JavaScript, sitemap, robots.txt, llms.txt`);
