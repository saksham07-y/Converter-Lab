/* Converter Lab - Image tools: Rotate, Flip, Enlarger, Compressors (JPEG/PNG/any), Color Picker, Collage Maker */
'use strict';

/* ----- Rotate ----- */
function rotateApply(c, o) {
  const th = o.angle * Math.PI / 180, cs = Math.abs(Math.cos(th)), sn = Math.abs(Math.sin(th));
  const w = o.expand ? Math.max(1, Math.round(c.width * cs + c.height * sn)) : c.width, hh = o.expand ? Math.max(1, Math.round(c.width * sn + c.height * cs)) : c.height;
  const n = newCanvas(w, hh), x = n.getContext('2d'); x.imageSmoothingQuality = 'high';
  if (o.fill !== 'transparent') { x.fillStyle = o.fill; x.fillRect(0, 0, w, hh); }
  x.translate(w / 2, hh / 2); x.rotate(th); x.drawImage(c, -c.width / 2, -c.height / 2); return n;
}
const ROTATE_CFG = {
  defaults: () => ({ angle: 0, expand: true, fill: 'transparent' }), suffix: '-rotated',
  apply: (c, o) => rotateApply(c, o), info: (src, o) => `${src.width} x ${src.height}px rotated ${o.angle}°`,
  controls: (o, api) => {
    const F = api.F, add = d => { o.angle = ((Math.round(o.angle + d) + 540) % 360) - 180; api.rebuild(); api.changed(); };
    return h('div', null, h('div', { class: 'lbl' }, 'Quick rotate'),
      h('div', { class: 'chips', style: 'margin:0 0 12px' }, h('button', { class: 'chip', type: 'button', onclick: () => add(90) }, '90° clockwise'), h('button', { class: 'chip', type: 'button', onclick: () => add(-90) }, '90° counter-clockwise'), h('button', { class: 'chip', type: 'button', onclick: () => add(180) }, '180°'), h('button', { class: 'chip', type: 'button', onclick: () => { o.angle = 0; api.rebuild(); api.changed(); } }, 'Reset')),
      F.range('Angle', 'angle', -180, 180, v => v + '°'),
      F.check('Expand canvas so nothing is cut off', 'expand'),
      h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Fill for empty corners'), h('select', { onchange: e => { o.fill = e.target.value; api.changed(); } }, [['transparent', 'Transparent'], ['#ffffff', 'White'], ['#000000', 'Black']].map(([v, t]) => h('option', { value: v, selected: v === o.fill }, t)))));
  }
};
/* ----- Flip ----- */
const FLIP_CFG = {
  defaults: () => ({ fh: true, fv: false }), suffix: '-flipped',
  apply: (c, o) => { const n = newCanvas(c.width, c.height), x = n.getContext('2d'); x.translate(o.fh ? c.width : 0, o.fv ? c.height : 0); x.scale(o.fh ? -1 : 1, o.fv ? -1 : 1); x.drawImage(c, 0, 0); return n; },
  info: (src, o) => `${src.width} x ${src.height}px  ${o.fh ? 'mirrored left-right' : ''} ${o.fv ? 'mirrored top-bottom' : ''}`,
  controls: (o, api) => h('div', null, api.F.check('Flip horizontally (left to right)', 'fh'), api.F.check('Flip vertically (top to bottom)', 'fv'), h('div', { class: 'note' }, 'Both boxes ticked is the same as rotating by 180°.'))
};
/* ----- Enlarger ----- */
function unsharp(c, amount) {
  if (amount <= 0) return c; const w = c.width, hh = c.height, x = c.getContext('2d'), id = x.getImageData(0, 0, w, hh), s = id.data, o = new Uint8ClampedArray(s), k = amount / 100 * 1.2;
  for (let y = 1; y < hh - 1; y++) for (let xx = 1; xx < w - 1; xx++) { const i = (y * w + xx) * 4; for (let ch = 0; ch < 3; ch++) { const v = s[i + ch], bl = (s[i + ch - 4] + s[i + ch + 4] + s[i + ch - w * 4] + s[i + ch + w * 4] + v * 4) / 8; o[i + ch] = v + (v - bl) * k; } }
  id.data.set(o); x.putImageData(id, 0, 0); return c;
}
function enlargeApply(c, o) {
  let f = o.mode === 'width' ? (+o.tw || c.width) / c.width : +o.scale; f = Math.max(1, f); const cap = Math.min(16384 / Math.max(c.width, c.height), Math.sqrt(1e8 / (c.width * c.height))); if (f > cap) f = cap;
  let cur = c; const tw = Math.round(c.width * f), th = Math.round(c.height * f);
  while (cur.width < tw || cur.height < th) { const nw = Math.min(tw, Math.round(cur.width * 2)), nh = Math.min(th, Math.round(cur.height * 2)), n = newCanvas(nw, nh), x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, nw, nh); cur = n; }
  if (cur === c) { const n = newCanvas(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); cur = n; }
  return unsharp(cur, o.sharp);
}
const ENLARGE_CFG = {
  defaults: () => ({ mode: 'scale', scale: '2', tw: 0, sharp: 30 }), suffix: '-enlarged',
  onLoad: (src, o) => { o.tw = src.width * 2; },
  apply: (c, o, full) => full ? enlargeApply(c, o) : c,
  info: (src, o) => { const f = o.mode === 'width' ? (+o.tw || src.width) / src.width : +o.scale; const cap = Math.min(16384 / Math.max(src.width, src.height), Math.sqrt(1e8 / (src.width * src.height))); const e = Math.max(1, Math.min(f, cap)); return `${src.width} x ${src.height}px  ->  ${Math.round(src.width * e)} x ${Math.round(src.height * e)}px` + (f > cap ? '  (limited to the browser-safe maximum)' : ''); },
  controls: (o, api) => { const F = api.F; return h('div', null, F.select('Enlarge by', 'scale', [['2', '2x'], ['3', '3x'], ['4', '4x']]), F.select('Size by', 'mode', [['scale', 'Multiplier above'], ['width', 'Target width below']]), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Target width (px)'), h('input', { type: 'number', min: 1, value: o.tw, oninput: e => { o.tw = +e.target.value; api.changed(); } })), F.range('Sharpening', 'sharp', 0, 100, v => v + '%'), h('div', { class: 'note' }, 'This uses smooth interpolation, not AI. It makes an image bigger without jagged pixels, but it cannot invent real detail.')); }
};

/* ----- indexed PNG (palette reduction) ----- */
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function pngChunk(type, data) { const o = new Uint8Array(12 + data.length), dv = new DataView(o.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i); o.set(data, 8); dv.setUint32(8 + data.length, crc32(o.subarray(4, 8 + data.length))); return o; }
async function deflate(bytes) { const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(bytes); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
function quantize(c, ncol, dither) {
  const w = c.width, hh = c.height, d = c.getContext('2d').getImageData(0, 0, w, hh).data, n = w * hh;
  const key = (r, g, b, a) => ((r >> 4) << 12) | ((g >> 4) << 8) | ((b >> 4) << 4) | (a >> 4), hist = new Map();
  for (let i = 0; i < n; i++) { const k = key(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]); hist.set(k, (hist.get(k) || 0) + 1); }
  let boxes = [{ e: [...hist.entries()].map(([k, cnt]) => ({ v: [(k >> 12) * 16 + 8, ((k >> 8) & 15) * 16 + 8, ((k >> 4) & 15) * 16 + 8, (k & 15) * 16 + 8], cnt })) }];
  const range = b => { const lo = [255, 255, 255, 255], hi = [0, 0, 0, 0]; b.e.forEach(x => x.v.forEach((u, i) => { if (u < lo[i]) lo[i] = u; if (u > hi[i]) hi[i] = u; })); let best = 0, bs = -1; for (let i = 0; i < 4; i++) if (hi[i] - lo[i] > bs) { bs = hi[i] - lo[i]; best = i; } b.ch = best; b.sp = bs * Math.log2(2 + b.e.reduce((s, x) => s + x.cnt, 0)); return b; };
  boxes.forEach(range);
  while (boxes.length < ncol) { boxes.sort((a, b) => b.sp - a.sp); const b = boxes[0]; if (b.e.length < 2 || b.sp <= 0) break; boxes.shift(); b.e.sort((p, q) => p.v[b.ch] - q.v[b.ch]); const tot = b.e.reduce((s, x) => s + x.cnt, 0); let acc = 0, cut = 1; for (let i = 0; i < b.e.length - 1; i++) { acc += b.e[i].cnt; cut = i + 1; if (acc >= tot / 2) break; } boxes.push(range({ e: b.e.slice(0, cut) }), range({ e: b.e.slice(cut) })); }
  const pal = boxes.map(b => { let s = [0, 0, 0, 0], t = 0; b.e.forEach(x => { x.v.forEach((u, i) => { s[i] += u * x.cnt; }); t += x.cnt; }); return s.map(v => Math.round(v / t)); });
  const cache = new Int16Array(65536).fill(-1), near = (r, g, b, a) => { const k = key(r, g, b, a); let v = cache[k]; if (v >= 0) return v; let bd = 1e12; for (let i = 0; i < pal.length; i++) { const p = pal[i], dd = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2 + (p[3] - a) ** 2 * 1.5; if (dd < bd) { bd = dd; v = i; } } cache[k] = v; return v; };
  const idx = new Uint8Array(n);
  if (dither) { const buf = new Float32Array(d.length); buf.set(d); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = y * w + x, p = i * 4, r = clamp(buf[p], 0, 255), g = clamp(buf[p + 1], 0, 255), b = clamp(buf[p + 2], 0, 255), a = buf[p + 3], q = near(r | 0, g | 0, b | 0, clamp(a, 0, 255) | 0); idx[i] = q; const pc = pal[q], er = [r - pc[0], g - pc[1], b - pc[2]]; const sp = (dx, dy, f) => { const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= w || yy >= hh) return; const j = (yy * w + xx) * 4; for (let k = 0; k < 3; k++) buf[j + k] += er[k] * f; }; sp(1, 0, 7 / 16); sp(-1, 1, 3 / 16); sp(0, 1, 5 / 16); sp(1, 1, 1 / 16); } }
  else for (let i = 0; i < n; i++) idx[i] = near(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]);
  return { w, hh, pal, idx };
}
async function indexedPng(c, ncol, dither) {
  if (typeof CompressionStream === 'undefined') return canvasBlob(c, 'image/png');
  const q = quantize(c, ncol, dither), { w, hh, pal, idx } = q, raw = new Uint8Array((w + 1) * hh);
  for (let y = 0; y < hh; y++) raw.set(idx.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
  const ih = new Uint8Array(13), dv = new DataView(ih.buffer); dv.setUint32(0, w); dv.setUint32(4, hh); ih[8] = 8; ih[9] = 3;
  const plte = new Uint8Array(pal.length * 3); pal.forEach((p, i) => { plte[i * 3] = p[0]; plte[i * 3 + 1] = p[1]; plte[i * 3 + 2] = p[2]; });
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ih), pngChunk('PLTE', plte)];
  if (pal.some(p => p[3] < 250)) parts.push(pngChunk('tRNS', new Uint8Array(pal.map(p => p[3] >= 250 ? 255 : p[3]))));
  parts.push(pngChunk('IDAT', await deflate(raw)), pngChunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
}

