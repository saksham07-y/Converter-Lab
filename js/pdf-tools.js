/* Converter Lab - PDF tools: merge, split, rotate, organize, remove/extract pages, crop, resize, flatten, protect, unlock, extract images, compress */
'use strict';
const PT_MM = 72 / 25.4;
const ptErr = e => { const m = (e && e.message) || String(e); if (/password/i.test(m) && !/wrong/i.test(m)) return 'This PDF is password protected. Open it with Unlock PDF first.'; if (/encrypt/i.test(m)) return 'This PDF is encrypted. Open it with Unlock PDF first.'; if (/No PDF header|Invalid PDF|Failed to parse|end of file|XRef|Invalid|MissingPDF/i.test(m)) return 'This file does not look like a valid, readable PDF.'; return m; };
const ptCrumb = tool => [h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / PDF Tools'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc)];
const ptBytes = async f => new Uint8Array(await f.arrayBuffer());
const isPdf = f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
async function ptLib() { await ensure('pdflib'); return window.PDFLib; }
async function ptLoad(file) { const L = await ptLib(), bytes = await ptBytes(file); let doc; try { doc = await L.PDFDocument.load(bytes); } catch (e) { throw new Error(ptErr(e)); } return { L, bytes, doc, n: doc.getPageCount() }; }
async function ptJs(bytes, password) { await ensure('pdfjs'); return window.pdfjsLib.getDocument({ data: bytes.slice(), password, cMapUrl: ROOT + 'lib/pdfjs/cmaps/', cMapPacked: true }).promise; }
async function ptRender(pg, scale) { const vp = pg.getViewport({ scale }), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height)); await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; return c; }

/* selected-file card: PDF badge + file name + details. Views just assign info.textContent = "name - details - details". */
const PT_PDF_ICON = '<svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true"><path d="M4 3a3 3 0 013-3h19l10 10v35a3 3 0 01-3 3H7a3 3 0 01-3-3z" fill="#e5484d"/><path d="M26 0l10 10H29a3 3 0 01-3-3z" fill="#f4a1a4"/><text x="20" y="35" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="13" fill="#fff">PDF</text></svg>';
function ptInfo() {
  const box = h('div', { class: 'pt-file', hidden: true }), ic = h('span', { class: 'pt-fic', 'aria-hidden': 'true' }), nm = h('b', { class: 'pt-fnm' }), mt = h('small', { class: 'pt-fmt' });
  ic.innerHTML = PT_PDF_ICON; box.append(ic, h('div', { class: 'pt-ftx' }, nm, mt));
  Object.defineProperty(box, 'textContent', { configurable: true, get() { return nm.textContent; }, set(v) { v = String(v || ''); box.hidden = !v; const m = v.match(/^(.*?\.pdf)(?: - (.*))?$/i); if (m) { nm.textContent = m[1]; mt.textContent = m[2] || ''; } else { const i = v.indexOf(' - '); nm.textContent = i < 0 ? v : v.slice(0, i); mt.textContent = i < 0 ? '' : v.slice(i + 3); } } });
  return box;
}
function ptDrop(opts, onFiles) {
  const inp = h('input', { type: 'file', accept: '.pdf,application/pdf', multiple: !!opts.multi, hidden: true, onchange: e => { onFiles([...e.target.files].filter(isPdf)); e.target.value = ''; } });
  dropHook = e => { const f = [...(e.dataTransfer ? e.dataTransfer.files : [])].filter(isPdf); if (f.length) onFiles(f); else toast('Please drop a PDF file'); };
  return h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, inp, h('b', null, opts.title || (opts.multi ? 'Drop PDF files here or click to browse' : 'Drop a PDF here or click to browse')), h('small', null, 'Files stay on your device'));
}
function ptOut() {
  const box = h('div', { class: 'card pad pt-out', hidden: true, 'aria-live': 'polite' });
  return { box, hide() { box.hidden = true; box.replaceChildren(); }, show(items, title) {
    box.hidden = false; box.replaceChildren(h('div', { class: 'lbl' }, title || 'Result'), ...items.map(it => h('div', { class: 'pt-orow' }, (() => { const i = h('span', { class: 'pt-fic sm', 'aria-hidden': 'true' }); i.innerHTML = /\.pdf$/i.test(it.name) ? PT_PDF_ICON : ''; return i; })(), h('span', { class: 'pt-oname' }, it.name), h('span', { class: 'meta' }, fmtBytes(it.blob.size), it.note ? ' - ' + it.note : ''), h('button', { class: 'btn sm pri', type: 'button', onclick: () => downloadBlob(it.blob, it.name) }, 'Download'))),
      items.length > 1 ? h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: async () => { try { await ensure('jszip'); const z = new window.JSZip(); items.forEach(i => z.file(i.name, i.blob)); downloadBlob(await z.generateAsync({ type: 'blob' }), 'pdf-files.zip'); } catch (e) { toast(e.message); } } }, 'Download all (ZIP)')) : null);
  } };
}
async function ptRun(btn, status, fn) { const t = btn.textContent; btn.disabled = true; status.textContent = 'Working…'; status.style.color = ''; try { await fn(); status.textContent = ''; } catch (e) { console.warn(e); status.textContent = ptErr(e); status.style.color = 'var(--err)'; } finally { btn.disabled = false; btn.textContent = t; } }
const ptName = (f, suf) => safe(stem(f.name)) + suf + '.pdf';
function ptParseRange(s, n) { const out = []; for (const part of String(s).split(',')) { const t = part.trim(); if (!t) continue; const m = /^(\d+)?\s*-\s*(\d+)?$/.exec(t); if (m) { const a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : n; if (a < 1 || b > n || a > b) throw new Error(`Page range "${t}" is outside 1-${n}`); for (let i = a; i <= b; i++) out.push(i - 1); } else if (/^\d+$/.test(t)) { const p = +t; if (p < 1 || p > n) throw new Error(`Page ${p} is outside 1-${n}`); out.push(p - 1); } else throw new Error(`Cannot read "${t}". Use numbers and ranges like 1-3,5`); } return out; }
const ptStatus = () => h('div', { class: 'note', 'aria-live': 'polite' });
const ptSide = (...k) => h('aside', { class: 'card side' }, ...k.filter(Boolean));
const ptField = (l, ctl) => h('label', { class: 'fld' }, h('span', { class: 'lbl' }, l), ctl);
const ptSel = (opts, val, fn) => h('select', { onchange: e => fn(e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) }, t)));
const ptNote = t => h('div', { class: 'note' }, t);

