#!/usr/bin/env node
/* Site audit: duplicate menu links, canonical tags, indexability and structured data vs visible text.
   Usage: node scripts/audit.js     (exit code 1 if anything fails) */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://converterlab.me';
const SKIP = new Set(['lib', '.git', 'node_modules', 'scripts', 'data', 'css', 'js', 'img', 'images']);
const aliases = fs.existsSync(path.join(ROOT, 'data/canonical-map.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/canonical-map.json'), 'utf8')) : {};
const files = [];
(function walk(dir, rel) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(path.join(dir, e.name), rel + e.name + '/'); } else if (e.name === 'index.html') files.push(rel); } })(ROOT, '');
files.push('');
const norm = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim().toLowerCase();
const fails = { dupMenu: [], canonical: [], aliasTarget: [], appName: [], appDesc: [], appUrl: [], faq: [], badJson: [] };
let apps = 0, faqs = 0;
for (const rel of [...new Set(files)]) {
  const html = fs.readFileSync(path.join(ROOT, rel, 'index.html'), 'utf8'), url = ORIGIN + '/' + rel;
  // 1. duplicate links inside any single mega menu
  for (const m of html.matchAll(/<div class="mega" id="(mega-\w+)"[\s\S]*?(?=<div class="mega" id=|<\/header>)/g)) {
    const seen = new Map(); for (const a of m[0].matchAll(/<a class="(?:tl|mhead)" href="([^"]+)"/g)) seen.set(a[1], (seen.get(a[1]) || 0) + 1);
    const d = [...seen].filter(([, n]) => n > 1).map(([h]) => h); if (d.length) fails.dupMenu.push(`${url} ${m[1]}: ${d.join(', ')}`);
  }
  // 2. canonical: self-referencing, or (for aliases) pointing at an existing primary page
  const canon = (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
  const slug = (rel.match(/^tools\/([^/]+)\/$/) || [])[1];
  if (slug && aliases[slug]) { const target = `${ORIGIN}/tools/${aliases[slug]}/`; if (canon !== target) fails.aliasTarget.push(`${url}: canonical ${canon}, expected ${target}`); if (!fs.existsSync(path.join(ROOT, 'tools', aliases[slug], 'index.html'))) fails.aliasTarget.push(`${url}: primary page is missing`); }
  else if (rel !== '' || html.includes('rel="canonical"')) { if (canon !== url) fails.canonical.push(`${url}: canonical ${canon || 'missing'}`); }
  // 3. structured data must agree with what the page shows
  const text = norm(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' '));
  const h1 = norm((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, ''])[1]);
  const desc = norm((html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1]);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch (e) { fails.badJson.push(url); continue; }
    for (const x of Array.isArray(j) ? j : [j]) {
      if (x['@type'] === 'WebApplication' || x['@type'] === 'SoftwareApplication') {
        apps++;
        if (norm(x.name || '') !== h1) fails.appName.push(`${url}: schema name "${x.name}" vs h1 "${h1}"`);
        if (desc && norm(x.description || '') !== desc && !text.includes(norm(x.description || '').slice(0, 80))) fails.appDesc.push(`${url}: schema description is not on the page`);
        const want = canon || url; if (x.url && x.url !== want) fails.appUrl.push(`${url}: schema url ${x.url} vs canonical ${want}`);
      }
      if (x['@type'] === 'FAQPage') { faqs++; for (const q of x.mainEntity || []) { if (!text.includes(norm(q.name || '')) || !text.includes(norm(q.acceptedAnswer && q.acceptedAnswer.text || '').slice(0, 60))) fails.faq.push(`${url}: FAQ "${q.name}" is not visible on the page`); } }
    }
  }
}
let bad = 0;
console.log(`pages checked: ${files.length} | WebApplication blocks: ${apps} | FAQPage blocks: ${faqs}`);
for (const [k, v] of Object.entries(fails)) { console.log(`${k.padEnd(12)} ${v.length}`); v.slice(0, 4).forEach(x => console.log('    ' + x)); bad += v.length; }
process.exit(bad ? 1 : 0);
