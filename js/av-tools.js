/* Converter Lab - av-tools: Trim Video and Crop Video views (ffmpeg.wasm), GIF compressor engine hookup */
'use strict';

/* gif -> gif (GIF compressor) is routed as 'gifcompress' by route() in data.js and run by the shared ffmpeg engine */
ENGINES.gifcompress = eFF;

/* ================= shared helpers ================= */
const AV_MAX = 1536 * 1024 * 1024; /* ffmpeg.wasm keeps whole files in memory: stay below ~1.5 GB */
const AV_EXT = ['mp4', 'm4v', 'mov', 'mkv', 'webm', 'avi', 'flv', 'wmv', 'mpg', 'mpeg', '3gp', 'ogv', 'ts'];

/* seconds -> m:ss.s (or h:mm:ss.s) */
function avFmt(t) {
  t = Math.max(0, +t || 0); const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t - hh * 3600 - mm * 60, s = ss.toFixed(1).padStart(4, '0');
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${s}` : `${mm}:${s}`;
}

/* a cancellable ffmpeg run */
function avJob() {
  let rej; const j = { cancelled: false }; j.p = new Promise((_, r) => { rej = r; }); j.p.catch(() => { /* handled where raced */ });
  j.abort = () => { if (j.cancelled) return; j.cancelled = true; if (FF.inst) { try { FF.inst.terminate(); } catch (e) { /* ignore */ } FF.inst = null; } rej(cancelErr()); };
  return j;
}

/* Runs ffmpeg on one file. mk(inName, outName) returns the argument list. Returns a Blob. */
async function avRun(file, mk, outExt, job, ui) {
  const ff = await getFF({ progress: ui }); if (job.cancelled) throw cancelErr();
  const id = Math.random().toString(36).slice(2, 8), e0 = extOf(file.name), inN = `in_${id}.${/^[a-z0-9]{1,5}$/.test(e0) ? e0 : 'bin'}`, outN = `out_${id}.${outExt}`;
  ui(.16, 'Reading file'); await ff.writeFile(inN, new Uint8Array(await file.arrayBuffer())); if (job.cancelled) throw cancelErr();
  FF.logs = []; FF.cb = p => ui(.2 + .78 * clamp(p, 0, 1), 'Processing'); let code;
  try { code = await Promise.race([ff.exec(mk(inN, outN)), job.p]); } finally { FF.cb = null; }
  if (job.cancelled) throw cancelErr();
  if (code !== 0) { try { await ff.deleteFile(inN); } catch (e) { /* ignore */ } throw new Error(ffError()); }
  const data = await ff.readFile(outN); try { await ff.deleteFile(inN); await ff.deleteFile(outN); } catch (e) { /* ignore */ }
  if (!data || !data.length) throw new Error('The result was empty. The selected range may be outside the video.');
  return new Blob([data], { type: MIME[outExt] || 'application/octet-stream' });
}

/* friendly message for an engine/ffmpeg error */
const avErr = e => e.cancel ? 'Cancelled.' : e.engine ? e.message : /moov atom|invalid data|could not find|no such|does not contain/i.test(e.message || '') ? 'This file looks damaged or is not a video ffmpeg can read. (' + e.message + ')' : (e.message || String(e));

/* video picker with drop zone; returns the drop element */
function avLoader(onFile, hint) {
  const ok = f => { const e = extOf(f.name); return /^video\//.test(f.type) || AV_EXT.includes(e); };
  const take = f => { if (!f) return; if (!ok(f)) return toast(`${f.name} is not a video file`); if (f.size > AV_MAX) return toast('This file is over 1.5 GB, which is more than the in-browser engine can safely hold'); onFile(f); };
  const inp = h('input', { type: 'file', accept: 'video/*,' + AV_EXT.map(e => '.' + e).join(','), hidden: true, onchange: e => { take(e.target.files[0]); e.target.value = ''; } });
  const drop = h('label', { class: 'drop', id: 'drop', tabindex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, inp, h('b', null, 'Drop a video here or click to browse'), h('small', null, hint || 'MP4, MOV, WEBM, MKV, AVI and more - you can also paste from the clipboard'));
  const pick = e => [...(e.dataTransfer ? e.dataTransfer.files : e.clipboardData ? e.clipboardData.files : [])].find(ok);
  dropHook = e => take(pick(e)); const ph = e => take(pick(e)); document.addEventListener('paste', ph);
  const prev = cleanup; cleanup = () => { document.removeEventListener('paste', ph); if (prev) prev(); };
  return drop;
}

function avCrumb(tool) { return [h('div', { class: 'crumb' }, h('a', { href: '#/' }, 'Home'), ' / Video Tools'), h('h1', { class: 'tt' }, tool.name), h('p', { class: 'sub' }, tool.desc)]; }

/* progress block shared by both views */
function avProgress() {
  const fill = h('i'), bar = h('div', { class: 'pbar', hidden: true }, fill), msg = h('div', { class: 'note av-msg', 'aria-live': 'polite' });
  return { bar, msg, set: (f, m) => { bar.hidden = false; fill.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; msg.textContent = (m || '') + (f > .02 && f < 1 ? ' ' + Math.round(f * 100) + '%' : ''); }, hide: () => { bar.hidden = true; fill.style.width = '0'; }, say: (m, err) => { msg.textContent = m; msg.className = 'note av-msg' + (err ? ' av-err' : ''); } };
}

function avResult(box, blob, name, extra) {
  const url = URL.createObjectURL(blob);
  box.replaceChildren(h('div', { class: 'card pad av-res' }, h('b', null, 'Done: ' + name), h('div', { class: 'note' }, fmtBytes(blob.size) + (extra ? ' - ' + extra : '')), h('video', { controls: true, playsinline: true, src: url, class: 'av-vid' }), h('div', { class: 'actions' }, h('button', { class: 'btn pri', onclick: () => downloadBlob(blob, name) }, 'Download ' + name))));
  return url;
}

/* ================= Trim Video ================= */
const TRIM_PRECISE = { mp4: 1, m4v: 1, mov: 1, mkv: 1, webm: 1, avi: 1 };
function trimEncodeArgs(ext) {
  if (ext === 'webm') return ['-c:v', 'libvpx', '-crf', '10', '-b:v', '2500k', '-deadline', 'realtime', '-cpu-used', '5', '-pix_fmt', 'yuv420p', '-c:a', 'libvorbis', '-b:a', '128k'];
  if (ext === 'avi') return ['-c:v', 'mpeg4', '-q:v', '3', '-pix_fmt', 'yuv420p', '-c:a', 'libmp3lame', '-b:a', '160k'];
  return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', ...(ext === 'mkv' ? [] : ['-movflags', '+faststart']), ...(ext === 'm4v' ? ['-f', 'mp4'] : [])];
}

EXTRA_VIEWS.trimvideo = tool => {
  state.tool = null;
  let file = null, url = '', dur = 0, job = null, resUrl = '', busy = false;
  const S = { start: 0, end: 0, mode: 'fast' }, prog = avProgress(), resBox = h('div', { 'aria-live': 'polite' });
  const vid = h('video', { controls: true, playsinline: true, preload: 'metadata', class: 'av-vid', 'aria-label': 'Video preview' });
  const mkThumb = (label, id) => h('div', { class: 'av-th', id, tabindex: 0, role: 'slider', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 0, 'aria-valuenow': 0, 'aria-valuetext': '0:00.0' });
  const ths = mkThumb('Trim start', 'trimStartHandle'), the = mkThumb('Trim end', 'trimEndHandle');
  const fill = h('div', { class: 'av-fill' }), head = h('div', { class: 'av-head' }), track = h('div', { class: 'av-track' }, fill, head, ths, the);
  const inS = h('input', { type: 'text', inputmode: 'decimal', id: 'trimStart', value: '0:00.0', 'aria-label': 'Start time (mm:ss.s)' }), inE = h('input', { type: 'text', inputmode: 'decimal', id: 'trimEnd', value: '0:00.0', 'aria-label': 'End time (mm:ss.s)' });
  const sum = h('div', { class: 'av-sum', 'aria-live': 'polite' });
  const goBtn = h('button', { class: 'btn pri', id: 'trimGo', disabled: true, onclick: () => run() }, 'Trim video'), stopBtn = h('button', { class: 'btn', hidden: true, onclick: () => { if (job) job.abort(); } }, 'Cancel');
  const nameLine = h('div', { class: 'note' }), editor = h('div', { hidden: true });
  const modeFast = h('input', { type: 'radio', name: 'trimMode', value: 'fast', checked: true, onchange: () => { S.mode = 'fast'; } }), modePrec = h('input', { type: 'radio', name: 'trimMode', value: 'precise', onchange: () => { S.mode = 'precise'; } });

  const hasDur = () => dur > 0;
  const refresh = () => {
    const d = hasDur() ? dur : 1, p = t => (clamp(t, 0, d) / d * 100) + '%';
    ths.style.left = p(S.start); the.style.left = p(S.end || dur); fill.style.left = p(S.start); fill.style.width = (hasDur() ? (((S.end || dur) - S.start) / d * 100) : 100) + '%';
    ths.setAttribute('aria-valuenow', S.start.toFixed(1)); ths.setAttribute('aria-valuetext', avFmt(S.start)); ths.setAttribute('aria-valuemax', dur.toFixed(1));
    the.setAttribute('aria-valuenow', (S.end || dur).toFixed(1)); the.setAttribute('aria-valuetext', avFmt(S.end || dur)); the.setAttribute('aria-valuemax', dur.toFixed(1));
    if (document.activeElement !== inS) inS.value = avFmt(S.start); if (document.activeElement !== inE) inE.value = S.end ? avFmt(S.end) : (hasDur() ? avFmt(dur) : '');
    sum.textContent = hasDur() ? `Keeping ${avFmt(S.start)} to ${avFmt(S.end || dur)} (${((S.end || dur) - S.start).toFixed(1)} s of ${dur.toFixed(1)} s)` : 'Preview unavailable: enter the start and end times by hand (leave End empty to keep to the end).';
    goBtn.disabled = busy || !file || (hasDur() && (S.end || dur) - S.start < .1);
  };
  const setStart = (t, seek) => { S.start = clamp(Math.round(t * 10) / 10, 0, Math.max(0, (S.end || dur) - .1)); if (seek && hasDur()) vid.currentTime = S.start; refresh(); };
  const setEnd = (t, seek) => { S.end = clamp(Math.round(t * 10) / 10, S.start + .1, dur); if (seek && hasDur()) vid.currentTime = Math.max(0, S.end - .05); refresh(); };
  const parseIn = (el, apply, fb) => { const raw = el.value.trim(); if (!raw && el === inE) { S.end = 0; refresh(); return; } const t = parseTime(raw); if (!isFinite(t) || (!t && !/^[0:.\s]*$/.test(raw))) { el.value = fb(); return toast('Time not understood. Use seconds or mm:ss.s'); } apply(t, true); };
  inS.addEventListener('change', () => parseIn(inS, setStart, () => avFmt(S.start))); inE.addEventListener('change', () => parseIn(inE, setEnd, () => avFmt(S.end || dur)));
  [inS, inE].forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); }));

  const timeAt = e => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * dur; };
  const dragger = (el, apply) => {
    el.addEventListener('pointerdown', e => { if (!hasDur()) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); el.focus(); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) apply(timeAt(e), true); });
    const up = e => { el.classList.remove('on'); try { el.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', e => {
      if (!hasDur()) return; const cur = el === ths ? S.start : (S.end || dur), step = e.shiftKey ? 1 : .1; let t = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = cur - step; else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = cur + step; else if (e.key === 'PageDown') t = cur - 10; else if (e.key === 'PageUp') t = cur + 10; else if (e.key === 'Home') t = 0; else if (e.key === 'End') t = dur;
      if (t != null) { e.preventDefault(); apply(t, true); }
    });
  };
  dragger(ths, setStart); dragger(the, setEnd);
  track.addEventListener('pointerdown', e => { if (hasDur() && !e.target.closest('.av-th')) vid.currentTime = timeAt(e); });
  vid.addEventListener('timeupdate', () => { if (hasDur()) head.style.left = (vid.currentTime / dur * 100) + '%'; if (!vid.paused && S.end && vid.currentTime >= S.end) { vid.pause(); } });
  vid.addEventListener('seeked', () => { if (hasDur()) head.style.left = (vid.currentTime / dur * 100) + '%'; });

  const unload = () => { if (url) URL.revokeObjectURL(url); if (resUrl) URL.revokeObjectURL(resUrl); url = resUrl = ''; };
  const load = f => {
    if (busy) return; unload(); file = f; dur = 0; S.start = 0; S.end = 0; resBox.replaceChildren(); prog.hide(); prog.say('');
    url = URL.createObjectURL(f); vid.onerror = null; vid.src = url; editor.hidden = false; drop.hidden = true; nameLine.textContent = `${f.name} - ${fmtBytes(f.size)}`; refresh();
    vid.onloadedmetadata = () => {
      const fin = () => { dur = vid.duration; S.end = 0; vid.currentTime = 0; refresh(); };
      if (isFinite(vid.duration)) fin(); else { vid.ontimeupdate = () => { vid.ontimeupdate = null; fin(); }; vid.currentTime = 1e7; } /* MediaRecorder WebM reports Infinity until seeked */
    };
    vid.onerror = () => { dur = 0; prog.say('This browser cannot preview this format (typical for AVI, MKV or WMV), but ffmpeg can usually still trim it.'); refresh(); };
  };
  const drop = avLoader(load);
  const again = h('button', { class: 'btn sm', onclick: () => { if (busy) return; editor.hidden = true; drop.hidden = false; resBox.replaceChildren(); prog.say(''); file = null; refresh(); } }, 'Choose another video');

  async function run() {
    if (!file || busy) return; busy = true; job = avJob(); goBtn.hidden = true; stopBtn.hidden = false; resBox.replaceChildren(); prog.say('Starting...'); refresh();
    const src = extOf(file.name), fast = S.mode === 'fast', outExt = fast ? (/^[a-z0-9]{2,4}$/.test(src) ? src : 'mp4') : (TRIM_PRECISE[src] ? src : 'mp4');
    const s = S.start, len = (S.end || dur) - S.start, name = safe(stem(file.name)) + '-trimmed.' + outExt;
    const mk = (i, o) => ['-ss', s.toFixed(3), '-i', i, ...(len > 0 ? ['-t', len.toFixed(3)] : []), ...(fast ? ['-c', 'copy', '-avoid_negative_ts', 'make_zero'] : trimEncodeArgs(outExt)), o];
    try {
      const blob = await avRun(file, mk, outExt, job, prog.set); prog.hide(); prog.say('');
      if (resUrl) URL.revokeObjectURL(resUrl);
      resUrl = avResult(resBox, blob, name, (fast ? 'cut without re-encoding' : 'precisely re-encoded') + (!fast && outExt !== src ? ` (saved as .${outExt} because .${src} cannot be re-encoded here)` : ''));
    } catch (e) { prog.hide(); prog.say(avErr(e), !e.cancel); }
    busy = false; job = null; goBtn.hidden = false; stopBtn.hidden = true; refresh();
  }

  cleanup = (() => { const prev = cleanup; return () => { if (job) job.abort(); unload(); vid.removeAttribute('src'); vid.load(); if (prev) prev(); }; })();
  /* the loader above set cleanup first; chain order does not matter */
  const side = h('aside', { class: 'card side' },
    h('div', { class: 'row2' }, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Start'), inS), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'End'), inE)),
    h('div', { class: 'av-btns' }, h('button', { class: 'btn sm', onclick: () => { if (hasDur()) setStart(vid.currentTime); } }, 'Set start from playhead'), h('button', { class: 'btn sm', onclick: () => { if (hasDur()) setEnd(vid.currentTime); } }, 'Set end from playhead')),
    h('fieldset', { class: 'av-modes' }, h('legend', { class: 'lbl' }, 'Cutting method'),
      h('label', { class: 'av-mode' }, modeFast, h('span', null, h('b', null, 'Fast (no re-encode, cuts at nearest keyframe)'), h('small', null, 'Instant and lossless, but the start can snap back to the previous keyframe, so the clip may begin up to a few seconds early.'))),
      h('label', { class: 'av-mode' }, modePrec, h('span', null, h('b', null, 'Precise (re-encode)'), h('small', null, 'Frame-accurate cut. Slower, and the video is compressed again.')))),
    h('div', { class: 'actions' }, goBtn, stopBtn), prog.bar, prog.msg,
    h('div', { class: 'note' }, 'Runs entirely in your browser: the video never leaves your device. The video engine is bundled with this site; nothing is fetched from elsewhere.'));
  app.replaceChildren(...avCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, h('div', { class: 'av-ed', hidden: true, id: 'trimEditor' }), resBox), side));
  const edHost = $('#trimEditor'); edHost.replaceChildren(h('div', { class: 'card pad' }, nameLine, vid, h('div', { class: 'av-tl' }, track), sum, h('div', { class: 'actions' }, again)));
  editor.hidden = true; Object.defineProperty(editor, 'hidden', { set: v => { edHost.hidden = v; }, get: () => edHost.hidden }); edHost.hidden = true; refresh();
};

/* ================= Crop Video ================= */
const CROP_PRESETS = [['Free', 0], ['1:1', 1], ['9:16', 9 / 16], ['16:9', 16 / 9], ['4:5', 4 / 5], ['4:3', 4 / 3]];
const CROP_MIN = 16;
const ev2 = n => Math.max(2, Math.floor(n / 2) * 2);

EXTRA_VIEWS.cropvideo = tool => {
  state.tool = null;
  let file = null, url = '', VW = 0, VH = 0, ratio = 0, job = null, busy = false, resUrl = '', drag = null, mute = false;
  const R = { x: 0, y: 0, w: 2, h: 2 }, prog = avProgress(), resBox = h('div', { 'aria-live': 'polite' });
  const vid = h('video', { playsinline: true, preload: 'metadata', class: 'av-cvid', 'aria-label': 'Video preview with crop box' });
  const box = h('div', { class: 'av-box', tabindex: 0, role: 'group', 'aria-label': 'Crop area. Arrow keys move it, hold Shift for larger steps.' });
  const HD = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(k => h('div', { class: 'av-hd av-hd-' + k, 'data-h': k, 'aria-hidden': 'true' }));
  box.append(...HD);
  const grid = h('div', { class: 'av-grid', 'aria-hidden': 'true' }); box.append(grid);
  const ov = h('div', { class: 'av-ov' }, box), stage = h('div', { class: 'av-stage', id: 'cropStage' }, vid, ov);
  const nums = {}; ['x', 'y', 'w', 'h'].forEach(k => { nums[k] = h('input', { type: 'number', step: 2, min: 0, inputmode: 'numeric', id: 'crop_' + k, 'aria-label': { x: 'Left (x)', y: 'Top (y)', w: 'Width', h: 'Height' }[k], onchange: () => numChange(k) }); });
  const info = h('div', { class: 'av-sum', 'aria-live': 'polite' });
  const play = h('button', { class: 'btn sm', 'aria-label': 'Play or pause preview', onclick: () => { if (vid.paused) vid.play().catch(() => { /* ignore */ }); else vid.pause(); } }, 'Play'), seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Seek preview', oninput: () => { if (vid.duration) vid.currentTime = seek.value / 1000 * vid.duration; } });
  vid.addEventListener('play', () => { play.textContent = 'Pause'; }); vid.addEventListener('pause', () => { play.textContent = 'Play'; });
  vid.addEventListener('timeupdate', () => { if (vid.duration && document.activeElement !== seek) seek.value = vid.currentTime / vid.duration * 1000; });
  const presetBtns = CROP_PRESETS.map(([l, r]) => h('button', { class: 'chip av-pre', 'aria-pressed': r === 0 ? 'true' : 'false', 'data-r': r, onclick: () => setRatio(r) }, l));
  const goBtn = h('button', { class: 'btn pri', id: 'cropGo', disabled: true, onclick: () => run() }, 'Crop video'), stopBtn = h('button', { class: 'btn', hidden: true, onclick: () => { if (job) job.abort(); } }, 'Cancel');
  const nameLine = h('div', { class: 'note' });

  /* geometry: where the real video picture sits inside the <video> element (object-fit: contain letterboxes it) */
  const geom = () => { const cw = vid.clientWidth, ch = vid.clientHeight, sc = Math.min(cw / VW, ch / VH) || 1; return { sc, ox: (cw - VW * sc) / 2, oy: (ch - VH * sc) / 2 }; };
  const fin = r => { /* even numbers, inside the picture */
    let w = Math.min(ev2(r.w), ev2(VW)), hh = Math.min(ev2(r.h), ev2(VH)); w = Math.max(2, w); hh = Math.max(2, hh);
    const x = clamp(Math.floor(r.x / 2) * 2, 0, ev2(VW) - w), y = clamp(Math.floor(r.y / 2) * 2, 0, ev2(VH) - hh); return { x, y, w, h: hh };
  };
  const render = () => {
    if (!VW) return; const g = geom();
    box.style.left = (g.ox + R.x * g.sc) + 'px'; box.style.top = (g.oy + R.y * g.sc) + 'px'; box.style.width = (R.w * g.sc) + 'px'; box.style.height = (R.h * g.sc) + 'px';
    ['x', 'y', 'w', 'h'].forEach(k => { if (document.activeElement !== nums[k]) nums[k].value = R[k]; nums[k].max = k === 'x' || k === 'w' ? VW : VH; });
    info.textContent = `Output ${R.w} x ${R.h} px (from a ${VW} x ${VH} video), starting ${R.x} px from the left and ${R.y} px from the top.`;
    goBtn.disabled = busy || !file;
  };
  const setRect = r => { Object.assign(R, fin(r)); render(); };
  const fitRatio = r => { let w = VW, hh = VW / r; if (hh > VH) { hh = VH; w = VH * r; } return { x: (VW - w) / 2, y: (VH - hh) / 2, w, h: hh }; };
  const setRatio = r => { ratio = r; presetBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === r))); if (r) setRect(fitRatio(r)); };
  const numChange = k => {
    let v = parseInt(nums[k].value, 10); if (!isFinite(v)) { nums[k].value = R[k]; return; } const n = { ...R };
    if (k === 'w' && ratio) { n.w = v; n.h = v / ratio; } else if (k === 'h' && ratio) { n.h = v; n.w = v * ratio; } else n[k] = v;
    if (ratio && (n.w > VW || n.h > VH)) { const f = Math.min(VW / n.w, VH / n.h); n.w *= f; n.h *= f; }
    setRect(n); nums[k].value = R[k];
  };

  /* dragging (Pointer Events: mouse, touch and pen) */
  const onDown = e => {
    if (!VW || busy) return; const hd = e.target.closest('.av-hd'); drag = { id: e.pointerId, mode: hd ? hd.dataset.h : 'move', sx: e.clientX, sy: e.clientY, r0: { ...R }, el: e.currentTarget }; e.preventDefault(); e.stopPropagation();
    box.setPointerCapture(e.pointerId); box.focus({ preventScroll: true }); box.classList.add('on');
  };
  const onMove = e => {
    if (!drag || e.pointerId !== drag.id) return; const g = geom(), dx = (e.clientX - drag.sx) / g.sc, dy = (e.clientY - drag.sy) / g.sc, r0 = drag.r0, m = drag.mode;
    if (m === 'move') return setRect({ ...r0, x: r0.x + dx, y: r0.y + dy });
    const x1 = r0.x + r0.w, y1 = r0.y + r0.h, cx = r0.x + r0.w / 2, cy = r0.y + r0.h / 2, W = ev2(VW), H = ev2(VH);
    if (!ratio) {
      let ax = r0.x, bx = x1, ay = r0.y, by = y1;
      if (m.includes('w')) ax = clamp(r0.x + dx, 0, x1 - CROP_MIN); if (m.includes('e')) bx = clamp(x1 + dx, r0.x + CROP_MIN, W);
      if (m.includes('n')) ay = clamp(r0.y + dy, 0, y1 - CROP_MIN); if (m.includes('s')) by = clamp(y1 + dy, r0.y + CROP_MIN, H);
      return setRect({ x: ax, y: ay, w: bx - ax, h: by - ay });
    }
    const minW = Math.max(CROP_MIN, CROP_MIN * ratio);
    if (m.length === 2) { /* corner: opposite corner is the anchor */
      const sx = m.includes('e') ? 1 : -1, sy = m.includes('s') ? 1 : -1, ax = sx > 0 ? r0.x : x1, ay = sy > 0 ? r0.y : y1, px = (sx > 0 ? x1 : r0.x) + dx, py = (sy > 0 ? y1 : r0.y) + dy;
      const maxW = sx > 0 ? W - ax : ax, maxH = sy > 0 ? H - ay : ay; let w = Math.max(Math.abs(px - ax), Math.abs(py - ay) * ratio); w = Math.max(minW, Math.min(w, maxW, maxH * ratio)); const hh = w / ratio;
      return setRect({ x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - hh, w, h: hh });
    }
    if (m === 'e' || m === 'w') { const ax = m === 'e' ? r0.x : x1, px = (m === 'e' ? x1 : r0.x) + dx, maxW = m === 'e' ? W - ax : ax; let w = Math.abs(px - ax); w = Math.max(minW, Math.min(w, maxW, 2 * Math.min(cy, H - cy) * ratio)); const hh = w / ratio; return setRect({ x: m === 'e' ? ax : ax - w, y: cy - hh / 2, w, h: hh }); }
    const ay = m === 's' ? r0.y : y1, py = (m === 's' ? y1 : r0.y) + dy, maxH = m === 's' ? H - ay : ay; let hh = Math.abs(py - ay); hh = Math.max(minW / ratio, Math.min(hh, maxH, 2 * Math.min(cx, W - cx) / ratio)); const w = hh * ratio;
    setRect({ x: cx - w / 2, y: m === 's' ? ay : ay - hh, w, h: hh });
  };
  const onUp = e => { if (drag && e.pointerId === drag.id) { drag = null; box.classList.remove('on'); try { box.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } } };
  box.addEventListener('pointerdown', onDown); box.addEventListener('pointermove', onMove); box.addEventListener('pointerup', onUp); box.addEventListener('pointercancel', onUp);
  box.addEventListener('keydown', e => { const st = e.shiftKey ? 20 : 2, d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key]; if (d) { e.preventDefault(); setRect({ ...R, x: R.x + d[0], y: R.y + d[1] }); } });

  const onResize = () => render(); window.addEventListener('resize', onResize); let ro = null; if (window.ResizeObserver) { ro = new ResizeObserver(onResize); ro.observe(vid); }
  const unload = () => { if (url) URL.revokeObjectURL(url); if (resUrl) URL.revokeObjectURL(resUrl); url = resUrl = ''; };
  const edHost = h('div', { class: 'av-ed', hidden: true });
  const load = f => {
    if (busy) return; unload(); file = f; VW = VH = 0; resBox.replaceChildren(); prog.hide(); prog.say(''); url = URL.createObjectURL(f); vid.src = url; nameLine.textContent = `${f.name} - ${fmtBytes(f.size)}`; goBtn.disabled = true;
    vid.onloadedmetadata = () => {
      VW = vid.videoWidth; VH = vid.videoHeight; if (!VW || !VH) return vid.onerror();
      edHost.hidden = false; drop.hidden = true; ov.hidden = false; ratio = 0; presetBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === 0)));
      const w = VW * .8, hh = VH * .8; setRect({ x: (VW - w) / 2, y: (VH - hh) / 2, w, h: hh }); requestAnimationFrame(render);
    };
    vid.onerror = () => { file = null; VW = 0; edHost.hidden = true; drop.hidden = false; prog.say('This browser cannot read this video, so the crop box cannot be placed on it (common for AVI, MKV and WMV). Convert it to MP4 first with the Video Converter, then crop.', true); };
  };
  const drop = avLoader(load);
  const again = h('button', { class: 'btn sm', onclick: () => { if (busy) return; vid.pause(); edHost.hidden = true; drop.hidden = false; resBox.replaceChildren(); prog.say(''); file = null; VW = 0; } }, 'Choose another video');

  async function run() {
    if (!file || busy || !VW) return; busy = true; job = avJob(); goBtn.hidden = true; stopBtn.hidden = false; resBox.replaceChildren(); prog.say('Starting...'); vid.pause(); render();
    const r = { ...R }, name = safe(stem(file.name)) + '-cropped.mp4';
    const mk = (i, o) => ['-i', i, '-vf', `crop=${r.w}:${r.h}:${r.x}:${r.y}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', ...(mute ? ['-an'] : ['-c:a', 'aac', '-b:a', '160k']), '-movflags', '+faststart', o];
    try {
      const blob = await avRun(file, mk, 'mp4', job, prog.set); prog.hide(); prog.say(''); if (resUrl) URL.revokeObjectURL(resUrl);
      resUrl = avResult(resBox, blob, name, `${r.w} x ${r.h} px, H.264${mute ? ', no audio' : ' + AAC'}`);
    } catch (e) { prog.hide(); prog.say(avErr(e), !e.cancel); }
    busy = false; job = null; goBtn.hidden = false; stopBtn.hidden = true; render();
  }
  cleanup = (() => { const prev = cleanup; return () => { if (job) job.abort(); window.removeEventListener('resize', onResize); if (ro) ro.disconnect(); unload(); vid.removeAttribute('src'); vid.load(); if (prev) prev(); }; })();

  const side = h('aside', { class: 'card side' },
    h('div', { class: 'lbl' }, 'Aspect ratio'), h('div', { class: 'chips av-pres', role: 'group', 'aria-label': 'Aspect ratio presets' }, presetBtns),
    h('div', { class: 'row2 av-nums' }, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'X (left)'), nums.x), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Y (top)'), nums.y), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Width'), nums.w), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Height'), nums.h)),
    h('div', { class: 'note' }, 'Values are real video pixels and are kept even, which H.264 requires.'),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'cropMute', onchange: e => { mute = e.target.checked; } }), 'Remove audio'),
    h('div', { class: 'actions' }, goBtn, stopBtn), prog.bar, prog.msg,
    h('div', { class: 'note' }, 'Output is an H.264/AAC MP4. Runs entirely in your browser, nothing is uploaded. The video engine is bundled with this site; nothing is fetched from elsewhere.'));
  edHost.replaceChildren(h('div', { class: 'card pad' }, nameLine, stage, h('div', { class: 'av-ctl' }, play, seek), info, h('div', { class: 'actions' }, again)));
  app.replaceChildren(...avCrumb(tool), h('div', { class: 'ws' }, h('div', null, drop, edHost, resBox), side));
};