/* ===== Merge ===== */
EXTRA_VIEWS.pdfmerge = tool => {
  state.tool = null; const files = []; const list = h('div', { class: 'pt-list' }), out = ptOut(), st = ptStatus();
  const go = h('button', { class: 'btn pri', type: 'button', onclick: () => ptRun(go, st, async () => {
    if (files.length < 2) throw new Error('Add at least two PDFs to merge'); const L = await ptLib(), m = await L.PDFDocument.create();
    for (const f of files) { const src = await L.PDFDocument.load(f.bytes); (await m.copyPages(src, src.getPageIndices())).forEach(p => m.addPage(p)); }
    const blob = new Blob([await m.save()], { type: 'application/pdf' }); out.show([{ blob, name: 'merged.pdf', note: m.getPageCount() + ' pages' }]);
  }) }, 'Merge PDFs');
  function draw() { list.replaceChildren(...files.map((f, i) => h('div', { class: 'card item' }, h('div', { class: 'thumb' }, 'PDF'), h('div', null, h('div', { class: 'nm' }, f.name), h('div', { class: 'meta' }, f.n + ' page' + (f.n === 1 ? '' : 's') + ' - ' + fmtBytes(f.size))), h('div', { class: 'actions', style: 'margin:0' }, h('button', { class: 'btn sm', type: 'button', disabled: i === 0, 'aria-label': 'Move up', onclick: () => { [files[i - 1], files[i]] = [files[i], files[i - 1]]; draw(); } }, '↑'), h('button', { class: 'btn sm', type: 'button', disabled: i === files.length - 1, 'aria-label': 'Move down', onclick: () => { [files[i + 1], files[i]] = [files[i], files[i + 1]]; draw(); } }, '↓'), h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Remove ' + f.name, onclick: () => { files.splice(i, 1); draw(); } }, 'Remove'))))); go.disabled = files.length < 2; out.hide(); }
  const drop = ptDrop({ multi: true }, async fs => { for (const f of fs) { try { const o = await ptLoad(f); files.push({ name: f.name, bytes: o.bytes, n: o.n, size: f.size }); } catch (e) { toast(`${f.name}: ${ptErr(e)}`); } } draw(); });
  draw(); app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, h('div', { class: 'actions topbar' }, go, h('button', { class: 'btn', type: 'button', onclick: () => { files.length = 0; draw(); } }, 'Clear')), st, list, out.box), ptSide(ptNote('PDFs are merged in the order shown. Use the arrows to reorder. Everything happens in your browser; nothing is uploaded.'))));
};

/* ===== Split ===== */
EXTRA_VIEWS.pdfsplit = tool => {
  state.tool = null; let cur = null; const o = { mode: 'ranges', ranges: '', n: 1, merge: false }, out = ptOut(), st = ptStatus(), info = ptInfo();
  const body = h('div'); const go = h('button', { class: 'btn pri', type: 'button', disabled: true, onclick: () => ptRun(go, st, async () => {
    const { L, doc, n } = cur, parts = []; let groups;
    if (o.mode === 'ranges') { const specs = o.ranges.split(',').map(s => s.trim()).filter(Boolean); if (!specs.length) throw new Error('Enter the pages to extract, for example 1-3,5,8-10'); groups = o.merge ? [specs.flatMap(s => ptParseRange(s, n))] : specs.map(s => ptParseRange(s, n)); }
    else if (o.mode === 'every') { const k = Math.max(1, +o.n || 1); groups = []; for (let i = 0; i < n; i += k) groups.push(Array.from({ length: Math.min(k, n - i) }, (_, j) => i + j)); }
    else groups = Array.from({ length: n }, (_, i) => [i]);
    if (groups.length > 300) throw new Error('That would create more than 300 files. Choose a larger group size.');
    for (let g = 0; g < groups.length; g++) { const d = await L.PDFDocument.create(); (await d.copyPages(doc, groups[g])).forEach(p => d.addPage(p)); const a = groups[g][0] + 1, b = groups[g][groups[g].length - 1] + 1; parts.push({ blob: new Blob([await d.save()], { type: 'application/pdf' }), name: `${safe(stem(cur.name))}-${groups.length === 1 ? 'extract' : (a === b ? 'page-' + a : 'pages-' + a + '-' + b)}.pdf`, note: groups[g].length + ' page(s)' }); await tick(); }
    out.show(parts, `${parts.length} file(s) created`);
  }) }, 'Split PDF');
  function ui() { body.replaceChildren(ptField('Split mode', ptSel([['ranges', 'Extract page ranges'], ['every', 'Every N pages'], ['single', 'Every page as its own file']], o.mode, v => { o.mode = v; ui(); })), o.mode === 'ranges' ? h('div', null, ptField('Pages (for example 1-3,5,8-10)', h('input', { type: 'text', value: o.ranges, placeholder: '1-3,5', oninput: e => { o.ranges = e.target.value; } })), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o.merge, onchange: e => { o.merge = e.target.checked; } }), 'Put all ranges into one file instead of one file per range')) : null, o.mode === 'every' ? ptField('Pages per file', h('input', { type: 'number', min: 1, value: o.n, oninput: e => { o.n = e.target.value; } })) : null); }
  ui(); const drop = ptDrop({}, async fs => { try { const l = await ptLoad(fs[0]); cur = { ...l, name: fs[0].name }; info.textContent = `${fs[0].name} - ${l.n} pages - ${fmtBytes(fs[0].size)}`; go.disabled = false; out.hide(); } catch (e) { toast(ptErr(e)); } });
  app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, h('div', { class: 'actions' }, go), st, out.box), ptSide(body, ptNote('Several files are offered as individual downloads and as one ZIP.'))));
};

