'use strict';
/* ================= Image to Video =================
   Streams every picture through a canvas into the browser's hardware/software video encoder (WebCodecs) and
   a muxer, one frame at a time, so memory use stays flat no matter how many pictures there are. */
const I2V_FPS = [60, 50, 30, 25, 24, 18, 15, 12, 10];
const I2V_RES = [['auto', 'Automatic (size of the first picture)'], ['3840x2160', '4K  3840 x 2160'], ['2560x1440', '1440p  2560 x 1440'], ['1920x1080', '1080p  1920 x 1080'], ['1280x720', '720p  1280 x 720'], ['854x480', '480p  854 x 480'], ['1080x1080', 'Square  1080 x 1080'], ['1080x1920', 'Vertical  1080 x 1920'], ['custom', 'Custom size']];
const i2vNat = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
const i2vTime = s => { s = Math.max(0, Math.round(s)); const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0'); };
const i2vEven = n => Math.max(2, Math.round(n / 2) * 2);

async function i2vDecode(file, W, H, thr) {
  /* decode at a size close to what is needed, so huge photos never exhaust memory */
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { return null; }
  const big = Math.max(bmp.width / W, bmp.height / H);
  if (big > (thr || 2.5)) { try { const w = Math.round(bmp.width / big * 2), hh = Math.round(bmp.height / big * 2), small = await createImageBitmap(bmp, { resizeWidth: w, resizeHeight: hh, resizeQuality: 'high' }); bmp.close(); bmp = small; } catch (e) { /* keep full */ } }
  return bmp;
}
function i2vDraw(ctx, bmp, W, H, fit, bg, alpha) {
  ctx.globalAlpha = alpha;
  if (fit === 'stretch') ctx.drawImage(bmp, 0, 0, W, H);
  else { const k = (fit === 'cover' ? Math.max : Math.min)(W / bmp.width, H / bmp.height), w = bmp.width * k, hh = bmp.height * k; ctx.drawImage(bmp, (W - w) / 2, (H - hh) / 2, w, hh); }
  ctx.globalAlpha = 1;
}

async function i2vRun(files, o, ui, ctl) {
  if (!('VideoEncoder' in window) || !('VideoFrame' in window)) throw new Error('This browser cannot encode video (WebCodecs). Use a recent Chrome, Edge, Safari or Firefox.');
  const webm = o.format === 'webm'; await ensure(webm ? 'webmmux' : 'mp4mux');
  const fps = Math.min(240, Math.max(1, +o.fps || 30));
  /* output size */
  let W, H;
  let autoSize = null;
  if (o.res === 'auto') { const b = await i2vDecode(files[0], 99999, 99999); if (!b) throw new Error('The first picture could not be read.'); autoSize = [b.width, b.height]; b.close(); const k = Math.min(1, 3840 / Math.max(autoSize[0], autoSize[1]), Math.sqrt(8.2e6 / (autoSize[0] * autoSize[1]))); W = i2vEven(autoSize[0] * k); H = i2vEven(autoSize[1] * k); }
  else if (o.res === 'custom') { W = i2vEven(+o.cw || 1280); H = i2vEven(+o.ch || 720); }
  else { const [a, b] = o.res.split('x'); W = +a; H = +b; }
  if (W * H > 4096 * 4096) throw new Error('That picture size is too large for the video encoder. Pick a smaller output size.');
  const perImg = o.mode === 'frame' ? 1 : Math.max(1, Math.round((+o.sec || 1) * fps)), fade = o.mode === 'frame' ? 0 : Math.min(perImg - 1, Math.round((+o.fade || 0) * fps));
  const total = files.length * perImg;
  const bpp = { low: .03, med: .06, high: .12 }[o.quality];
  let cfg = null, bitrate = 0, quant = false;
  for (let attempt = 0; attempt < (autoSize ? 5 : 1) && !cfg; attempt++) {
    if (attempt) { W = i2vEven(W * .8); H = i2vEven(H * .8); }
    bitrate = Math.round(Math.min(o.quality === 'max' ? 240e6 : 120e6, Math.max(300e3, o.quality === 'max' ? 240e6 : o.quality === 'custom' ? (+o.mbps || 8) * 1e6 : W * H * fps * (bpp || .06))));
    const cands = webm ? ['vp09.00.51.08', 'vp09.00.40.08', 'vp8'] : (W * H > 1920 * 1088 || fps > 30 && W * H > 1280 * 720 ? ['avc1.640033', 'avc1.64002A', 'avc1.4d0033'] : ['avc1.64002A', 'avc1.640028', 'avc1.4d0028', 'avc1.42001f']);
    for (const c of cands) {
      for (const qm of (o.quality === 'max' ? [true, false] : [false])) {
        const t = { codec: c, width: W, height: H, bitrate, framerate: fps, latencyMode: 'quality', ...(qm ? { bitrateMode: 'quantizer' } : {}), ...(webm ? {} : { avc: { format: 'avc' } }) };
        try { const sp = await VideoEncoder.isConfigSupported(t); if (sp.supported) { cfg = sp.config; cfg.codec = c; cfg.bitrateMode = qm ? 'quantizer' : cfg.bitrateMode; quant = qm; break; } } catch (e) { /* next */ }
      }
      if (cfg) break;
    }
  }
  if (!cfg) throw new Error('Your browser cannot encode ' + (webm ? 'WebM' : 'MP4') + ' at ' + W + ' x ' + H + ' and ' + fps + ' fps. Try a smaller size or a lower frame rate.');
  /* output target: stream to a file on disk when the browser allows (keeps memory flat for very long videos) */
  let target, handle = null, writable = null, mem = true;
  const est = bitrate * (total / fps) / 8;
  if (ctl.handle) { handle = ctl.handle; writable = await handle.createWritable(); mem = false; }
  if (mem && est > 1.5e9) toast('This video will be large (about ' + fmtBytes(est) + '). Choose a smaller size or lower quality if memory runs out.');
  const M = webm ? window.WebMMuxer : window.Mp4Muxer;
  target = mem ? new M.ArrayBufferTarget() : new M.FileSystemWritableFileStreamTarget(writable, { chunked: true });
  const muxer = new M.Muxer(webm ? { target, video: { codec: cfg.codec.startsWith('vp8') ? 'V_VP8' : 'V_VP9', width: W, height: H, frameRate: fps } } : { target, video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: mem ? 'in-memory' : false, firstTimestampBehavior: 'offset' });
  let encErr = null;
  const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { encErr = e; } });
  enc.configure(cfg);
  const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d', { alpha: false }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const t0 = performance.now(); let fi = 0, skipped = 0, prev = null, lastUi = 0; const step = Math.round(fps * 2);
  try {
    for (let i = 0; i < files.length; i++) {
      if (ctl.cancel) throw new Error('cancelled');
      const bmp = await i2vDecode(files[i], W, H, o.quality === 'max' ? 6 : 2.5);
      if (!bmp) { skipped++; continue; }
      for (let k = 0; k < perImg; k++) {
        ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
        if (prev && k < fade) { i2vDraw(ctx, prev, W, H, o.fit, o.bg, 1); i2vDraw(ctx, bmp, W, H, o.fit, o.bg, (k + 1) / (fade + 1)); }
        else if (k === 0 || fade || o.mode === 'frame' || true) i2vDraw(ctx, bmp, W, H, o.fit, o.bg, 1);
        const vf = new VideoFrame(cv, { timestamp: Math.round(fi * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(vf, { keyFrame: o.quality === 'max' || fi % step === 0, ...(quant ? (webm ? { vp9: { quantizer: 2 } } : { avc: { quantizer: 1 } }) : {}) }); vf.close(); fi++;
        if (encErr) throw encErr;
        while (enc.encodeQueueSize > 6) { await new Promise(r => setTimeout(r, 0)); if (encErr) throw encErr; if (ctl.cancel) throw new Error('cancelled'); }
        const now = performance.now();
        if (now - lastUi > 250) { lastUi = now; const el = (now - t0) / 1000, rate = fi / Math.max(.001, el); ui(fi, total, el, rate, (total - fi) / rate, i + 1); await new Promise(r => setTimeout(r, 0)); }
      }
      if (prev) prev.close(); prev = fade ? bmp : (bmp.close(), null);
    }
    if (prev) prev.close();
    if (fi === 0) throw new Error('None of the pictures could be read.');
    await enc.flush(); muxer.finalize(); enc.close();
  } catch (e) { try { enc.close(); } catch (x) { /* ignore */ } if (writable) { try { await writable.abort(); } catch (x) { /* ignore */ } } throw e; }
  ui(fi, total, (performance.now() - t0) / 1000, fi / ((performance.now() - t0) / 1000), 0, files.length);
  if (mem) return { blob: new Blob([target.buffer], { type: webm ? 'video/webm' : 'video/mp4' }), frames: fi, skipped, w: W, h: H, fps, quant };
  await writable.close(); return { saved: handle.name, frames: fi, skipped, w: W, h: H, fps };
}

EXTRA_VIEWS.img2vid = tool => {
  state.tool = null; let files = []; let busy = false; const ctl = { cancel: false, handle: null };
  const o = { fps: 30, customFps: 24, mode: 'frame', sec: 2, fade: 0, res: 'auto', cw: 1280, ch: 720, fit: 'contain', bg: '#000000', format: 'mp4', quality: 'max', mbps: 8, order: 'name' };
  const cnt = h('div', { class: 'note', 'aria-live': 'polite' }, 'No pictures added yet.'), list = h('div', { class: 'i2v-list' }), prog = h('div', { class: 'i2v-prog', hidden: true }), bar = h('div', { class: 'i2v-bar' }, h('i')), pt = h('div', { class: 'i2v-pt' }), res = h('div', { class: 'card pad', hidden: true, 'aria-live': 'polite' });
  const sum = h('div', { class: 'note i2v-sum' });
  const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif|jfif|ico)$/i.test(f.name);
  function sortFiles() { if (o.order === 'name') files.sort(i2vNat); else if (o.order === 'namez') files.sort((a, b) => i2vNat(b, a)); else if (o.order === 'date') files.sort((a, b) => a.lastModified - b.lastModified || i2vNat(a, b)); else if (o.order === 'random') for (let i = files.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; } }
  function add(fl) { const n = fl.filter(isImg); if (!n.length) { toast('Please add picture files'); return; } for (const f of n) files.push(f); sortFiles(); refresh(); }
  function perImg() { return o.mode === 'frame' ? 1 : Math.max(1, Math.round((+o.sec || 1) * (+o.fps || 30))); }
  function refresh() {
    const n = files.length, fps = +o.fps || 30, fr = n * perImg(), dur = fr / fps;
    cnt.textContent = n ? n.toLocaleString() + ' picture' + (n === 1 ? '' : 's') + ' ready - ' + fmtBytes(files.slice(0, 2000).reduce((a, f) => a + f.size, 0) * Math.max(1, n / Math.min(n, 2000))) + ' in total (estimated)' : 'No pictures added yet.';
    sum.textContent = n ? 'Video: ' + fr.toLocaleString() + ' frames, about ' + i2vTime(dur) + ' long at ' + fps + ' fps.' : '';
    list.replaceChildren(...files.slice(0, 24).map(f => h('span', { class: 'i2v-chip', title: f.name }, f.name)), ...(n > 24 ? [h('span', { class: 'i2v-chip muted' }, '+ ' + (n - 24).toLocaleString() + ' more')] : []));
    go.disabled = busy || !n;
  }
  const inp = h('input', { type: 'file', accept: acc(['jpg', 'png', 'webp', 'gif']) + ',.bmp,.avif,.jfif', multiple: true, hidden: true, onchange: e => { add([...e.target.files]); e.target.value = ''; } });
  const inpDir = h('input', { type: 'file', multiple: true, hidden: true, webkitdirectory: true, onchange: e => { add([...e.target.files]); e.target.value = ''; } });
  dropHook = e => add([...(e.dataTransfer ? e.dataTransfer.files : [])]);
  const drop = h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, inp, h('b', null, 'Drop pictures here or click to browse'), h('span', null, 'Any number of pictures, any size - they are read one at a time. Files stay on your device.'));
  const F = {
    sel: (l, k, opts, after) => h('label', { class: 'fld' }, h('span', { class: 'lbl' }, l), h('select', { onchange: e => { o[k] = e.target.value; after && after(); refresh(); } }, opts.map(([v, t]) => h('option', { value: v, selected: String(o[k]) === String(v) }, t)))),
    num: (l, k, min, max, step, hint) => h('label', { class: 'fld' }, h('span', { class: 'lbl' }, l), h('input', { type: 'number', min, max, step: step || 1, value: o[k], oninput: e => { o[k] = e.target.value; refresh(); } }), hint ? h('small', { class: 'muted' }, hint) : null)
  };
  const fpsVal = () => { o.fps = o._fpsSel === 'custom' ? (+o.customFps || 30) : +o._fpsSel; }; o._fpsSel = '30';
  const dyn = h('div');
  function side() {
    dyn.replaceChildren(
      F.sel('Frame rate', '_fpsSel', [...I2V_FPS.map(f => [String(f), f + ' fps' + (f === 30 ? ' (standard)' : f === 24 ? ' (film)' : '')]), ['custom', 'Custom']], () => { fpsVal(); side(); }),
      ...(o._fpsSel === 'custom' ? [F.num('Custom fps (1 to 240)', 'customFps', 1, 240, 1)] : []),
      F.sel('Timing', 'mode', [['frame', 'One picture per frame (e.g. 30 pictures per second at 30 fps)'], ['sec', 'Show each picture for a set time (slideshow)']], side),
      ...(o.mode === 'sec' ? [F.num('Seconds per picture', 'sec', .04, 3600, .1), F.num('Cross-fade between pictures (seconds)', 'fade', 0, 60, .1, '0 = hard cut')] : []),
      F.sel('Order', 'order', [['name', 'File name (1, 2, 10)'], ['namez', 'File name, reversed'], ['date', 'Date modified'], ['random', 'Shuffle']], () => { sortFiles(); }),
      F.sel('Video size', 'res', I2V_RES, side), ...(o.res === 'auto' ? [h('small', { class: 'muted' }, 'Keeps the size of your pictures (up to 4K) so nothing is shrunk.')] : []),
      ...(o.res === 'custom' ? [F.num('Width (px)', 'cw', 16, 4096, 2), F.num('Height (px)', 'ch', 16, 4096, 2)] : []),
      F.sel('Picture fit', 'fit', [['contain', 'Fit inside (bars if needed)'], ['cover', 'Fill and crop'], ['stretch', 'Stretch']]),
      h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Bar / background colour'), h('input', { type: 'color', value: o.bg, oninput: e => { o.bg = e.target.value; } })),
      F.sel('Format', 'format', [['mp4', 'MP4 (H.264) - plays everywhere'], ['webm', 'WebM (VP9) - web pages']]),
      F.sel('Quality', 'quality', [['max', 'Maximum - looks identical to the pictures (large file)'], ['high', 'High quality'], ['med', 'Balanced'], ['low', 'Smaller file'], ['custom', 'Custom bitrate']], side),
      ...(o.quality === 'custom' ? [F.num('Bitrate (Mbps)', 'mbps', .3, 120, .5)] : [])
    );
  }
  const go = h('button', { class: 'btn', type: 'button', disabled: true, onclick: start }, 'Create video'), stop = h('button', { class: 'btn ghost', type: 'button', hidden: true, onclick: () => { ctl.cancel = true; } }, 'Cancel'), clr = h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (!busy) { files = []; res.hidden = true; refresh(); } } }, 'Clear all'), err = h('div', { class: 'note', style: 'color:var(--bad,#e5484d)', role: 'alert' });
  async function start() {
    if (busy || !files.length) return; err.textContent = ''; res.hidden = true; ctl.cancel = false; ctl.handle = null;
    if (window.showSaveFilePicker) { try { ctl.handle = await window.showSaveFilePicker({ suggestedName: 'slideshow.' + o.format, types: [{ description: o.format === 'webm' ? 'WebM video' : 'MP4 video', accept: o.format === 'webm' ? { 'video/webm': ['.webm'] } : { 'video/mp4': ['.mp4'] } }] }); } catch (e) { if (e && e.name === 'AbortError') return; ctl.handle = null; } }
    busy = true; go.disabled = true; stop.hidden = false; prog.hidden = false; refresh();
    const ui = (fi, total, el, rate, eta, img) => { bar.firstChild.style.width = (100 * fi / total).toFixed(1) + '%'; pt.textContent = 'Frame ' + fi.toLocaleString() + ' of ' + total.toLocaleString() + ' (' + (100 * fi / total).toFixed(1) + '%) - picture ' + img.toLocaleString() + ' of ' + files.length.toLocaleString() + ' - ' + rate.toFixed(0) + ' frames/s - about ' + i2vTime(eta) + ' left'; };
    try {
      const r = await i2vRun(files, o, ui, ctl);
      const info = r.w + ' x ' + r.h + ', ' + r.fps + ' fps, ' + r.frames.toLocaleString() + ' frames' + (r.skipped ? ', ' + r.skipped + ' unreadable picture(s) skipped' : '');
      if (r.blob) { const url = URL.createObjectURL(r.blob); res.replaceChildren(h('div', { class: 'lbl' }, 'Your video is ready'), h('video', { src: url, controls: true, style: 'max-width:100%;max-height:320px;border-radius:10px' }), h('p', { class: 'muted' }, info + ' - ' + fmtBytes(r.blob.size)), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => downloadBlob(r.blob, 'slideshow.' + o.format) }, 'Download'))); }
      else res.replaceChildren(h('div', { class: 'lbl' }, 'Your video was saved'), h('p', null, r.saved + ' - ' + info));
      res.hidden = false;
    } catch (e) { err.textContent = e && e.message === 'cancelled' ? 'Cancelled.' : 'Could not create the video: ' + (e && e.message || e); console.warn(e); }
    busy = false; stop.hidden = true; prog.hidden = true; refresh();
  }
  side(); refresh();
  app.replaceChildren(h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / Video'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc),
    h('div', { class: 'ws' }, h('div', null, drop, h('div', { class: 'actions', style: 'margin:8px 0' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => inpDir.click() }, 'Add a whole folder'), clr, inpDir), cnt, list, sum, h('div', { class: 'actions', style: 'margin:12px 0' }, go, stop), prog, err, res), h('aside', { class: 'card side' }, h('div', { class: 'lbl' }, 'Video settings'), dyn)));
  prog.append(bar, pt);
};
