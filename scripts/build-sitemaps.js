#!/usr/bin/env node
/* Builds the sitemap index and the three sitemaps, then verifies every listed URL.
   Usage: node scripts/build-sitemaps.js            (build + verify)
          BUILD_DATE=2027-01-15 node scripts/build-sitemaps.js
   Exit code 1 if any listed URL fails a check. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://converterlab.me';
const TODAY = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
const SKIP = new Set(['lib', '.git', 'node_modules', 'scripts', 'data', 'css', 'js', 'img', 'images']);
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sitemap-config.json'), 'utf8'));
const statePath = path.join(ROOT, 'data/sitemap-state.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { urls: {} };
const toolIds = new Set([...fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8').matchAll(/\bT\('([a-z0-9-]+)'/g)].map(m => m[1]));
const promote = new Set(config.promote || []);
const aliasPath = path.join(ROOT, 'data/canonical-map.json');
const aliases = fs.existsSync(aliasPath) ? JSON.parse(fs.readFileSync(aliasPath, 'utf8')) : {};
const includeAllTools = config.includeAllTools !== false;

function walk(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || SKIP.has(e.name)) continue;
    const r = rel + e.name + '/';
    if (fs.existsSync(path.join(dir, e.name, 'index.html'))) out.push(r);
    walk(path.join(dir, e.name), r, out);
  }
  return out;
}
const dirs = ['', ...walk(ROOT)];
function classify(rel) {
  if (rel.startsWith('blog/')) return 'blog';
  if (promote.has('/' + rel)) return 'core';
  if (rel === 'tools/' || rel === 'tools-list/' || rel === 'convert/' || rel === 'compress/' || rel === 'units/') return 'core';
  const m = rel.match(/^tools\/([^/]+)\/$/);
  if (m) { if (toolIds.has(m[1])) return 'core'; if (aliases[m[1]]) return 'held'; return includeAllTools ? 'all' : 'held'; }
  if (/^units\/[^/]+\/$/.test(rel)) return 'core';
  if (rel.startsWith('units/')) return 'held';
  return 'pages';
}
const groups = { pages: [], blog: [], core: [], all: [], held: [] };
const problems = [], notes = [];
const meta = html => ({
  canonical: (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1],
  robots: (html.match(/<meta name="robots" content="([^"]*)"/i) || [])[1] || '',
  title: (html.match(/<title>([^<]*)<\/title>/) || [])[1],
  desc: (html.match(/<meta name="description" content="([^"]*)"/) || [])[1],
  h1: (html.match(/<h1[ >]/g) || []).length
});
const newState = { urls: {} };
for (const rel of dirs) {
  const file = path.join(ROOT, rel, 'index.html'), html = fs.readFileSync(file, 'utf8');
  const url = ORIGIN + '/' + rel, m = meta(html), kind = classify(rel);
  if (/noindex/i.test(m.robots)) { if (kind !== 'held') notes.push(`${url}: noindex, deliberately left out of the sitemap`); continue; }
  groups[kind].push(url);
  if (kind === 'held') continue;
  const hash = crypto.createHash('sha1').update(html).digest('hex');
  const prev = state.urls[url];
  newState.urls[url] = { hash, lastmod: prev && prev.hash === hash ? prev.lastmod : TODAY };
  // verification: status, canonical, indexability, basics
  if (!html.length) problems.push(`${url}: empty file`);
  if (m.canonical !== url) problems.push(`${url}: canonical is ${m.canonical || 'missing'}`);
  if (!m.title) problems.push(`${url}: missing <title>`);
  if (!m.desc) problems.push(`${url}: missing meta description`);
  if (m.h1 !== 1) problems.push(`${url}: expected one <h1>, found ${m.h1}`);
}
const esc = s => s.replace(/&/g, '&amp;');
const write = (name, urls) => {
  const body = urls.sort().map(u => `  <url><loc>${esc(u)}</loc><lastmod>${newState.urls[u].lastmod}</lastmod></url>`).join('\n');
  fs.writeFileSync(path.join(ROOT, name), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  return urls.reduce((a, u) => (newState.urls[u].lastmod > a ? newState.urls[u].lastmod : a), '0000');
};
const files = [['sitemap-pages.xml', groups.pages], ['sitemap-blog.xml', groups.blog], ['sitemap-tools-core.xml', groups.core]];
if (groups.all.length) files.push(['sitemap-all-tools.xml', groups.all]);
else if (fs.existsSync(path.join(ROOT, 'sitemap-all-tools.xml'))) fs.unlinkSync(path.join(ROOT, 'sitemap-all-tools.xml'));
const lastmods = files.map(([n, u]) => write(n, u));
const index = files.map(([n], i) => `  <sitemap><loc>${ORIGIN}/${n}</loc><lastmod>${lastmods[i]}</lastmod></sitemap>`).join('\n');
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${index}\n</sitemapindex>\n`);
fs.writeFileSync(statePath, JSON.stringify(newState, null, 0) + '\n');
// robots.txt must point at the index
const rp = path.join(ROOT, 'robots.txt');
let robots = fs.existsSync(rp) ? fs.readFileSync(rp, 'utf8') : 'User-agent: *\nAllow: /\n';
robots = robots.split('\n').filter(l => !/^sitemap:/i.test(l)).join('\n').trimEnd() + `\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;
fs.writeFileSync(rp, robots);
console.log(`sitemap-pages.xml ${groups.pages.length} | sitemap-blog.xml ${groups.blog.length} | sitemap-tools-core.xml ${groups.core.length} | sitemap-all-tools.xml ${groups.all.length} | not listed ${groups.held.length} (aliases and unit-pair pages)`);
if (notes.length) { console.log(`\n${notes.length} page(s) excluded because they are noindex:`); notes.forEach(n => console.log(' - ' + n)); }
if (problems.length) { console.log(`\n${problems.length} problem(s):`); problems.slice(0, 40).forEach(p => console.log(' - ' + p)); process.exit(1); }
console.log('All listed URLs: file present (served as 200), self-referencing canonical, indexable, one h1, title and description present.');