/* ===== Page grid tools: rotate, organize, remove, extract ===== */
function ptGrid(tool, kind) {
  state.tool = null; let cur = null, js = null, pages = []; const thumbs = {}, out = ptOut(), st = ptStatus(), info = ptInfo(), grid = h('div', { class: 'pt-grid' }), tb = h('div', { class: 'chips' }), range = h('input', { type: 'text', placeholder: 'For example 1-3,7', 'aria-label': 'Pages' });
  const sel = new Set(); let keepOrder = false, token = 0;
  const labelOf = { rotate: 'Save rotated PDF', organize: 'Save organized PDF', remove: 'Remove marked pages', extract: 'Extract selected pages' }[kind];
  async function thumbOf(i) { if (thumbs[i]) return thumbs[i]; try { const pg = await js.getPage(i + 1), vp = pg.getViewport({ scale: 1 }); thumbs[i] = await ptRender(pg, 150 / Math.max(vp.width, vp.height)); } catch (e) { thumbs[i] = document.createElement('canvas'); } return thumbs[i]; }
  async function fill() { const my = ++token; for (const cell of [...grid.querySelectorAll('.pt-cell[data-src]')]) { if (my !== token) return; const i = +cell.dataset.src, c = await thumbOf(i), cv = cell.querySelector('canvas'); if (cv && c.width) { cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); } } }
  const btn = (t, fn, l) => h('button', { class: 'btn sm', type: 'button', onclick: fn, 'aria-label': l || t }, t);
  function draw() {
    grid.replaceChildren(...pages.map((p, i) => {
      const cv = h('canvas', { class: 'pt-cv', style: `transform:rotate(${p.rot}deg)` }), marked = kind === 'remove' ? sel.has(i) : kind === 'extract' ? sel.has(i) : false;
      const cell = h('div', Object.assign({ class: 'pt-cell' + (marked ? ' on ' + kind : '') }, p.blank ? {} : { 'data-src': String(p.src) }),
        h('button', { class: 'pt-pg', type: 'button', 'aria-pressed': String(marked), 'aria-label': `Page ${i + 1}` + (kind === 'remove' || kind === 'extract' ? (marked ? ', selected' : ', not selected') : ''), onclick: () => { if (kind === 'remove' || kind === 'extract') { sel.has(i) ? sel.delete(i) : sel.add(i); syncRange(); draw(); } } }, h('div', { class: 'pt-th' }, p.blank ? h('span', { class: 'muted' }, 'Blank') : cv), h('span', { class: 'pt-n' }, i + 1 + (marked ? (kind === 'remove' ? ' ✕' : ' ✓') : ''))),
        h('div', { class: 'pt-acts' }, ...(kind === 'rotate' || kind === 'organize' ? [btn('↻', () => { p.rot = (p.rot + 90) % 360; draw(); }, `Rotate page ${i + 1} clockwise`)] : []), ...(kind === 'organize' ? [btn('←', () => { if (i > 0) { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; draw(); } }, `Move page ${i + 1} left`), btn('→', () => { if (i < pages.length - 1) { [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; draw(); } }, `Move page ${i + 1} right`), btn('⎘', () => { pages.splice(i + 1, 0, { ...p }); draw(); }, `Duplicate page ${i + 1}`), btn('✕', () => { if (pages.length > 1) { pages.splice(i, 1); draw(); } else toast('A PDF needs at least one page'); }, `Delete page ${i + 1}`)] : [])));
      if (!p.blank && p.rot) cell.style.setProperty('--r', p.rot); return cell;
    }));
    fill();
  }
  function syncRange() { const a = [...sel].sort((x, y) => x - y).map(x => x + 1); range.value = a.join(','); }
  range.addEventListener('input', () => { try { sel.clear(); ptParseRange(range.value, pages.length).forEach(i => sel.add(i)); st.textContent = ''; draw(); } catch (e) { st.textContent = e.message; st.style.color = 'var(--err)'; } });
  function toolbar() {
    tb.replaceChildren(...(kind === 'rotate' ? [['Rotate all ↻', () => { pages.forEach(p => { p.rot = (p.rot + 90) % 360; }); draw(); }], ['Rotate all ↺', () => { pages.forEach(p => { p.rot = (p.rot + 270) % 360; }); draw(); }], ['Odd pages ↻', () => { pages.forEach((p, i) => { if (i % 2 === 0) p.rot = (p.rot + 90) % 360; }); draw(); }], ['Even pages ↻', () => { pages.forEach((p, i) => { if (i % 2 === 1) p.rot = (p.rot + 90) % 360; }); draw(); }], ['Reset', () => { pages.forEach(p => { p.rot = 0; }); draw(); }]] : kind === 'organize' ? [['Add blank page at end', () => { pages.push({ blank: true, rot: 0 }); draw(); }], ['Reverse order', () => { pages.reverse(); draw(); }], ['Reset', () => { load(cur.file, true); }]] : [['Select all', () => { pages.forEach((_, i) => sel.add(i)); syncRange(); draw(); }], ['Select none', () => { sel.clear(); syncRange(); draw(); }], ['Invert', () => { pages.forEach((_, i) => sel.has(i) ? sel.delete(i) : sel.add(i)); syncRange(); draw(); }]]).map(([t, f]) => h('button', { class: 'chip', type: 'button', onclick: f }, t)));
  }
  const go = h('button', { class: 'btn pri', type: 'button', disabled: true, onclick: () => ptRun(go, st, async () => {
    const { L, doc } = cur; let order = pages.map((p, i) => ({ ...p, i }));
    if (kind === 'remove') { if (sel.size >= pages.length) throw new Error('You cannot remove every page'); if (!sel.size) throw new Error('Click the pages you want to remove'); order = order.filter(p => !sel.has(p.i)); }
    if (kind === 'extract') { if (!sel.size) throw new Error('Click the pages you want to keep'); order = keepOrder ? [...ptParseRange(range.value, pages.length)].map(i => order[i]) : order.filter(p => sel.has(p.i)); }
    const d = await L.PDFDocument.create(), real = order.filter(p => !p.blank), copied = await d.copyPages(doc, [...new Set(real.map(p => p.src))]), map = new Map([...new Set(real.map(p => p.src))].map((s, k) => [s, k])); let first = null;
    for (const p of order) { let page; if (p.blank) { const sz = first ? first.getSize() : { width: 595, height: 842 }; page = d.addPage([sz.width, sz.height]); } else { const src = doc.getPage(p.src); const [cp] = await d.copyPages(doc, [p.src]); page = d.addPage(cp); page.setRotation(L.degrees((src.getRotation().angle + p.rot) % 360)); } if (!first) first = page; await tick(); }
    const blob = new Blob([await d.save()], { type: 'application/pdf' }); out.show([{ blob, name: ptName(cur.file, { rotate: '-rotated', organize: '-organized', remove: '-pages-removed', extract: '-extracted' }[kind]), note: order.length + ' pages' }]);
  }) }, labelOf);
  async function load(file, again) { try { const l = again ? cur : await ptLoad(file); if (!again) { cur = { ...l, file }; js = await ptJs(l.bytes); Object.keys(thumbs).forEach(k => delete thumbs[k]); } pages = Array.from({ length: cur.n }, (_, i) => ({ src: i, rot: 0 })); sel.clear(); range.value = ''; info.textContent = `${cur.file.name} - ${cur.n} pages`; go.disabled = false; out.hide(); toolbar(); draw(); } catch (e) { toast(ptErr(e)); } }
  const drop = ptDrop({}, fs => load(fs[0]));
  const extra = kind === 'extract' ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', onchange: e => { keepOrder = e.target.checked; } }), 'Use the order I typed in the Pages box') : null;
  app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, tb, grid, h('div', { class: 'actions' }, go), st, out.box), ptSide(kind === 'remove' || kind === 'extract' ? ptField('Pages', range) : null, extra, ptNote({ rotate: 'Use the ↻ button on a page or the buttons above. Existing page rotation is respected.', organize: 'Use the arrow buttons to move, ⎘ to duplicate, ✕ to delete and ↻ to rotate a page.', remove: 'Click pages to mark them for removal, or type page numbers. Marked pages show a ✕.', extract: 'Click pages to keep, or type page numbers. Selected pages show a ✓.' }[kind] + ' Thumbnails are drawn in your browser.'))));
  cleanup = () => { if (js && js.destroy) js.destroy(); };
}
EXTRA_VIEWS.pdfrotate = t => ptGrid(t, 'rotate'); EXTRA_VIEWS.pdforganize = t => ptGrid(t, 'organize'); EXTRA_VIEWS.pdfremove = t => ptGrid(t, 'remove'); EXTRA_VIEWS.pdfextract = t => ptGrid(t, 'extract');