/* ----- Image / JPEG / PNG compressor (batch) ----- */
EXTRA_VIEWS.imgcompress = tool => {
  state.tool = null; const mode = tool.mode || 'any', items = []; let n = 0;
  const o = { fmt: mode === 'jpg' ? 'jpg' : mode === 'png' ? 'png' : mode === 'webp' ? 'webp' : 'keep', target: tool.target || 0, q: mode === 'png' ? 90 : 75, maxW: '', maxH: '', colors: '128', dither: true, bg: '#ffffff' };
  const accept = mode === 'webp' ? ['jpg', 'jpeg', 'jfif', 'png', 'webp'] : mode === 'jpg' ? ['jpg', 'jpeg', 'jfif', 'png', 'webp'] : mode === 'png' ? ['png'] : ['jpg', 'jpeg', 'jfif', 'png', 'webp'];
  const list = h('div', { style: 'margin-top:14px' }), side = h('aside', { class: 'card side' }), status = h('div', { class: 'note', 'aria-live': 'polite' });
  const inp = h('input', { type: 'file', multiple: true, hidden: true, accept: acc(accept), onchange: e => { add([...e.target.files]); e.target.value = ''; } });
  const drop = h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, inp, h('b', null, 'Drop images here or click to browse'), h('small', null, 'Accepted: ' + accept.join(', ') + ' - you can also paste from the clipboard'));
  dropHook = e => add([...(e.dataTransfer ? e.dataTransfer.files : [])]);
  const ph = e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) add(f); }; document.addEventListener('paste', ph); cleanup = () => { document.removeEventListener('paste', ph); items.forEach(i => i.url && URL.revokeObjectURL(i.url)); };
  const outExt = it => o.fmt === 'keep' ? (it.ext === 'jpeg' || it.ext === 'jfif' ? 'jpg' : it.ext) : o.fmt;
  function drawSide() {
    const F = (l, ctl) => h('label', { class: 'fld' }, h('span', { class: 'lbl' }, l), ctl), fmtOut = o.fmt;
    side.replaceChildren(
      mode === 'any' ? F('Output format', h('select', { onchange: e => { o.fmt = e.target.value; drawSide(); } }, [['keep', 'Keep each file\'s format'], ['jpg', 'JPG'], ['webp', 'WEBP'], ['png', 'PNG']].map(([v, t]) => h('option', { value: v, selected: v === o.fmt }, t)))) : null,
      h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Target size (KB, 0 = off)'), h('input', { type: 'number', min: 0, step: 10, value: o.target, oninput: e => { o.target = Math.max(0, +e.target.value || 0); } }), h('small', { class: 'muted' }, 'Finds the best quality that fits under this size. Lowers the picture size only if needed.')),
      fmtOut !== 'png' ? (() => { const out = h('output', null, o.q + '%'); return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Quality', out), h('input', { type: 'range', min: 10, max: 100, value: o.q, oninput: e => { o.q = +e.target.value; out.textContent = o.q + '%'; } })); })() : null,
      (fmtOut === 'png' || fmtOut === 'keep') ? F('PNG colours', h('select', { onchange: e => { o.colors = e.target.value; } }, [['0', 'Lossless (no reduction)'], ['256', '256'], ['128', '128'], ['64', '64'], ['32', '32'], ['16', '16']].map(([v, t]) => h('option', { value: v, selected: v === o.colors }, t)))) : null,
      (fmtOut === 'png' || fmtOut === 'keep') ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: o.dither, onchange: e => { o.dither = e.target.checked; } }), 'Dithering (smoother gradients)') : null,
      h('div', { class: 'row2' }, F('Max width (px)', h('input', { type: 'number', min: 1, placeholder: 'Original', value: o.maxW, oninput: e => { o.maxW = e.target.value; } })), F('Max height (px)', h('input', { type: 'number', min: 1, placeholder: 'Original', value: o.maxH, oninput: e => { o.maxH = e.target.value; } }))),
      F('Background for transparent areas (JPG)', h('input', { type: 'color', value: o.bg, oninput: e => { o.bg = e.target.value; } })),
      h('div', { class: 'note' }, 'Runs in your browser; images are not uploaded. Re-encoding removes EXIF metadata such as camera model and GPS position. If a result is not smaller, your original is kept.'));
  }
  async function compress(it) {
    it.status = 'working'; draw(); await tick();
    try {
      let c = await fileToCanvas(it.file, 16384); const mw = +o.maxW || 0, mh = +o.maxH || 0, s = Math.min(1, mw ? mw / c.width : 1, mh ? mh / c.height : 1);
      if (s < 1) { const r = newCanvas(Math.max(1, Math.round(c.width * s)), Math.max(1, Math.round(c.height * s))), x = r.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, r.width, r.height); c = r; }
      const ext = outExt(it); let blob;
      const enc = async (cv, q, cols) => ext === 'png' ? (cols ? await indexedPng(cv, cols, o.dither) : await canvasBlob(cv, 'image/png')) : await exportCanvas(cv, ext, { quality: q, bg: o.bg });
      blob = await enc(c, o.q, +o.colors);
      const lim = (+o.target || 0) * 1024;
      if (lim && blob.size > lim) {
        let best = null, cv = c;
        for (let round = 0; round < 8 && !best; round++) {
          if (ext === 'png') { for (const cols of [256, 128, 64, 32, 16]) { const b = await enc(cv, 0, cols); if (b.size <= lim) { best = b; break; } } }
          else { let lo = 5, hi = Math.min(95, o.q), bb = null; for (let k = 0; k < 7; k++) { const mid = Math.round((lo + hi) / 2), b = await enc(cv, mid, 0); if (b.size <= lim) { bb = b; lo = mid + 1; } else hi = mid - 1; if (lo > hi) break; } if (bb) best = bb; }
          if (!best) { const r = newCanvas(Math.max(1, Math.round(cv.width * 0.85)), Math.max(1, Math.round(cv.height * 0.85))), x = r.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, r.width, r.height); cv = r; }
        }
        if (best) { blob = best; c = cv; } else { c = cv; blob = await enc(cv, 5, 16); }
        it.fit = blob.size <= lim;
      }
      it.dims = `${c.width} x ${c.height}`; const same = ext === (it.ext === 'jpeg' || it.ext === 'jfif' ? 'jpg' : it.ext);
      if (same && blob.size >= it.file.size && s >= 1) { it.kept = true; it.res = it.file; it.name = it.file.name; } else { it.kept = false; it.res = blob; it.name = safe(stem(it.file.name)) + (same ? '-compressed' : '') + '.' + ext; }
      it.status = 'done';
    } catch (e) { it.status = 'error'; it.err = e.message || String(e); }
    draw();
  }
  async function runAll() { const todo = items.filter(i => i.status !== 'working'); for (const it of todo) await compress(it); const done = items.filter(i => i.res); const a = done.reduce((s, i) => s + i.file.size, 0), b = done.reduce((s, i) => s + i.res.size, 0); status.textContent = done.length ? `${done.length} file(s): ${fmtBytes(a)} → ${fmtBytes(b)} (${a ? Math.round((1 - b / a) * 100) : 0}% saved)` : ''; }
  function draw() {
    list.replaceChildren(...items.map(it => h('div', { class: 'card item' }, h('div', { class: 'thumb' }, it.url ? h('img', { src: it.url, alt: '' }) : it.ext), h('div', null, h('div', { class: 'nm' }, it.file.name), h('div', { class: 'meta' }, fmtBytes(it.file.size), it.res ? h('span', null, '→ ' + fmtBytes(it.res.size) + (it.kept ? ' (no gain, original kept)' : ' (' + Math.round((1 - it.res.size / it.file.size) * 100) + '% saved)')) : null, it.dims ? h('span', null, it.dims + ' px') : null, it.status === 'working' ? h('span', null, 'Compressing…') : null, it.status === 'error' ? h('span', { style: 'color:var(--err)' }, it.err) : null)), h('div', { class: 'actions', style: 'margin:0' }, it.res ? h('button', { class: 'btn sm pri', type: 'button', onclick: () => downloadBlob(it.res, it.name) }, 'Download') : null, h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Remove ' + it.file.name, onclick: () => { URL.revokeObjectURL(it.url); items.splice(items.indexOf(it), 1); draw(); } }, 'Remove')))));
    goBtn.disabled = !items.length; zipBtn.disabled = !items.some(i => i.res);
  }
  function add(files) { for (const f of files) { const ext = extOf(f.name) || (f.type.split('/')[1] || '').replace('jpeg', 'jpg'); if (!accept.includes(ext)) { toast(`Skipped ${f.name}: .${ext || '?'} is not supported here`); continue; } items.push({ id: ++n, file: f, ext, status: 'queued', url: URL.createObjectURL(f) }); } draw(); }
  const goBtn = h('button', { class: 'btn pri', type: 'button', onclick: runAll }, 'Compress'), zipBtn = h('button', { class: 'btn', type: 'button', onclick: async () => { const rs = items.filter(i => i.res); try { await ensure('jszip'); const z = new window.JSZip(), seen = new Set(); rs.forEach(i => { let nm = i.name, k = 1; while (seen.has(nm)) nm = i.name.replace(/(\.[^.]*)?$/, ` (${++k})$1`); seen.add(nm); z.file(nm, i.res); }); downloadBlob(await z.generateAsync({ type: 'blob' }), 'compressed-images.zip'); } catch (e) { toast(e.message); } } }, 'Download all (ZIP)');
  const clr = h('button', { class: 'btn', type: 'button', onclick: () => { items.splice(0).forEach(i => URL.revokeObjectURL(i.url)); status.textContent = ''; draw(); } }, 'Clear');
  drawSide(); draw();
  app.replaceChildren(h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / Image'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc), h('div', { class: 'ws' }, h('div', null, drop, h('div', { class: 'actions topbar' }, goBtn, zipBtn, clr), status, list), side));
};

/* ----- Color picker ----- */
const cpHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
function cpHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let hh = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh = (hh * 60 + 360) % 360; } return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)]; }
function cpCmyk(r, g, b) { const k = 1 - Math.max(r, g, b) / 255; if (k >= 1) return [0, 0, 0, 100]; return [(1 - r / 255 - k) / (1 - k), (1 - g / 255 - k) / (1 - k), (1 - b / 255 - k) / (1 - k), k].map(v => Math.round(v * 100)); }
function cpPalette(c, count) {
  const sm = downscaleTo(c, 120), d = sm.getContext('2d').getImageData(0, 0, sm.width, sm.height).data, hist = new Map();
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3); hist.set(k, (hist.get(k) || 0) + 1); }
  let boxes = [[...hist.entries()].map(([k, n]) => ({ v: [(k >> 10) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4], n }))];
  const sp = b => { let lo = [255, 255, 255], hi = [0, 0, 0]; b.forEach(x => x.v.forEach((u, i) => { lo[i] = Math.min(lo[i], u); hi[i] = Math.max(hi[i], u); })); return hi.map((u, i) => u - lo[i]); };
  while (boxes.length < count) { let bi = -1, bs = 0, ch = 0; boxes.forEach((b, i) => { const s = sp(b), m = Math.max(...s); if (b.length > 1 && m * Math.log2(2 + b.reduce((a, x) => a + x.n, 0)) > bs) { bs = m * Math.log2(2 + b.reduce((a, x) => a + x.n, 0)); bi = i; ch = s.indexOf(m); } }); if (bi < 0) break; const b = boxes.splice(bi, 1)[0].sort((p, q) => p.v[ch] - q.v[ch]), tot = b.reduce((a, x) => a + x.n, 0); let acc = 0, cut = 1; for (let i = 0; i < b.length - 1; i++) { acc += b[i].n; cut = i + 1; if (acc >= tot / 2) break; } boxes.push(b.slice(0, cut), b.slice(cut)); }
  return boxes.map(b => { let t = 0, s = [0, 0, 0]; b.forEach(x => { x.v.forEach((u, i) => { s[i] += u * x.n; }); t += x.n; }); return { c: s.map(v => Math.round(v / t)), n: t }; }).sort((a, b) => b.n - a.n).map(x => x.c);
}
EXTRA_VIEWS.colorpicker = tool => {
  state.tool = null; let src = null, cur = [91, 94, 244], px = 0, py = 0; const hist = [];
  const cv = h('canvas', { class: 'cp-cv', tabindex: 0, 'aria-label': 'Image. Click or use the arrow keys to pick a colour.' }), loupe = h('canvas', { class: 'cp-loupe', width: 99, height: 99 }), stageEl = h('div', { class: 'cp-stage checker', hidden: true }, cv, loupe);
  const swatch = h('div', { class: 'cp-sw' }), vals = h('div', { class: 'cp-vals' }), histEl = h('div', { class: 'cp-hist' }), palEl = h('div', { class: 'cp-pal' }), pos = h('div', { class: 'note', 'aria-live': 'polite' });
  const copy = t => { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copied ' + t), () => toast('Copy not available; select the text instead')); };
  function showColor(c) {
    cur = c; const [r, g, b] = c, hsl = cpHsl(r, g, b), ck = cpCmyk(r, g, b); swatch.style.background = `rgb(${r},${g},${b})`;
    const rows = [['HEX', cpHex(r, g, b)], ['RGB', `rgb(${r}, ${g}, ${b})`], ['HSL', `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`], ['CMYK', `cmyk(${ck.join('%, ')}%)`]];
    vals.replaceChildren(...rows.map(([k, v]) => h('div', { class: 'cp-row' }, h('b', null, k), h('code', null, v), h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Copy ' + k, onclick: () => copy(v) }, 'Copy'))));
  }
  function pick(x, y, remember = true) {
    if (!src) return; px = clamp(x, 0, src.width - 1); py = clamp(y, 0, src.height - 1); const d = src.getContext('2d').getImageData(px, py, 1, 1).data; showColor([d[0], d[1], d[2]]);
    pos.textContent = `Pixel ${px}, ${py}` + (d[3] < 255 ? ` - alpha ${Math.round(d[3] / 2.55)}%` : '');
    if (remember) { const hx = cpHex(d[0], d[1], d[2]); const i = hist.findIndex(z => z.hx === hx); if (i >= 0) hist.splice(i, 1); hist.unshift({ hx, c: [d[0], d[1], d[2]] }); hist.length = Math.min(hist.length, 12); histEl.replaceChildren(...hist.map(z => h('button', { class: 'cp-chip', type: 'button', style: `background:${z.hx}`, title: z.hx, 'aria-label': 'Copy ' + z.hx, onclick: () => { showColor(z.c); copy(z.hx); } }))); }
    drawLoupe();
  }
  function drawLoupe() { const lx = loupe.getContext('2d'); lx.imageSmoothingEnabled = false; lx.clearRect(0, 0, 99, 99); lx.drawImage(src, px - 5, py - 5, 11, 11, 0, 0, 99, 99); lx.strokeStyle = '#fff'; lx.lineWidth = 2; lx.strokeRect(45, 45, 9, 9); lx.strokeStyle = '#000'; lx.lineWidth = 1; lx.strokeRect(44, 44, 11, 11); }
  const at = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * src.width), Math.floor((e.clientY - r.top) / r.height * src.height)]; };
  cv.addEventListener('pointermove', e => { if (!src) return; const [x, y] = at(e); px = clamp(x, 0, src.width - 1); py = clamp(y, 0, src.height - 1); const r = cv.getBoundingClientRect(); loupe.style.display = 'block'; loupe.style.left = clamp(e.clientX - r.left + 14, 0, r.width - 99) + 'px'; loupe.style.top = clamp(e.clientY - r.top + 14, 0, r.height - 99) + 'px'; drawLoupe(); });
  cv.addEventListener('pointerleave', () => { loupe.style.display = 'none'; });
  cv.addEventListener('pointerdown', e => { if (!src) return; const [x, y] = at(e); pick(x, y); cv.focus(); });
  cv.addEventListener('keydown', e => { if (!src) return; const s = e.shiftKey ? 10 : 1, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m) { e.preventDefault(); pick(px + m[0], py + m[1]); } });
  async function load(f) { try { src = await fileToCanvas(f, 8192); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); stageEl.hidden = false; side.hidden = false; drop.style.display = 'none'; pick(Math.floor(src.width / 2), Math.floor(src.height / 2), false); palEl.replaceChildren(); } catch (e) { toast('Could not open that image: ' + (e.message || e)); } }
  const { drop } = setupLoader(load);
  const manual = h('input', { type: 'text', value: cpHex(...cur), 'aria-label': 'HEX colour', maxlength: 7, oninput: e => { const m = /^#?([0-9a-f]{6})$/i.exec(e.target.value.trim()); if (m) { const n = parseInt(m[1], 16); showColor([n >> 16, (n >> 8) & 255, n & 255]); } } });
  const native = h('input', { type: 'color', value: '#5b5ef4', 'aria-label': 'Choose a colour', oninput: e => { const n = parseInt(e.target.value.slice(1), 16); showColor([n >> 16, (n >> 8) & 255, n & 255]); manual.value = e.target.value.toUpperCase(); } });
  const eye = window.EyeDropper ? h('button', { class: 'btn', type: 'button', onclick: async () => { try { const r = await new EyeDropper().open(), n = parseInt(r.sRGBHex.slice(1), 16); showColor([n >> 16, (n >> 8) & 255, n & 255]); } catch (e) { /* cancelled */ } } }, 'Pick from screen') : null;
  const palBtn = h('button', { class: 'btn', type: 'button', onclick: () => { if (!src) return; const p = cpPalette(src, 8); palEl.replaceChildren(...p.map(c => { const hx = cpHex(...c); return h('button', { class: 'cp-chip big', type: 'button', style: `background:${hx}`, title: hx, onclick: () => { showColor(c); copy(hx); } }, h('span', null, hx)); })); window.cpLast = p; } }, 'Extract palette');
  const cssBtn = h('button', { class: 'btn', type: 'button', onclick: () => { if (!window.cpLast) return toast('Extract the palette first'); copy(':root {\n' + window.cpLast.map((c, i) => `  --color-${i + 1}: ${cpHex(...c)};`).join('\n') + '\n}'); } }, 'Copy palette as CSS');
  const side = h('aside', { class: 'card side', hidden: true }, swatch, vals, h('div', { class: 'lbl', style: 'margin-top:12px' }, 'Recent colours'), histEl, h('div', { class: 'actions' }, palBtn, cssBtn), palEl, h('div', { class: 'lbl', style: 'margin-top:12px' }, 'Or enter a colour'), h('div', { class: 'row2' }, manual, native), eye ? h('div', { class: 'actions' }, eye) : null, h('div', { class: 'note' }, 'Runs in your browser; the image is never uploaded. Use the arrow keys (Shift for 10 px) to move the pick point.'));
  showColor(cur); const clearBtn = h('button', { class: 'btn', type: 'button', onclick: () => { src = null; stageEl.hidden = true; side.hidden = true; drop.style.display = ''; } }, 'Choose another image');
  app.replaceChildren(h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / Image'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc), h('div', { class: 'ws' }, h('div', null, drop, stageEl, pos, h('div', { class: 'actions' }, clearBtn)), side));
  side.hidden = false; /* manual colour entry works before an image is loaded */
};

/* ----- Collage maker ----- */
const COLLAGE_LAYOUTS = [
  ['2 across', [[0, 0, .5, 1], [.5, 0, .5, 1]]], ['2 stacked', [[0, 0, 1, .5], [0, .5, 1, .5]]], ['2 x 2', [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]],
  ['3 across', [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]]], ['3 stacked', [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]]],
  ['3 x 2', [0, 1].flatMap(r => [0, 1, 2].map(c => [c / 3, r / 2, 1 / 3, .5]))], ['3 x 3', [0, 1, 2].flatMap(r => [0, 1, 2].map(c => [c / 3, r / 3, 1 / 3, 1 / 3]))],
  ['1 large + 2', [[0, 0, .66, 1], [.66, 0, .34, .5], [.66, .5, .34, .5]]], ['1 large + 4', [[0, 0, 1, .6], ...[0, 1, 2, 3].map(i => [i / 4, .6, .25, .4])]]
];
EXTRA_VIEWS.collage = tool => {
  state.tool = null; const imgs = []; let lay = 2, sel = 0; const o = { w: 1200, h: 1200, gap: 12, pad: 12, rad: 12, bg: '#ffffff', transparent: false };
  const cv = h('canvas', { class: 'pv cl-cv', 'aria-label': 'Collage preview. Click a cell to select it, drag to move the photo inside.' }), stage = h('div', { class: 'stage checker' }, cv), info = h('div', { class: 'note', 'aria-live': 'polite' });
  const cells = () => COLLAGE_LAYOUTS[lay][1];
  function cellRects(W, H) { const k = Math.max(W, H) / 1200, pad = o.pad * k, gap = o.gap * k; return cells().map(([x, y, w, hh]) => { const ax = pad + x * (W - 2 * pad), ay = pad + y * (H - 2 * pad), aw = w * (W - 2 * pad), ah = hh * (H - 2 * pad); return [ax + gap / 2, ay + gap / 2, Math.max(1, aw - gap), Math.max(1, ah - gap)]; }); }
  function render(W, H, outline) {
    const c = newCanvas(W, H), x = c.getContext('2d'), k = Math.max(W, H) / 1200; if (!o.transparent) { x.fillStyle = o.bg; x.fillRect(0, 0, W, H); } x.imageSmoothingQuality = 'high';
    cellRects(W, H).forEach(([cx, cy, cw, ch], i) => {
      const im = imgs[i]; x.save(); x.beginPath(); const r = Math.min(o.rad * k, cw / 2, ch / 2); x.roundRect ? x.roundRect(cx, cy, cw, ch, r) : x.rect(cx, cy, cw, ch); x.clip();
      if (im) { const s = Math.max(cw / im.c.width, ch / im.c.height) * im.z, dw = im.c.width * s, dh = im.c.height * s, mx = Math.max(0, (dw - cw) / 2), my = Math.max(0, (dh - ch) / 2); im.ox = clamp(im.ox, -mx / cw, mx / cw); im.oy = clamp(im.oy, -my / ch, my / ch); x.drawImage(im.c, cx + (cw - dw) / 2 + im.ox * cw, cy + (ch - dh) / 2 + im.oy * ch, dw, dh); }
      else { x.fillStyle = 'rgba(128,128,160,.18)'; x.fillRect(cx, cy, cw, ch); if (outline) { x.fillStyle = 'rgba(100,100,140,.9)'; x.font = `${Math.round(40 * k)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('+', cx + cw / 2, cy + ch / 2); } }
      x.restore();
    });
    if (outline && cells().length) { const [cx, cy, cw, ch] = cellRects(W, H)[Math.min(sel, cells().length - 1)]; x.strokeStyle = '#5b5ef4'; x.lineWidth = Math.max(3, 3 * k); x.strokeRect(cx, cy, cw, ch); }
    return c;
  }
  function draw() { const s = Math.min(1, 900 / Math.max(o.w, o.h)), c = render(Math.round(o.w * s), Math.round(o.h * s), true); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); info.textContent = `${o.w} x ${o.h}px - ${imgs.length} photo(s), ${cells().length} cell(s). Click a cell, then drag the photo to reposition it.`; zoomIn.value = imgs[sel] ? imgs[sel].z : 1; }
  async function addFiles(files) { for (const f of files) { if (imgs.length >= 12) { toast('A collage holds up to 12 photos'); break; } try { imgs.push({ c: await fileToCanvas(f, 3000), z: 1, ox: 0, oy: 0, name: f.name }); } catch (e) { toast(`Could not open ${f.name}`); } } if (imgs.length > cells().length) { const m = COLLAGE_LAYOUTS.findIndex(l => l[1].length >= Math.min(imgs.length, 9)); if (m >= 0 && cells().length < imgs.length) { lay = m; drawLayouts(); } } started(); draw(); }
  const picker = h('input', { type: 'file', multiple: true, accept: acc(rawImg), hidden: true, onchange: e => { addFiles([...e.target.files]); e.target.value = ''; } });
  const drop = h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); picker.click(); } } }, picker, h('b', null, 'Drop photos here or click to browse'), h('small', null, 'Add 2 to 12 images - JPG, PNG, WEBP, HEIC... or paste from the clipboard'));
  dropHook = e => addFiles([...(e.dataTransfer ? e.dataTransfer.files : [])].filter(f => /^image\//.test(f.type) || kindOf(nx(extOf(f.name))) === 'img'));
  const ph = e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) addFiles(f); }; document.addEventListener('paste', ph); cleanup = () => document.removeEventListener('paste', ph);
  let drag = null;
  const cellAt = e => { const r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width * cv.width, fy = (e.clientY - r.top) / r.height * cv.height; return cellRects(cv.width, cv.height).findIndex(([x, y, w, hh]) => fx >= x && fx <= x + w && fy >= y && fy <= y + hh); };
  cv.addEventListener('pointerdown', e => { const i = cellAt(e); if (i < 0) return; sel = i; cv.setPointerCapture(e.pointerId); const rc = cellRects(cv.width, cv.height)[i]; drag = { x: e.clientX, y: e.clientY, i, rc, bw: cv.getBoundingClientRect().width }; if (!imgs[i]) picker.click(); draw(); renderSwap(); });
  cv.addEventListener('pointermove', e => { if (!drag || !imgs[drag.i]) return; const sc = cv.width / drag.bw, im = imgs[drag.i]; im.ox += (e.clientX - drag.x) * sc / drag.rc[2]; im.oy += (e.clientY - drag.y) * sc / drag.rc[3]; drag.x = e.clientX; drag.y = e.clientY; draw(); });
  cv.addEventListener('pointerup', () => { drag = null; }); cv.style.touchAction = 'none';
  const zoomIn = h('input', { type: 'range', min: 1, max: 3, step: .05, value: 1, 'aria-label': 'Zoom the selected photo', oninput: e => { if (imgs[sel]) { imgs[sel].z = +e.target.value; draw(); } } });
  const layBox = h('div', { class: 'cl-lay' }), swapBox = h('div', { class: 'chips' });
  function drawLayouts() { layBox.replaceChildren(...COLLAGE_LAYOUTS.map(([nm, cs], i) => { const bt = h('button', { class: 'cl-l' + (i === lay ? ' on' : ''), type: 'button', title: nm, 'aria-label': 'Layout: ' + nm, onclick: () => { lay = i; sel = Math.min(sel, cs.length - 1); drawLayouts(); renderSwap(); draw(); } }); bt.innerHTML = '<svg viewBox="0 0 30 30" width="34" height="34" aria-hidden="true">' + cs.map(([x, y, w, hh]) => `<rect x="${(1 + x * 28 + .8).toFixed(1)}" y="${(1 + y * 28 + .8).toFixed(1)}" width="${Math.max(1, w * 28 - 1.6).toFixed(1)}" height="${Math.max(1, hh * 28 - 1.6).toFixed(1)}" rx="1.5" fill="currentColor"/>`).join('') + '</svg>'; return bt; })); }
  function renderSwap() { swapBox.replaceChildren(h('button', { class: 'chip', type: 'button', onclick: () => { if (imgs[sel]) { imgs.splice(sel, 1); draw(); } } }, 'Remove selected photo'), ...cells().map((_, i) => i === sel ? null : h('button', { class: 'chip', type: 'button', onclick: () => { const a = imgs[sel], b = imgs[i]; while (imgs.length <= Math.max(sel, i)) imgs.push(undefined); imgs[sel] = b; imgs[i] = a; sel = i; draw(); renderSwap(); } }, 'Swap with ' + (i + 1))).filter(Boolean)); }
  const num = (l, k, mn, mx) => { const out = h('output', null, o[k]); return h('label', { class: 'fld' }, h('span', { class: 'lbl' }, l, out), h('input', { type: 'range', min: mn, max: mx, value: o[k], oninput: e => { o[k] = +e.target.value; out.textContent = o[k]; draw(); } })); };
  const sizeSel = h('select', { 'aria-label': 'Canvas size', onchange: e => { const [w, hh] = e.target.value.split('x').map(Number); o.w = w; o.h = hh; wi.value = w; hi.value = hh; draw(); } }, [['1200x1200', 'Square 1200'], ['1080x1350', '4:5 portrait'], ['1920x1080', '16:9 landscape'], ['1241x1754', 'A4 at 150 dpi'], ['1080x1920', '9:16 story']].map(([v, t]) => h('option', { value: v }, t)));
  const wi = h('input', { type: 'number', min: 100, max: 8000, value: o.w, 'aria-label': 'Width', onchange: e => { o.w = clamp(+e.target.value || 1200, 100, 8000); draw(); } }), hi = h('input', { type: 'number', min: 100, max: 8000, value: o.h, 'aria-label': 'Height', onchange: e => { o.h = clamp(+e.target.value || 1200, 100, 8000); draw(); } });
  const ex = exportPanel(() => render(o.w, o.h, false), 'collage'); ex.st.name = 'collage';
  const side = h('aside', { class: 'card side', hidden: true }, h('div', { class: 'lbl' }, 'Layout'), layBox, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Canvas size'), sizeSel), h('div', { class: 'row2' }, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Width'), wi), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Height'), hi)), num('Gap between photos', 'gap', 0, 80), num('Outer padding', 'pad', 0, 120), num('Corner radius', 'rad', 0, 120), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Background colour'), h('input', { type: 'color', value: o.bg, oninput: e => { o.bg = e.target.value; draw(); } })), h('label', { class: 'chk' }, h('input', { type: 'checkbox', onchange: e => { o.transparent = e.target.checked; draw(); } }), 'Transparent background (PNG, WEBP)'), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Zoom selected photo'), zoomIn), swapBox, h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:14px 0' }), ex.box, h('div', { class: 'note' }, 'Runs in your browser; photos are not uploaded.'));
  const bar = h('div', { class: 'actions', hidden: true }, h('button', { class: 'btn pri', type: 'button', onclick: ex.download }, 'Download'), h('button', { class: 'btn', type: 'button', onclick: () => picker.click() }, 'Add more photos'), h('button', { class: 'btn', type: 'button', onclick: () => { imgs.length = 0; draw(); } }, 'Clear photos'));
  function started() { side.hidden = false; bar.hidden = false; stage.hidden = false; renderSwap(); } stage.hidden = true; drawLayouts();
  app.replaceChildren(h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / Image'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc), h('div', { class: 'ws' }, h('div', null, drop, stage, info, bar), side));
};

/* ----- register editor-based views ----- */
EXTRA_VIEWS.rotate = x => renderEditor(x, ROTATE_CFG);
EXTRA_VIEWS.flipimg = x => renderEditor(x, FLIP_CFG);
EXTRA_VIEWS.enlarge = x => renderEditor(x, ENLARGE_CFG);
