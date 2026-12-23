/* Converter Lab - App state, header/menu, router, converter page, queue and results */
'use strict';

/* ================= app state & UI ================= */
const state = { tool: null, items: [], opts: {}, outFmt: '', running: false, cancel: false, sig: '' };
let cleanup = null, pendingFiles = null, uid = 0;
const app = $('#app');
const validOuts = it => state.tool.outs.filter(o => route(it.ext, o, it.anim));
const pickOut = it => { const v = validOuts(it); return v.includes(state.outFmt) ? state.outFmt : v[0] || ''; };
const toolsOf = c => TOOLS.filter(t => t.cat === c);
const mediaAliasHref = a => toolHref(a.toolId) + '?from=' + encodeURIComponent(a.from) + '&to=' + encodeURIComponent(a.to);
function setupHeader() {
  const top = $('#top'), btns = [...top.querySelectorAll('.nav-btn')]; let open = null;
  for (const link of document.querySelectorAll('.foot a[href="/tools/"], .mega-foot a[href="/tools/"]')) {
    const label = link.textContent.trim();
    if (!label.startsWith('All tools tools')) continue;
    const strong = link.querySelector('strong');
    if (strong) strong.textContent = 'All tools';
    else link.textContent = 'All tools' + label.slice('All tools tools'.length);
  }
  const unitGroup = MENU.find(menu => menu.id === 'convert').groups.find(group => group.main === 'unit-converter');
  const unitHeading = [...top.querySelectorAll('.mhead')].find(link => link.getAttribute('href').endsWith('/unit-converter/'));
  if (unitHeading && unitGroup.shortcuts) {
    for (const shortcut of unitGroup.shortcuts) {
      const params = new URLSearchParams({ category: shortcut.category, from: shortcut.from, to: shortcut.to });
      unitHeading.parentElement.append(h('a', { class: 'tl', href: toolHref('unit-converter') + '?' + params }, shortcut.name));
    }
  }
  const utility = MENU.find(menu => menu.id === 'tools').groups.find(group => group.name === 'Utility');
  const utilityMenu = [...top.querySelectorAll('#mega-tools .mcol')].find(col => col.querySelector('.mhead') && col.querySelector('.mhead').textContent.trim() === 'Utility');
  const utilityHub = [...document.querySelectorAll('.hubgrp')].find(group => group.querySelector('h2') && group.querySelector('h2').textContent.trim() === 'Utility');
  const addUtilityLink = (list, id, withDescription) => {
    const tool = TOOLS.find(item => item.id === id);
    if (!tool) return;
    const href = toolHref(id), pathname = new URL(href, location.href).pathname;
    const existing = [...list.querySelectorAll('a')].find(link => new URL(link.href, location.href).pathname === pathname);
    if (existing) { existing.textContent = tool.name; return; }
    const link = h('a', { class: withDescription ? '' : 'tl', href }, tool.name);
    list.append(withDescription ? h('li', null, link, ' ', h('span', null, tool.desc)) : link);
  };
  if (utilityMenu) utility.items.forEach(id => addUtilityLink(utilityMenu, id, false));
  if (utilityHub) {
    const list = utilityHub.querySelector('ul');
    utility.items.forEach(id => addUtilityLink(list, id, true));
  }
  const close = () => { open = null; btns.forEach(b => { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); }); top.querySelectorAll('.mega').forEach(m => { m.hidden = true; }); };
  const show = id => { close(); const b = btns.find(x => x.dataset.menu === id), m = $('#mega-' + id); if (!b || !m) return; open = id; b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); m.hidden = false; };
  const focusFirst = id => { const m = $('#mega-' + id), a = m && m.querySelector('a[href]'); if (a) a.focus(); };
  btns.forEach(b => { b.addEventListener('click', e => { if (open === b.dataset.menu) close(); else { show(b.dataset.menu); if (e.detail === 0) focusFirst(b.dataset.menu); } }); b.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); show(b.dataset.menu); focusFirst(b.dataset.menu); } }); b.addEventListener('mouseenter', () => { if (innerWidth > 900 && matchMedia('(hover:hover)').matches) show(b.dataset.menu); }); });
  top.addEventListener('mouseleave', () => { if (matchMedia('(hover:hover)').matches) close(); });
  document.addEventListener('click', e => { if (!e.target.closest('#top')) close(); });
  const tg = $('#navToggle');
  if (tg) {
    const setMenu = (o, fromPop) => { top.classList.toggle('navopen', o); document.body.classList.toggle('menu-open', o); tg.setAttribute('aria-expanded', o ? 'true' : 'false'); if (!o) top.querySelectorAll('.mega').forEach(m => { m.hidden = true; }); if (!fromPop) { try { if (o) history.pushState({ menu: 1 }, ''); else if (history.state && history.state.menu) history.back(); } catch (e) { /* ignore */ } } };
    tg.addEventListener('click', () => setMenu(!top.classList.contains('navopen')));
    window.addEventListener('popstate', () => { if (top.classList.contains('navopen')) setMenu(false, true); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('navopen')) setMenu(false); });
    window.addEventListener('resize', () => { if (innerWidth > 900 && top.classList.contains('navopen')) setMenu(false); });
  }
  const q = $('#q'), sug = $('#sug');
  /* Escape closes the open menu and hands focus back to the button that opened it */
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const was = open && btns.find(x => x.dataset.menu === open); close(); sug.hidden = true; if (was) was.focus(); } });
  /* Tabbing out of the header closes any open menu */
  top.addEventListener('focusout', e => { if (open && e.relatedTarget && !top.contains(e.relatedTarget)) close(); });
  window.addEventListener('hashchange', close);
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase(); if (!s) { sug.hidden = true; return; }
    const SYN = { reduce: 'compress', shrink: 'compress', smaller: 'compress', photo: 'image', picture: 'image', pic: 'image', movie: 'video', film: 'video', song: 'audio', music: 'audio', combine: 'merge', join: 'merge', whatsapp: 'compress', jpeg: 'jpg' };
    const words = s.split(/\s+/).filter(Boolean).map(w => SYN[w] || w);
    const hay = t => (t.name + ' ' + t.desc + ' ' + (t.keywords || []).join(' ') + ' ' + (t.ins || []).join(' ') + ' ' + (t.outs || []).join(' ')).toLowerCase();
    const aliasHay = a => (a.name + ' ' + a.from + ' ' + a.to).toLowerCase();
    let aliases = MEDIA_SEARCH_ALIASES.filter(a => aliasHay(a).includes(s));
    if (!aliases.length) aliases = MEDIA_SEARCH_ALIASES.filter(a => { const x = aliasHay(a); return words.every(w => x.includes(w)); });
    let tools = TOOLS.filter(t => hay(t).includes(s));
    if (!tools.length) tools = TOOLS.filter(t => { const x = hay(t); return words.every(w => x.includes(w)); });
    const links = [...aliases.map(a => ({ name: a.name, href: mediaAliasHref(a) })), ...tools.map(t => ({ name: t.name, href: toolHref(t.id) }))];
    const seen = new Set();
    const results = links.filter(x => { const key = x.name.toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 8);
    const POP = ['unit-converter', 'image-converter', 'image-compressor', 'pdf-merge', 'video-converter'].map(id => TOOLS.find(t => t.id === id)).filter(Boolean);
    sug.replaceChildren(...(results.length ? results.map(x => h('a', { href: x.href }, x.name)) : [h('div', { class: 'note', style: 'padding:8px' }, 'Nothing found for \u201c' + q.value.trim() + '\u201d. Popular tools:'), ...POP.map(t => h('a', { href: toolHref(t.id) }, t.name))])); sug.hidden = false;
  });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = sug.querySelector('a'); if (a) location.href = a.getAttribute('href'); } });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
  const th = $('#theme'); th.onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('oc-theme', n); } catch (e) { /* ignore */ } };
}
/* Every page is a real HTML file. Tool pages carry <body data-tool="id">; the home page can still host a tool via #/id (used after dropping a file there). */
const PAGE_TOOL = document.body.dataset.tool || '';
function router() {
  if (!app) return; /* info pages (about, privacy, blog...) have no tool area */
  if (cleanup) { cleanup(); cleanup = null; } dropHook = null; app.style.maxWidth = ''; clearQueue();
  const id = PAGE_TOOL || (location.hash.match(/^#\/?([\w-]+)/) || [])[1], hs = $('#homeStatic');
  let t = TOOLS.find(x => x.id === id);
  const params = new URLSearchParams(PAGE_QS);
  if (t && t.ins && t.outs && (params.has('from') || params.has('to'))) {
    const requestedFrom = (params.get('from') || '').toLowerCase(), requestedTo = (params.get('to') || '').toLowerCase();
    const from = nx(requestedFrom), to = nx(requestedTo);
    const inputFormats = t.ins.filter(x => nx(x) === from), outputFormat = t.outs.find(x => nx(x) === to);
    if (!params.has('from') || !params.has('to') || !inputFormats.length || !outputFormat || !route(from, to, t.anim)) {
      const error = new Error('Unsupported media conversion requested: ' + requestedFrom + ' to ' + requestedTo);
      console.error(error);
      if (hs) { hs.hidden = true; app.hidden = false; }
      app.replaceChildren(h('div', { class: 'card pad' }, h('p', null, 'That conversion is not supported by this tool.'), h('a', { href: toolHref(id) }, 'Open the standard converter')));
      return;
    }
    t = { ...t, name: `${requestedFrom.toUpperCase()} to ${requestedTo.toUpperCase()}`, desc: `Convert ${requestedFrom.toUpperCase()} files to ${requestedTo.toUpperCase()} in your browser.`, ins: inputFormats, outs: [outputFormat], def: outputFormat, searchAlias: { from: requestedFrom, to: requestedTo } };
  }
  if (!t) { if (hs) { hs.hidden = false; app.hidden = true; app.replaceChildren(); document.title = hs.dataset.title || document.title; } return; }
  if (hs) { hs.hidden = true; app.hidden = false; }
  window.scrollTo(0, 0); if (!PAGE_TOOL || (t.searchAlias && !window.__PAGE_QS)) document.title = t.name + ' - Converter Lab';
  if (PAGE_TOOL && t.searchAlias && !window.__PAGE_QS) {
    const heading = document.querySelector('.tt'), intro = document.querySelector('.lead'), crumb = document.querySelector('.crumbs li:last-child span');
    const meta = document.querySelector('meta[name="description"]'), guide = document.querySelector('article.seo');
    if (heading) heading.textContent = t.name;
    if (intro) intro.textContent = t.desc;
    if (crumb) crumb.textContent = t.name;
    if (meta) meta.content = t.desc;
    if (guide) guide.hidden = true;
  }
  const V = { unit: renderUnit, time: renderTime, zip: renderZip, flip: x => renderEditor(x, COLOR_CFG), resize: x => renderEditor(x, RESIZE_CFG), bgrm: x => renderEditor(x, BG_CFG), round: x => renderEditor(x, ROUND_CFG), crop: renderCropper, paint: renderPaint, ...EXTRA_VIEWS };
  if (t.view) { if (!V[t.view]) { app.replaceChildren(h('div', { class: 'card pad' }, 'This tool is not available in this build.')); return; } V[t.view](t); } else renderTool(t);
  if (params.has('catalogFrom') && params.has('catalogTo')) {
    app.prepend(h('div', { class: 'note' }, `The catalog lists ${params.get('catalogFrom')} to ${params.get('catalogTo')}, but this pair is not available as a direct preset yet. Choose from the formats supported by this converter.`));
  } else if (params.get('catalogType') === 'converter' && params.get('catalogName') && params.get('catalogName').toLowerCase() !== t.name.toLowerCase()) {
    app.prepend(h('div', { class: 'note' }, `Showing the available converter for ${params.get('catalogName')}. Choose a supported format to convert.`));
  }
  if (PAGE_TOOL) app.querySelectorAll(':scope > .crumb, :scope > h1.tt, :scope > .sub').forEach(n => n.remove()); /* the static page already shows the breadcrumb, h1 and intro */
}
function initHome() {
  const inp = $('#homeFile'), drop = $('#homeDrop'); if (!inp || !drop) return;
  inp.addEventListener('change', e => { smartDrop([...e.target.files]); e.target.value = ''; });
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
}
function smartDrop(files) {
  if (!files.length) return; const e = extOf(files[0].name), k = kindOf(nx(e));
  const id = { vid: 'video-converter', aud: 'audio-converter', img: e === 'gif' ? 'image-converter' : e === 'svg' ? 'svg-converter' : e === 'heic' || e === 'heif' ? 'heic-to-jpg' : 'image-converter', pdf: 'pdf-converter', doc: e === 'epub' ? 'ebook-converter' : 'document-converter', arc: 'archive-converter' }[k];
  if (!id) return toast('No converter found for .' + (e || 'unknown') + ' files'); pendingFiles = files; location.hash = '#/' + id;
}
function defaultOpts(t) { const o = {}; OPTS.forEach(s => { o[s.k] = s.def; }); return Object.assign(o, t && t.preset); }
function optCtx() {
  const t = state.tool, items = state.items, outs = new Set(items.length ? items.map(i => i.out).filter(Boolean) : [state.outFmt]), exts = new Set(items.map(i => i.ext));
  const kinds = new Set((items.length ? items.map(i => i.kind) : t.ins.map(e => t.anim ? 'anim' : kindOf(nx(e)))).filter(Boolean)), ko = [...outs].map(kindOf);
  return { tool: t, o: state.opts, outs, exts, kinds, n: items.length, vidOut: ko.includes('vid') || (outs.has('gif') && false) || outs.has('mp4') || outs.has('webm'), audOut: ko.includes('aud'), gifOut: outs.has('gif'), rasterSvg: outs.has('svg') && (exts.size === 0 || [...exts].some(e => e !== 'svg')) };
}
function renderOptions(force) {
  const box = $('#opts'); if (!box) return; const c = optCtx(), vis = OPTS.filter(s => s.show(c)), sig = vis.map(s => s.k).join(',');
  if (!force && sig === state.sig) return; state.sig = sig;
  box.replaceChildren(...vis.map(s => {
    const v = state.opts[s.k], set = x => { state.opts[s.k] = x; if (s.k === 'pageSize' || s.k === 'svgMode') renderOptions(); };
    if (s.t === 'range') { const out = h('output', null, s.fmt ? s.fmt(v) : v); return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, s.l, out), h('input', { type: 'range', min: s.min, max: s.max, value: v, oninput: e => { set(+e.target.value); out.textContent = s.fmt ? s.fmt(+e.target.value) : e.target.value; } })); }
    if (s.t === 'select') return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, s.l), h('select', { onchange: e => set(e.target.value) }, s.o.map(([val, lab]) => h('option', { value: val, selected: String(val) === String(v) }, lab))));
    if (s.t === 'check') return h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!v, onchange: e => set(e.target.checked) }), s.l);
    if (s.t === 'color') return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, s.l), h('input', { type: 'color', value: v, oninput: e => set(e.target.value) }));
    return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, s.l), h('input', { type: s.t === 'number' ? 'number' : 'text', placeholder: s.ph || '', value: v, oninput: e => set(e.target.value) }));
  }));
}
function renderTool(tool) {
  state.tool = tool; state.opts = defaultOpts(tool); state.outFmt = tool.def; state.sig = ''; const cat = CATS.find(c => c.id === tool.cat);
  const inp = h('input', { type: 'file', multiple: true, hidden: true, accept: acc(tool.ins), onchange: e => { addFiles([...e.target.files]); e.target.value = ''; } });
  const drop = h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, inp, h('b', null, 'Drop files here or click to browse'), h('small', null, 'Accepted: ' + tool.ins.join(', ') + '  -  you can also paste from the clipboard'));
  const outSel = h('select', { id: 'outSel', onchange: e => { state.outFmt = e.target.value; state.items.forEach(it => { if (it.status !== 'working' && !it.userOut) { const n = pickOut(it); if (n !== it.out) { it.out = n; resetItem(it); } } }); renderOptions(); refreshUI(); } }, tool.outs.map(o => h('option', { value: o, selected: o === tool.def }, o.toUpperCase())));
  const related = tool.searchAlias ? [
    ...MEDIA_SEARCH_ALIASES.filter(a => nx(a.from) === nx(tool.searchAlias.from) && nx(a.to) !== nx(tool.searchAlias.to)).slice(0, 5),
    ...MEDIA_SEARCH_ALIASES.filter(a => nx(a.to) === nx(tool.searchAlias.to) && nx(a.from) !== nx(tool.searchAlias.from)).slice(0, 3)
  ].map(a => h('a', { class: 'chip', href: mediaAliasHref(a) }, a.name)) : toolsOf(tool.cat).filter(t => t.id !== tool.id).slice(0, 8).map(t => h('a', { class: 'chip', href: toolHref(t.id) }, t.name));
  const side = h('aside', { class: 'card side' }, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Convert to'), outSel), h('div', { id: 'opts' }),
    h('div', { class: 'note' }, 'Runs entirely in your browser. Nothing is uploaded, and every library and the video/audio engine are bundled with this site, so no outside downloads are needed.'),
    h('div', { class: 'chips' }, related));
  const bar = h('div', { class: 'actions topbar' }, h('button', { class: 'btn pri', id: 'goBtn', onclick: runAll }, 'Convert'), h('button', { class: 'btn', id: 'stopBtn', hidden: true, onclick: stopAll }, 'Cancel'), h('button', { class: 'btn', id: 'zipBtn', onclick: downloadAll }, 'Download all'), h('button', { class: 'btn', id: 'clrBtn', onclick: () => { clearQueue(); refreshUI(); } }, 'Clear'), h('span', { class: 'note', id: 'summ' }));
  app.replaceChildren(h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / ', cat.name), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc), h('div', { class: 'ws' }, h('div', null, drop, bar, h('div', { id: 'queue', style: 'margin-top:14px' }), h('div', { id: 'results' })), side));
  renderOptions(true); refreshUI(); addLimitHint(tool); if (pendingFiles) { const f = pendingFiles; pendingFiles = null; addFiles(f); }
}
function addFiles(files) {
  const t = state.tool; if (!t || !t.ins) return;
  for (const f of files) {
    let ext = extOf(f.name); if (!ext && f.type) ext = (f.type.split('/')[1] || '').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    if (!t.ins.includes(ext)) { toast(`Skipped ${f.name}: .${ext || '?'} is not supported by ${t.name}`); continue; }
    if (state.items.some(i => i.file.name === f.name && i.file.size === f.size && i.file.lastModified === f.lastModified)) continue;
    const it = { id: ++uid, file: f, name: f.name, ext, anim: !!t.anim, kind: t.anim ? 'anim' : kindOf(nx(ext)), status: 'queued', progress: 0, results: [], userOut: false };
    it.out = pickOut(it); if (!it.out) { it.status = 'error'; it.error = 'No conversion available for .' + ext; }
    state.items.push(it); buildItemEl(it); $('#queue').append(it.el);
  }
  renderOptions(); refreshUI();
}
function extBadge(e) { return h('span', null, e); }
function buildItemEl(it) {
  const thumb = h('div', { class: 'thumb' }); if (it.kind === 'img' && !['heic', 'heif', 'ico'].includes(it.ext)) { const im = h('img', { alt: '' }); it.thumb = URL.createObjectURL(it.file); im.src = it.thumb; im.onerror = () => thumb.replaceChildren(extBadge(it.ext)); thumb.append(im); } else thumb.append(extBadge(it.ext));
  const r = it.refs = { name: h('div', { class: 'nm', title: it.name }, it.name), st: h('span', { class: 'st' }), fill: h('i'), bar: h('div', { class: 'pbar', hidden: true }), res: h('div', { class: 'res' }), out: h('select', { onchange: e => { it.out = e.target.value; it.userOut = true; resetItem(it); renderOptions(); refreshUI(); } }) };
  r.bar.append(r.fill);
  it.el = h('div', { class: 'card item' }, thumb, h('div', { style: 'min-width:0' }, r.name, h('div', { class: 'meta' }, fmtBytes(it.file.size), h('span', null, '->'), r.out, r.st), r.bar), h('div', null, h('button', { class: 'btn sm', title: 'Remove', onclick: () => removeItem(it) }, '\u2715')), r.res);
  updateItem(it);
}
function updateItem(it) {
  const r = it.refs, v = validOuts(it); r.out.replaceChildren(...v.map(o => h('option', { value: o, selected: o === it.out }, o.toUpperCase()))); r.out.disabled = it.status === 'working';
  const txt = { queued: 'Ready', working: it.msg || 'Working...', done: it.note || 'Done', error: it.error || 'Failed', merged: it.note || 'Merged' }[it.status]; r.st.className = 'st ' + it.status; r.st.textContent = txt; r.st.title = txt;
  r.bar.hidden = it.status !== 'working'; r.fill.style.width = Math.round((it.progress || 0) * 100) + '%'; r.res.replaceChildren();
  if (it.status === 'error' && it.out) r.res.append(h('div', null, h('button', { class: 'btn sm', onclick: () => { it.status = 'queued'; it.error = ''; updateItem(it); refreshUI(); } }, 'Retry')));
  if (it.status === 'done') {
    const rs = it.results;
    if (rs.length === 1) { const x = rs[0], t = x.blob.type; if (t.startsWith('image/') && x.blob.size < 25e6) r.res.append(h('img', { class: 'pv', src: x.url, alt: '' })); else if (t.startsWith('audio/')) r.res.append(h('audio', { controls: true, src: x.url })); else if (t.startsWith('video/')) r.res.append(h('video', { controls: true, src: x.url })); }
    r.res.append(h('div', null, h('button', { class: 'btn sm', onclick: () => { resetItem(it); refreshUI(); } }, 'Convert again')));
  }
}
function resetItem(it) { it.results.forEach(x => URL.revokeObjectURL(x.url)); it.results = []; if (it.status !== 'working') { it.status = 'queued'; it.error = ''; } updateItem(it); }
function removeItem(it) { if (it.status === 'working') return; resetItem(it); if (it.thumb) URL.revokeObjectURL(it.thumb); it.el.remove(); state.items = state.items.filter(x => x !== it); renderOptions(); refreshUI(); }
function clearQueue() { if (state.running) return; state.items.forEach(it => { it.results.forEach(x => URL.revokeObjectURL(x.url)); if (it.thumb) URL.revokeObjectURL(it.thumb); }); state.items = []; const q = $('#queue'); if (q) q.replaceChildren(); }
function refreshUI() {
  const g = $('#goBtn'); if (!g) return; renderResults(); const todo = state.items.filter(i => i.status === 'queued' && i.out).length, done = state.items.filter(i => i.status === 'done').length;
  g.disabled = state.running || !todo; g.textContent = todo > 1 ? `Convert ${todo} files` : 'Convert'; $('#stopBtn').hidden = !state.running; $('#zipBtn').disabled = !done || state.running; $('#clrBtn').disabled = !state.items.length || state.running;
  $('#summ').textContent = state.items.length ? `${state.items.length} file${state.items.length > 1 ? 's' : ''} - ${done} done` : '';
}
function setProgress(it, f, msg) { it.progress = clamp(f, 0, 1); it.msg = msg ? msg + (f > .02 && f < 1 ? ' ' + Math.round(f * 100) + '%' : '') : it.msg; const r = it.refs; if (r) { r.fill.style.width = Math.round(it.progress * 100) + '%'; r.st.textContent = it.msg || 'Working...'; r.st.title = it.msg || ''; } }
async function runAll() {
  if (state.running) return; const todo = state.items.filter(i => i.status === 'queued' && i.out); if (!todo.length) return;
  state.running = true; state.cancel = false; const o = { ...state.opts }, jobs = [], merged = {};
  for (const it of todo) { const r = route(it.ext, it.out, it.anim); if (!r) { it.status = 'error'; it.error = `Cannot convert .${it.ext} to .${it.out}`; updateItem(it); continue; } if (o.merge && (r === 'img2pdf' || r === 'img2gif')) { const k = r + it.out; if (!merged[k]) { merged[k] = { route: r, out: it.out, items: [] }; jobs.push(merged[k]); } merged[k].items.push(it); } else jobs.push({ route: r, out: it.out, items: [it] }); }
  refreshUI(); let ok = 0;
  for (const job of jobs) {
    if (state.cancel) break; const p = job.items[0], t0 = performance.now(); job.items.forEach((x, i) => { x.status = i ? 'merged' : 'working'; x.progress = 0; x.note = i ? 'Merged into ' + p.name : ''; updateItem(x); });
    const io = { progress: (f, m) => setProgress(p, f, m), check: () => { if (state.cancel) throw cancelErr(); } };
    try {
      const res = await ENGINES[job.route](job, o, io); res.forEach(r => { r.url = URL.createObjectURL(r.blob); }); p.results = res; p.status = 'done';
      const total = res.reduce((a, r) => a + r.blob.size, 0), inSz = job.items.reduce((a, x) => a + x.file.size, 0);
      p.note = `Done in ${((performance.now() - t0) / 1000).toFixed(1)}s - ${fmtBytes(total)}` + (res.length === 1 && inSz ? ` (${total <= inSz ? '-' : '+'}${Math.abs(Math.round((total / inSz - 1) * 100))}%)` : ` - ${res.length} files`) + (res[0].note ? ' - ' + res[0].note : ''); 
      if (state.tool && state.tool.compress === true && res.length === 1 && inSz) { const d = Math.round((1 - total / inSz) * 100); p.note = (d > 0 ? `Saved ${d}%` : d < 0 ? `${-d}% larger, try a stronger setting` : 'Same size') + ` (${fmtBytes(inSz)} -> ${fmtBytes(total)}) in ${((performance.now() - t0) / 1000).toFixed(1)}s`; }
      ok++;
    } catch (e) { job.items.forEach(x => { x.status = 'error'; x.error = e.cancel ? 'Cancelled' : (e.message || String(e)); }); if (!e.cancel) console.error(e); }
    job.items.forEach(updateItem);
  }
  state.items.filter(i => i.status === 'queued' || i.status === 'working').forEach(i => { if (i.status === 'working') { i.status = 'error'; i.error = 'Cancelled'; } updateItem(i); });
  state.running = false; refreshUI(); if (ok) toast(`Converted ${ok} job${ok > 1 ? 's' : ''}`);
}
function stopAll() { state.cancel = true; if (FF.inst) { try { FF.inst.terminate(); } catch (e) { /* ignore */ } FF.inst = null; } }
async function zipDownload(rs, name) { await ensure('jszip'); const z = new window.JSZip(), seen = new Set(); rs.forEach(r => { let n = r.name, k = 1; while (seen.has(n)) n = r.name.replace(/(\.[^.]*)?$/, ` (${++k})$1`); seen.add(n); z.file(n, r.blob); }); downloadBlob(await z.generateAsync({ type: 'blob', compression: 'STORE' }), name); }
async function downloadAll() { const rs = state.items.flatMap(i => i.status === 'done' ? i.results : []); if (!rs.length) return; if (rs.length === 1) return downloadBlob(rs[0].blob, rs[0].name); try { await zipDownload(rs, 'convertlab-' + new Date().toISOString().slice(0, 10) + '.zip'); } catch (e) { toast(e.message); } }

/* blog search: filter cards; when nothing matches, show the 4 most-read guides */
(function () {
  const bq = document.getElementById('bq'); if (!bq) return;
  const SYN = { reduce: 'compress', shrink: 'compress', photo: 'image', picture: 'image', jpeg: 'jpg' };
  bq.addEventListener('input', () => {
    const w = bq.value.trim().toLowerCase().split(/\s+/).filter(Boolean).map(x => SYN[x] || x); let n = 0;
    document.querySelectorAll('#bposts > li').forEach(li => { const ok = w.every(x => li.dataset.s.includes(x) || li.dataset.s.includes(x.replace(/s$/, ''))); li.hidden = !ok; if (ok) n++; });
    document.getElementById('bnone').hidden = n > 0;
  });
})();