/* ===== Crop ===== */
EXTRA_VIEWS.pdfcrop = tool => {
  state.tool = null; let cur = null, pw = 0, ph = 0; const o = { t: 10, r: 10, b: 10, l: 10, unit: 'mm', perm: false, range: '' }, out = ptOut(), st = ptStatus(), info = ptInfo(), stage = h('div', { class: 'pt-crop', hidden: true }), body = h('div');
  const px = v => o.unit === 'mm' ? v * PT_MM : v / 100 * 1; /* % handled per axis */
  const marginPt = () => { const m = o.unit === 'mm' ? [o.t * PT_MM, o.r * PT_MM, o.b * PT_MM, o.l * PT_MM] : [o.t / 100 * ph, o.r / 100 * pw, o.b / 100 * ph, o.l / 100 * pw]; return m; };
  function overlay() { if (!pw) return; const m = marginPt(), cv = stage.querySelector('canvas'); const s = cv.clientWidth / pw || 1; const box = stage.querySelector('.pt-keep'); box.style.cssText = `left:${m[3] * s}px;top:${m[0] * s}px;right:${m[1] * s}px;bottom:${m[2] * s}px`; }
  function ui() { body.replaceChildren(ptField('Unit', ptSel([['mm', 'Millimetres'], ['%', 'Percent of page']], o.unit, v => { o.unit = v; ui(); overlay(); })), h('div', { class: 'row2' }, ...[['t', 'Top'], ['b', 'Bottom'], ['l', 'Left'], ['r', 'Right']].map(([k, l]) => ptField(l + ' (' + o.unit + ')', h('input', { type: 'number', min: 0, step: o.unit === 'mm' ? 1 : .5, value: o[k], oninput: e => { o[k] = Math.max(0, +e.target.value || 0); overlay(); } })))), ptField('Pages (empty = all)', h('input', { type: 'text', placeholder: '1-3,5', value: o.range, oninput: e => { o.range = e.target.value; } })), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o.perm, onchange: e => { o.perm = e.target.checked; } }), 'Make the crop permanent (also shrink the page size)')); }
  const go = h('button', { class: 'btn pri', type: 'button', disabled: true, onclick: () => ptRun(go, st, async () => {
    const { L, doc, n } = cur, idx = o.range.trim() ? ptParseRange(o.range, n) : doc.getPageIndices(), m0 = marginPt();
    idx.forEach(i => { const p = doc.getPage(i), cb = p.getCropBox(), sx = cb.width / pw, sy = cb.height / ph, m = [m0[0] * sy, m0[1] * sx, m0[2] * sy, m0[3] * sx], w = cb.width - m[1] - m[3], hh = cb.height - m[0] - m[2]; if (w < 10 || hh < 10) throw new Error(`Page ${i + 1}: the margins leave no page area`); p.setCropBox(cb.x + m[3], cb.y + m[2], w, hh); if (o.perm) p.setMediaBox(cb.x + m[3], cb.y + m[2], w, hh); });
    out.show([{ blob: new Blob([await doc.save()], { type: 'application/pdf' }), name: ptName(cur.file, '-cropped'), note: idx.length + ' page(s) cropped' }]);
  }) }, 'Crop PDF');
  const drop = ptDrop({}, async fs => { try { const l = await ptLoad(fs[0]); cur = { ...l, file: fs[0] }; const p0 = l.doc.getPage(0), cb = p0.getCropBox(); pw = cb.width; ph = cb.height; if (p0.getRotation().angle % 180) { [pw, ph] = [ph, pw]; } const js = await ptJs(l.bytes), pg = await js.getPage(1), vp = pg.getViewport({ scale: 1 }), c = await ptRender(pg, Math.min(2, 520 / vp.width)); stage.replaceChildren(c, h('div', { class: 'pt-keep' })); stage.hidden = false; info.textContent = `${fs[0].name} - ${l.n} pages. Preview of page 1: the dimmed border is removed.`; go.disabled = false; out.hide(); requestAnimationFrame(overlay); } catch (e) { toast(ptErr(e)); } });
  ui(); app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, stage, h('div', { class: 'actions' }, go), st, out.box), ptSide(body, ptNote('Cropping hides the outer area. Without the permanent option the original content is still inside the file; with it the page itself becomes smaller.'))));
};

