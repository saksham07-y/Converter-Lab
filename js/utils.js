/* Converter Lab - Helpers: DOM builder (h), formatting, download, toast */
'use strict';

/* ================= utils ================= */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'selected', 'hidden'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const $ = (s, r = document) => r.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tick = () => new Promise(r => setTimeout(r, 0));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtBytes = n => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 2 : 1) : n) + ' ' + u[i]; };
const extOf = n => { n = n.toLowerCase(); if (n.endsWith('.tar.gz')) return 'tgz'; const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1) : ''; };
const stem = n => { n = n.replace(/\.tar\.gz$/i, ''); const i = n.lastIndexOf('.'); return i > 0 ? n.slice(0, i) : n; };
const safe = s => s.replace(/[\\/:*?"<>|]+/g, '_');
const nx = e => ({ jpeg: 'jpg', jpe: 'jpg', jfif: 'jpg', aif: 'aiff', htm: 'html', markdown: 'md', oga: 'ogg', qt: 'mov' })[e] || e;
const parseTime = s => { if (s == null || s === '') return 0; s = String(s).trim(); if (!s) return 0; const p = s.split(':').map(Number); if (p.some(isNaN)) return 0; return p.reduce((a, b) => a * 60 + b, 0); };
const outName = (it, ext, suf = '') => safe(stem(it.name)) + suf + '.' + ext;
const cancelErr = () => Object.assign(new Error('Cancelled'), { cancel: true });
function downloadBlob(b, name) { const a = h('a', { href: URL.createObjectURL(b), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function toast(msg) { const t = h('div', { class: 'toast' }, msg); $('#toasts').append(t); setTimeout(() => t.remove(), 5000); }
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', bmp: 'image/bmp', gif: 'image/gif', svg: 'image/svg+xml', ico: 'image/x-icon', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain', md: 'text/markdown', html: 'text/html', epub: 'application/epub+zip', mp4: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mov: 'video/quicktime', avi: 'video/x-msvideo', flv: 'video/x-flv', wmv: 'video/x-ms-wmv', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', aiff: 'audio/aiff', wma: 'audio/x-ms-wma', apng: 'image/apng', zip: 'application/zip', tar: 'application/x-tar', tgz: 'application/gzip' };

/* Shared registry: extra tool views register themselves here (EXTRA_VIEWS.name = tool => { ... render into #app ... }) */
const EXTRA_VIEWS = {};
const ROOT = document.body.dataset.root || '';
/* Static catalog pages bake their settings into window.__PAGE_QS, so they never need a ?query in the URL.
   Old ?catalogName=... links are redirected to the matching clean page (tools/<slug>/). */
const PAGE_QS = typeof window.__PAGE_QS === 'string' ? window.__PAGE_QS : location.search;
if (typeof window.__PAGE_QS !== 'string') {
  const legacyName = new URLSearchParams(location.search).get('catalogName');
  const legacySlug = legacyName ? legacyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
  if (legacySlug && !/^(about|privacy|terms)$/.test(legacySlug)) location.replace(ROOT + 'tools/' + legacySlug + '/' + location.hash);
}
const toolHref = id => ROOT + 'tools/' + id + '/';

/* accept list: extensions plus MIME wildcards, so phone gallery/file pickers show every image (extension-only lists hide gallery items) */
const acc = l => l.map(e => '.' + e).join(',') + (l.some(e => ['jpg', 'png', 'webp', 'heic', 'gif'].includes(e)) ? ',image/*' : '');

/* DOM replaceChildren/append would print the text "null"/"undefined"/"false" for empty slots; drop them instead. */
(() => { const clean = a => a.filter(x => x != null && x !== false); for (const k of ['replaceChildren', 'append', 'prepend']) { const o = Element.prototype[k]; Element.prototype[k] = function (...a) { return o.apply(this, clean(a)); }; } })();


/* ---- Large-file honesty ----
   Everything runs in the browser, so very large files depend on the memory of the device.
   We say so before the file is dropped (hint under the drop zone) and again when one is chosen. */
const MB = 1024 * 1024;
function fileKind(file) {
  const n = (file.name || '').toLowerCase(), t = file.type || '';
  if (t.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi|wmv|flv|m4v|3gp|mpg|mpeg|ts)$/.test(n)) return 'video';
  if (t.startsWith('audio/') || /\.(mp3|wav|flac|aac|ogg|m4a|opus|aiff|wma|amr)$/.test(n)) return 'audio';
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (t.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|tiff?|heic|heif|svg|ico|raw|cr2|nef|arw|dng)$/.test(n)) return 'image';
  return 'file';
}
function sizeAdvice(files) {
  const list = [...files]; if (!list.length) return null;
  const total = list.reduce((sum, f) => sum + f.size, 0), mb = Math.round(total / MB);
  const big = list.reduce((a, b) => (b.size > a.size ? b : a)), kind = fileKind(big), size = big.size;
  const tips = 'Close other tabs, or trim, split or compress it first. A desktop app is safer for very large files.';
  if (size >= 1536 * MB) return { level: 'danger', text: `${big.name} is ${Math.round(size / MB).toLocaleString()} MB. Browsers usually cannot process files this large, so this will probably fail. ${tips}` };
  if (kind === 'video' && size >= 400 * MB) return { level: 'warn', text: `Large video (${Math.round(size / MB).toLocaleString()} MB). Conversion runs on your device and can be slow or run out of memory. ${tips}` };
  if (kind === 'pdf' && size >= 40 * MB) return { level: 'warn', text: `Large PDF (${Math.round(size / MB)} MB). Scanned or image-heavy PDFs need a lot of memory because every page is rendered. If it stalls, work on fewer pages at a time.` };
  if (kind === 'audio' && size >= 300 * MB) return { level: 'warn', text: `Large audio file (${Math.round(size / MB)} MB). It may be slow or fail on devices with little memory. ${tips}` };
  if (kind === 'image' && size >= 50 * MB) return { level: 'warn', text: `Very large image (${Math.round(size / MB)} MB). Huge pixel dimensions use a lot of memory when decoded. ${tips}` };
  if (total >= 1024 * MB) return { level: 'warn', text: `${list.length} files totalling ${mb.toLocaleString()} MB. Processing many large files at once can exhaust memory. Try a few at a time.` };
  return null;
}
function limitHintText(kinds) {
  const k = kinds || [];
  if (k.includes('video')) return 'Runs on your device: files over about 400 MB may be slow or fail, depending on your memory.';
  if (k.includes('pdf')) return 'Runs on your device: scanned or image-heavy PDFs over about 40 MB may be slow or fail, depending on your memory.';
  return 'Runs on your device: very large files (hundreds of MB) may be slow or fail, depending on your memory.';
}
function addLimitHint(tool) {
  const drop = document.getElementById('drop'); if (!drop || drop.querySelector('.limit')) return;
  const text = (tool && tool.ins ? tool.ins : []).map(String).join(' ').toLowerCase();
  const kinds = []; if (/mp4|mov|avi|mkv|webm|video/.test(text)) kinds.push('video'); if (/pdf/.test(text)) kinds.push('pdf');
  const el = document.createElement('small'); el.className = 'limit'; el.textContent = limitHintText(kinds); drop.append(el);
}
function showSizeAdvice(files) {
  const old = document.getElementById('sizeGuard'); if (old) old.remove();
  const advice = sizeAdvice(files); if (!advice) return;
  const box = document.createElement('div');
  box.id = 'sizeGuard'; box.className = 'note size-guard ' + advice.level; box.setAttribute('role', 'status');
  const msg = document.createElement('span'); msg.textContent = advice.text;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn sm'; btn.textContent = 'Dismiss'; btn.addEventListener('click', () => box.remove());
  box.append(msg, btn);
  const anchor = document.querySelector('#drop, #homeDrop') || document.querySelector('main');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
}
document.addEventListener('change', e => { if (e.target && e.target.type === 'file' && e.target.files) showSizeAdvice(e.target.files); }, true);
document.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) showSizeAdvice(e.dataTransfer.files); }, true);
