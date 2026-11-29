/* check-copy: the site's word rules, checked against what ships.

     npm run build && npm run check:copy

   In the built site (dist/), fails on an em dash, written or escaped.

   In src/content, fails on:
   - "the room", and the land family ("landing page" and "soft landing" are
     terms of art and pass)
   - British spellings
   - a sentence over 35 words
   - a serial (Oxford) comma: "A, B, and C"
   - more than two "this, not that" contrasts in one Work, Built or Education entry

   A Writing entry marked "verbatim": true quotes its source, so its essay
   text and points are skipped. Its title, summary, facts line and figure
   captions are still checked, because the site wrote those.

   Fails when it has nothing to read. Reports and never edits: when it
   trips, fix the copy, not the check. CONTENT= and DIST= point it elsewhere. */
import fs from 'node:fs';
import path from 'node:path';

const CONTENT = process.env.CONTENT || 'src/content';
const DIST = process.env.DIST || 'dist';

/* Written as escapes so this file stays free of the characters it hunts. */
const EM_DASH = '—';
const EM_DASH_ESCAPED = '\\u2014';
const EM_DASH_ENTITY = '&mdash;';

const SKIP_KEYS = new Set(['id', 'src', 'poster', 'href', 'url', 'to', 'icon', 'tone', 'type',
  'start', 'end', 'date', 'file', 'form', 'source', 'verbatim']);

const ROOM = /\bthe room\b/i;
const LAND = /\b(land|lands|landed|landing)\b/i;
const LAND_TERMS = /\b(landing page|soft landing)\b/gi;
const BRITISH = /\b(colour\w*|organis\w+|realis\w+|recognis\w+|prioritis\w+|optimis\w+|analys(e|ed|es|ing)\b|behaviour\w*|centre\w*|favour\w*|programme\w*|catalogue\w*|labelled|labelling|modelling|travelled|cancelled|judgement|whilst|amongst|learnt|spelt)/i;
const MAX_WORDS = 35;
/* A comma, a short list item, then ", and" or ", or". */
const SERIAL = /,\s([^,.;:!?()]{1,60}),\s(and|or)\s/g;
const SERIAL_MAX_ITEM_WORDS = 6;
/* Commas the serial pattern catches that do not end a list: an aside set off
   by commas, or a closing clause. Add one only when it is genuinely not a list. */
const NOT_A_LIST = [
  'one way, roughly 80/20, and never',
  'two kinds of brain, connected, and both',
  'a date moves, and the brain',
];
const CONTRAST = /(rather than|instead of|\bisn[’']t\b|\baren[’']t\b|\bwasn[’']t\b|\bnot just\b|\bnot only\b|, not )/gi;
const CONTRAST_LIMIT = 2;
const CONTRAST_FILES = new Set(['work.json', 'projects.json', 'education.json']);

const findings = [];
const report = (where, rule, text) => findings.push({ where, rule, text });

function* strings(node, at) {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) yield* strings(node[i], [...at, i]);
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (!SKIP_KEYS.has(k)) yield* strings(v, [...at, k]);
    }
  } else if (typeof node === 'string') {
    yield { at: at.join('.'), text: node };
  }
}

/* The essay of a verbatim entry, minus the figures the site captioned itself. */
function stripQuoted(entry) {
  if (!entry || entry.verbatim !== true || !Array.isArray(entry.essay)) return entry;
  return {
    ...entry,
    essay: entry.essay.map((block) => (block.figure ? { figure: block.figure } : {})),
  };
}

const sentences = (text) => text.split(/(?<=[.!?][”"’)]*)\s+/).filter((s) => s.trim());

function checkText(where, text) {
  if (text.includes(EM_DASH)) report(where, 'em dash', text);
  if (ROOM.test(text)) report(where, '"the room"', text);
  if (LAND.test(text.replace(LAND_TERMS, ''))) report(where, 'land family', text);
  const british = text.match(BRITISH);
  if (british) report(where, `British spelling "${british[0]}"`, text);
  for (const s of sentences(text)) {
    const words = s.split(/\s+/).filter(Boolean).length;
    if (words > MAX_WORDS) report(where, `sentence of ${words} words (max ${MAX_WORDS})`, s);
  }
  for (const m of text.matchAll(SERIAL)) {
    if (m[1].trim().split(/\s+/).length > SERIAL_MAX_ITEM_WORDS) continue;
    const around = text.slice(Math.max(0, m.index - 40), m.index + m[0].length + 20);
    if (NOT_A_LIST.some((p) => around.includes(p))) continue;
    report(where, 'serial comma', around.trim());
  }
}

/* What ships: every em dash in the built files. */
function checkDist() {
  if (!fs.existsSync(DIST)) return report(DIST, 'missing', 'No build to check. Run npm run build first.');
  let scripts = 0;
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      if (fs.statSync(file).isDirectory()) { walk(file); continue; }
      if (!/\.(html|js|css|json|txt|svg)$/.test(name)) continue;
      if (name.endsWith('.js')) scripts++;
      const body = fs.readFileSync(file, 'utf8');
      for (const mark of [EM_DASH, EM_DASH_ESCAPED, EM_DASH_ENTITY]) {
        const i = body.indexOf(mark);
        if (i !== -1) report(file, 'em dash in the build', body.slice(Math.max(0, i - 60), i + 60));
      }
    }
  };
  walk(DIST);
  if (scripts === 0) report(DIST, 'missing', 'The build has no scripts, so the content was not checked in it.');
}

function checkContent() {
  const files = fs.existsSync(CONTENT) ? fs.readdirSync(CONTENT).filter((f) => f.endsWith('.json')) : [];
  if (files.length === 0) return report(CONTENT, 'missing', 'No content files to check.');
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(CONTENT, file), 'utf8'));
    const entries = Array.isArray(data) ? data : [data];
    entries.forEach((entry, i) => {
      const name = `${file}:${entry?.id ?? i}`;
      const checked = stripQuoted(entry);
      let contrasts = 0;
      for (const { at, text } of strings(checked, [])) {
        checkText(`${name} ${at}`, text);
        contrasts += (text.match(CONTRAST) || []).length;
      }
      if (CONTRAST_FILES.has(file) && contrasts > CONTRAST_LIMIT) {
        report(name, `${contrasts} "this, not that" contrasts (max ${CONTRAST_LIMIT})`, entry.title || entry.role || '');
      }
    });
  }
}

checkDist();
checkContent();

if (findings.length) {
  for (const f of findings) console.log(`${f.where}\n  ${f.rule}: ${f.text.slice(0, 240)}\n`);
  console.log(`check-copy: ${findings.length} finding${findings.length === 1 ? '' : 's'}. Fix the copy, not the check.`);
  process.exit(1);
}
console.log('check-copy: clean.');