/* ===== Resize ===== */
const PT_SIZES = { a3: ['A3', 297, 420], a4: ['A4', 210, 297], a5: ['A5', 148, 210], letter: ['Letter', 215.9, 279.4], legal: ['Legal', 215.9, 355.6], tabloid: ['Tabloid', 279.4, 431.8], custom: ['Custom', 210, 297] };
EXTRA_VIEWS.pdfresize = tool => {
  state.tool = null; let cur = null; const o = { size: 'a4', w: 210, h: 297, mode: 'fit', pct: 100 }, out = ptOut(), st = ptStatus(), info = ptInfo(), body = h('div');
  function ui() { body.replaceChildren(ptField('Page size', ptSel(Object.entries(PT_SIZES).map(([k, v]) => [k, v[0] + (k === 'custom' ? '' : ` (${v[1]} x ${v[2]} mm)`)]), o.size, v => { o.size = v; if (v !== 'custom') { o.w = PT_SIZES[v][1]; o.h = PT_SIZES[v][2]; } ui(); })), o.size === 'custom' ? h('div', { class: 'row2' }, ptField('Width (mm)', h('input', { type: 'number', min: 20, value: o.w, oninput: e => { o.w = +e.target.value; } })), ptField('Height (mm)', h('input', { type: 'number', min: 20, value: o.h, oninput: e => { o.h = +e.target.value; } }))) : null, ptField('Content', ptSel([['fit', 'Fit inside the page (keep proportions)'], ['stretch', 'Stretch to the page'], ['pct', 'Scale by percentage']], o.mode, v => { o.mode = v; ui(); })), o.mode === 'pct' ? ptField('Scale (%)', h('input', { type: 'number', min: 5, max: 500, value: o.pct, oninput: e => { o.pct = +e.target.value; } })) : null, h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!o.auto, onchange: e => { o.auto = e.target.checked; } }), 'Swap width and height for landscape pages')); }
  const go = h('button', { class: 'btn pri', type: 'button', disabled: true, onclick: () => ptRun(go, st, async () => {
    const { L, doc, n } = cur, d = await L.PDFDocument.create(), emb = await d.embedPdf(doc, doc.getPageIndices());
    for (let i = 0; i < n; i++) { let W = o.w * PT_MM, H = o.h * PT_MM; const src = doc.getPage(i), cb = src.getCropBox(); let sw = cb.width, sh = cb.height; const rot = src.getRotation().angle % 180; if (rot) [sw, sh] = [sh, sw]; if (o.auto && sw > sh !== W > H) [W, H] = [H, W]; const page = d.addPage([W, H]), e = emb[i]; let dw, dh; if (o.mode === 'stretch') { dw = W; dh = H; } else { const k = o.mode === 'pct' ? o.pct / 100 : Math.min(W / sw, H / sh); dw = sw * k; dh = sh * k; }
      if (rot) { page.drawPage(e, { x: (W + dh) / 2, y: (H - dw) / 2, width: dw, height: dh, rotate: L.degrees(90) }); } else page.drawPage(e, { x: (W - dw) / 2, y: (H - dh) / 2, width: dw, height: dh }); await tick(); }
    out.show([{ blob: new Blob([await d.save()], { type: 'application/pdf' }), name: ptName(cur.file, '-resized'), note: n + ' pages' }]);
  }) }, 'Resize PDF');
  ui(); const drop = ptDrop({}, async fs => { try { cur = { ...(await ptLoad(fs[0])), file: fs[0] }; info.textContent = `${fs[0].name} - ${cur.n} pages`; go.disabled = false; out.hide(); } catch (e) { toast(ptErr(e)); } });
  app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, h('div', { class: 'actions' }, go), st, out.box), ptSide(body, ptNote('Pages are redrawn onto new pages of the chosen size. Text stays selectable.'))));
};

