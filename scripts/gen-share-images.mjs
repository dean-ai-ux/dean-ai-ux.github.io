#!/usr/bin/env node
/**
 * The pictures a link shows when it is pasted into LinkedIn, Teams, Slack or a
 * message: 1200 by 630, the size those previews are drawn at.
 *
 *   node scripts/gen-share-images.mjs
 *   CHROME=/path/to/chrome node scripts/gen-share-images.mjs
 *
 * Every page used to share the Many Heads poster, the home page and About
 * included. Now:
 *
 *   share/dean.jpg        the home page and About: the portrait, with the name
 *   share/<section>.jpg   each section: its own tile image, with its name
 *
 * A piece's own preview is its film poster or its picture in
 * src/content/entry-art.json; prerender.mjs picks, and falls back to its
 * section's card. The cards are drawn as HTML in the Chrome on this machine,
 * so the type is the site's own Archivo. The output is committed, so the build
 * never needs this script or a browser to run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const MEDIA = path.join(here, '..', 'public', 'media');
const OUT = path.join(MEDIA, 'share');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const screens = JSON.parse(fs.readFileSync(path.join(here, '..', 'src', 'content', 'screens.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });

/* The landing tiles' images, as in TILES in App.tsx. */
const TILE = { work: 'work.jpg', education: 'davidson.jpg', built: 'built-ridges.jpg', writing: 'supply-wisdom.jpg' };
const dataUrl = (file) => `data:image/jpeg;base64,${fs.readFileSync(path.join(MEDIA, file)).toString('base64')}`;

const page = (body) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; font-family: Archivo, Helvetica, Arial, sans-serif; }
</style></head><body>${body}</body></html>`;

/* The portrait is 400px square, so it is shown at its own size, not enlarged. */
const dean = page(`
<div style="display:flex;align-items:center;gap:64px;height:630px;padding:0 96px;background:#fff;color:#020817">
  <img src="${dataUrl('portrait.jpg')}" style="width:400px;height:400px;border-radius:24px;object-fit:cover;filter:grayscale(1)">
  <div>
    <div style="font-size:76px;line-height:1;font-weight:400;letter-spacing:-2px;font-variation-settings:'wdth' 105">Dean Dowling</div>
    <div style="margin-top:22px;font-size:30px;line-height:1.3;color:#64748b">Applied AI at Prophet</div>
    <div style="margin-top:56px;font-size:24px;color:#64748b">deandowling.com</div>
  </div>
</div>`);

/* The section banners' treatment: the tile image in grey under a dark wash. */
const section = (id) => {
  const s = screens.find((x) => x.id === id);
  return page(`
<div style="position:relative;height:630px;background:#0d0d0d url('${dataUrl(TILE[id])}') center/cover;filter:grayscale(1)"></div>
<div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,.55) 55%, rgba(0,0,0,.25))"></div>
<div style="position:absolute;left:72px;right:72px;bottom:64px;color:#fff">
  <div style="font-size:28px;opacity:.8">Dean Dowling</div>
  <div style="margin-top:8px;font-size:104px;line-height:1;font-weight:300;letter-spacing:-2px;font-variation-settings:'wdth' 110">${s.title}</div>
</div>`);
};

const browser = await chromium.launch({ executablePath: CHROME });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [name, html] of [['dean', dean], ...Object.keys(TILE).map((id) => [id, section(id)])]) {
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 84 });
    console.log(`public/media/share/${name}.jpg`);
  }
} finally {
  await browser.close();
}