/* ===== rasterise helper (flatten / protect / unlock / compress) ===== */
async function ptRaster(js, o, opts = {}) {
  await ensure('jspdf'); const { jsPDF } = window.jspdf; let pdf = null;
  for (let i = 1; i <= js.numPages; i++) {
    const pg = await js.getPage(i), vp = pg.getViewport({ scale: 1 }), c = await ptRender(pg, o.dpi / 72), w = vp.width, hh = vp.height, orient = w > hh ? 'l' : 'p';
    const cfg = { unit: 'pt', format: [w, hh], orientation: orient, compress: true, ...(opts.encryption ? { encryption: opts.encryption } : {}) };
    if (!pdf) pdf = new jsPDF(cfg); else pdf.addPage([w, hh], orient);
    const cc = document.createElement('canvas'); cc.width = c.width; cc.height = c.height; const x = cc.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cc.width, cc.height); x.drawImage(c, 0, 0);
    pdf.addImage(cc.toDataURL('image/jpeg', o.q / 100), 'JPEG', 0, 0, w, hh, undefined, 'FAST'); opts.progress && opts.progress(i, js.numPages); await tick();
  }
  return pdf.output('blob');
}
function ptSingle(tool, build, sideEls, btnLabel, hint) {
  state.tool = null; let cur = null; const out = ptOut(), st = ptStatus(), info = ptInfo();
  const go = h('button', { class: 'btn pri', type: 'button', disabled: true, onclick: () => ptRun(go, st, () => build(cur, out, st)) }, btnLabel);
  const drop = ptDrop({}, async fs => { try { const bytes = await ptBytes(fs[0]); cur = { file: fs[0], bytes }; let n = '?'; try { const L = await ptLib(); n = (await L.PDFDocument.load(bytes)).getPageCount(); cur.n = n; } catch (e) { try { const js = await ptJs(bytes); n = js.numPages; cur.n = n; } catch (e2) { /* may need a password */ } } info.textContent = `${fs[0].name} - ${n} pages - ${fmtBytes(fs[0].size)}`; go.disabled = false; out.hide(); } catch (e) { toast(ptErr(e)); } });
  app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, h('div', { class: 'actions' }, go), st, out.box), ptSide(...sideEls, ptNote(hint))));
}
const ptRasterOpts = o => [ptField('Resolution', ptSel([[72, '72 dpi (smallest)'], [96, '96 dpi'], [120, '120 dpi'], [150, '150 dpi (sharp on screen)'], [200, '200 dpi']], o.dpi, v => { o.dpi = +v; })), (() => { const out = h('output', null, o.q + '%'); return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'JPEG quality', out), h('input', { type: 'range', min: 20, max: 95, value: o.q, oninput: e => { o.q = +e.target.value; out.textContent = o.q + '%'; } })); })()];

/* ===== Flatten ===== */
EXTRA_VIEWS.pdfflatten = tool => {
  const o = { dpi: 150, q: 85, raster: false }, rb = h('div');
  const rs = () => rb.replaceChildren(...(o.raster ? ptRasterOpts(o) : []));
  ptSingle(tool, async (cur, out, st) => {
    if (o.raster) { const js = await ptJs(cur.bytes), blob = await ptRaster(js, o, { progress: (i, n) => { st.textContent = `Rendering page ${i} of ${n}…`; } }); out.show([{ blob, name: ptName(cur.file, '-flattened'), note: 'pages are now images' }]); return; }
    const L = await ptLib(), doc = await L.PDFDocument.load(cur.bytes); const form = doc.getForm(), nf = form.getFields().length; form.flatten(); out.show([{ blob: new Blob([await doc.save()], { type: 'application/pdf' }), name: ptName(cur.file, '-flattened'), note: nf ? nf + ' form field(s) flattened' : 'no form fields found' }]);
  }, [h('label', { class: 'chk' }, h('input', { type: 'checkbox', onchange: e => { o.raster = e.target.checked; rs(); } }), 'Also flatten annotations by turning every page into an image'), rb], 'Flatten PDF', 'Form fields are merged into the page content and stay selectable. Turning pages into images flattens everything, including comments and stamps, but text can no longer be selected.');
};

/* ===== Protect ===== */
EXTRA_VIEWS.pdfprotect = tool => {
  const o = { user: '', owner: '', print: true, copy: false, modify: false, dpi: 150, q: 85 };
  ptSingle(tool, async (cur, out, st) => {
    if (!o.user && !o.owner) throw new Error('Enter an open password, an owner password or both');
    const js = await ptJs(cur.bytes), perms = [o.print && 'print', o.copy && 'copy', o.modify && 'modify'].filter(Boolean), blob = await ptRaster(js, o, { encryption: { userPassword: o.user, ownerPassword: o.owner || o.user + '-owner', userPermissions: perms }, progress: (i, n) => { st.textContent = `Encrypting page ${i} of ${n}…`; } });
    out.show([{ blob, name: ptName(cur.file, '-protected'), note: o.user ? 'password required to open' : 'restrictions only' }]);
  }, [ptField('Password to open the file', h('input', { type: 'password', autocomplete: 'new-password', oninput: e => { o.user = e.target.value; } })), ptField('Owner password (controls permissions)', h('input', { type: 'password', autocomplete: 'new-password', oninput: e => { o.owner = e.target.value; } })), h('div', { class: 'lbl' }, 'Allow'), ...[['print', 'Printing'], ['copy', 'Copying text and images'], ['modify', 'Editing']].map(([k, l]) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o[k], onchange: e => { o[k] = e.target.checked; } }), l)), ...ptRasterOpts(o)], 'Protect PDF', 'Important: to apply real encryption in the browser, each page is rebuilt as an image, so text is no longer selectable and the file may be larger. Keep your password safe; it cannot be recovered.');
};

/* ===== Unlock ===== */
EXTRA_VIEWS.pdfunlock = tool => {
  const o = { pw: '', dpi: 150, q: 90 };
  ptSingle(tool, async (cur, out, st) => {
    let js; try { js = await ptJs(cur.bytes, o.pw || undefined); } catch (e) { if (e && e.name === 'PasswordException') throw new Error(o.pw ? 'That password is wrong.' : 'This PDF needs a password to open. Enter it and try again.'); throw e; }
    const blob = await ptRaster(js, o, { progress: (i, n) => { st.textContent = `Rebuilding page ${i} of ${n}…`; } }); out.show([{ blob, name: ptName(cur.file, '-unlocked'), note: 'no password or restrictions' }]);
  }, [ptField('Password (leave empty if the file only has restrictions)', h('input', { type: 'password', autocomplete: 'off', oninput: e => { o.pw = e.target.value; } })), ...ptRasterOpts(o)], 'Unlock PDF', 'Only unlock files you own or are allowed to modify. The unlocked copy is rebuilt from page images, so it has no password or printing/copying limits, but its text is not selectable.');
};

/* ===== Extract images ===== */
EXTRA_VIEWS.pdfimages = tool => {
  state.tool = null; const o = { min: 32, fmt: 'png' }, found = [], grid = h('div', { class: 'pt-grid' }), st = ptStatus(), info = ptInfo(), out = ptOut();
  const toCanvas = img => { const w = img.width, hh = img.height, c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); if (img.bitmap) { x.drawImage(img.bitmap, 0, 0); return c; } const id = x.createImageData(w, hh), d = img.data, n = w * hh; if (!d) return null; if (d.length === n * 4) id.data.set(d); else if (d.length === n * 3) for (let i = 0, j = 0; i < n; i++, j += 3) { id.data[i * 4] = d[j]; id.data[i * 4 + 1] = d[j + 1]; id.data[i * 4 + 2] = d[j + 2]; id.data[i * 4 + 3] = 255; } else if (d.length === n) for (let i = 0; i < n; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = d[i]; id.data[i * 4 + 3] = 255; } else { const rb = Math.ceil(w / 8); if (d.length >= rb * hh) { for (let y = 0; y < hh; y++) for (let xx = 0; xx < w; xx++) { const v = (d[y * rb + (xx >> 3)] >> (7 - (xx & 7))) & 1 ? 255 : 0, i = (y * w + xx) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } } else return null; } x.putImageData(id, 0, 0); return c; };
  function show() { grid.replaceChildren(...found.map((f, i) => h('div', { class: 'pt-cell' + (f.on ? ' on extract' : '') }, h('button', { class: 'pt-pg', type: 'button', 'aria-pressed': String(f.on), 'aria-label': `Image ${i + 1} from page ${f.page}, ${f.c.width} by ${f.c.height}`, onclick: () => { f.on = !f.on; show(); } }, h('div', { class: 'pt-th' }, (() => { const c = document.createElement('canvas'); c.width = f.c.width; c.height = f.c.height; c.className = 'pt-cv'; c.getContext('2d').drawImage(f.c, 0, 0); return c; })()), h('span', { class: 'pt-n' }, `p${f.page} - ${f.c.width}x${f.c.height}${f.on ? ' ✓' : ''}`))))); }
  const save = async all => { const sel = found.filter(f => f.on); if (!sel.length) return toast('Select at least one image'); try { await ensure('jszip'); const items = []; for (const f of sel) items.push({ blob: await canvasBlob(f.c, o.fmt === 'jpg' ? 'image/jpeg' : 'image/png', .92), name: `page${f.page}-image${f.k}.${o.fmt}` }); if (items.length === 1) downloadBlob(items[0].blob, items[0].name); else { const z = new window.JSZip(); items.forEach(i => z.file(i.name, i.blob)); downloadBlob(await z.generateAsync({ type: 'blob' }), 'pdf-images.zip'); } } catch (e) { toast(e.message); } };
  const drop = ptDrop({}, async fs => { found.length = 0; grid.replaceChildren(); st.textContent = 'Scanning…'; st.style.color = ''; try { const js = await ptJs(await ptBytes(fs[0])), OPS = window.pdfjsLib.OPS; let k = 0; for (let p = 1; p <= js.numPages; p++) { const pg = await js.getPage(p), ops = await pg.getOperatorList(); for (let i = 0; i < ops.fnArray.length; i++) { const f = ops.fnArray[i]; let img = null; if (f === OPS.paintImageXObject || f === OPS.paintJpegXObject) { const id = ops.argsArray[i][0]; try { img = await new Promise(res => { const t = setTimeout(() => res(null), 3000); try { (String(id).startsWith('g_') ? pg.commonObjs : pg.objs).get(id, v => { clearTimeout(t); res(v); }); } catch (e) { clearTimeout(t); res(null); } }); } catch (e) { img = null; } } else if (f === OPS.paintInlineImageXObject) img = ops.argsArray[i][0]; if (img && img.width >= o.min && img.height >= o.min) { const c = toCanvas(img); if (c) found.push({ c, page: p, k: ++k, on: true }); } } st.textContent = `Scanning page ${p} of ${js.numPages}…`; await tick(); } st.textContent = ''; info.textContent = found.length ? `${found.length} image(s) found in ${fs[0].name}. Click an image to include or exclude it.` : `No embedded images of at least ${o.min}px were found. Vector graphics and text are not images; a scanned page appears as one large image.`; show(); } catch (e) { st.textContent = ptErr(e); st.style.color = 'var(--err)'; } });
  app.replaceChildren(...ptCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, info, grid, h('div', { class: 'actions' }, h('button', { class: 'btn pri', type: 'button', onclick: () => save() }, 'Download selected'), h('button', { class: 'btn', type: 'button', onclick: () => { const on = !found.every(f => f.on); found.forEach(f => { f.on = on; }); show(); } }, 'Toggle all')), st, out.box), ptSide(ptField('Save as', ptSel([['png', 'PNG'], ['jpg', 'JPG']], o.fmt, v => { o.fmt = v; })), ptField('Ignore images smaller than (px)', h('input', { type: 'number', min: 1, value: o.min, oninput: e => { o.min = +e.target.value || 1; } })), ptNote('Change the size filter before opening a PDF. Images are decoded in your browser and saved as shown in the PDF; very small icons and masks are skipped by default.'))));
};

/* ===== Compress ===== */
EXTRA_VIEWS.pdfcompress = tool => {
  const o = { mode: 'strong', dpi: 100, q: 70, meta: true }, body = h('div');
  const ui = () => body.replaceChildren(ptField('Method', ptSel([['strong', 'Strong - re-render pages as images'], ['light', 'Light - lossless re-save']], o.mode, v => { o.mode = v; ui(); })), ...(o.mode === 'strong' ? ptRasterOpts(o) : [h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o.meta, onchange: e => { o.meta = e.target.checked; } }), 'Remove title, author and other metadata')]));
  ui();
  ptSingle(tool, async (cur, out, st) => {
    let blob; if (o.mode === 'light') { const L = await ptLib(), d = await L.PDFDocument.load(cur.bytes); if (o.meta) { d.setTitle(''); d.setAuthor(''); d.setSubject(''); d.setKeywords([]); d.setProducer(''); d.setCreator(''); } blob = new Blob([await d.save({ useObjectStreams: true })], { type: 'application/pdf' }); }
    else { const js = await ptJs(cur.bytes); blob = await ptRaster(js, o, { progress: (i, n) => { st.textContent = `Compressing page ${i} of ${n}…`; } }); }
    const pct = Math.round((1 - blob.size / cur.file.size) * 100);
    if (blob.size >= cur.file.size) out.show([{ blob: cur.file, name: cur.file.name, note: 'the result was not smaller (' + fmtBytes(blob.size) + '), so your original is offered. Try the other method or a lower resolution.' }], 'No saving'); else out.show([{ blob, name: ptName(cur.file, '-compressed'), note: `${fmtBytes(cur.file.size)} → ${fmtBytes(blob.size)} (${pct}% smaller)` }]);
  }, [body], 'Compress PDF', 'Strong gives the biggest reduction for scans and image-heavy files but makes text non-selectable. Light keeps everything and mostly helps files with unnecessary structure.');
};
