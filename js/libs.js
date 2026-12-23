/* Converter Lab - Local library loader (all libraries are bundled in /lib, so everything works offline) (JSZip, jsPDF, pdf.js, mammoth, docx, lamejs, heic2any, ffmpeg.wasm) */
'use strict';

/* ================= lazy libs ================= */
const LIBS = {
  jszip: { u: [ROOT + 'lib/jszip.min.js'], t: () => window.JSZip },
  jspdf: { u: [ROOT + 'lib/jspdf.umd.min.js'], t: () => window.jspdf && window.jspdf.jsPDF },
  pdfjs: { u: [ROOT + 'lib/pdfjs/pdf.min.js'], t: () => window.pdfjsLib, after: u => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = u.replace('pdf.min.js', 'pdf.worker.min.js'); } },
  mammoth: { u: [ROOT + 'lib/mammoth.browser.min.js'], t: () => window.mammoth },
  docx: { u: [ROOT + 'lib/docx.min.js'], t: () => window.docx },
  lamejs: { u: [ROOT + 'lib/lame.min.js'], t: () => window.lamejs },
  heic: { u: [ROOT + 'lib/heic2any.min.js'], t: () => window.heic2any },
  mp4mux: { u: [ROOT + 'lib/mp4-muxer.js'], t: () => window.Mp4Muxer },
  webmmux: { u: [ROOT + 'lib/webm-muxer.js'], t: () => window.WebMMuxer },
  pdflib: { u: [ROOT + 'lib/pdf-lib.min.js'], t: () => window.PDFLib },
  ffmpeg: { u: [ROOT + 'lib/ffmpeg/ffmpeg.js'], t: () => window.FFmpegWASM && window.FFmpegWASM.FFmpeg }
};
const libState = {};
const loadScript = (url, ms = 30000) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.async = true; const to = setTimeout(() => { s.remove(); rej(new Error('timeout')); }, ms); s.onload = () => { clearTimeout(to); res(); }; s.onerror = () => { clearTimeout(to); s.remove(); rej(new Error('load')); }; document.head.appendChild(s); });
async function ensure(name) {
  const L = LIBS[name]; if (L.t()) return libState[name] || '';
  if (!libState['p_' + name]) libState['p_' + name] = (async () => {
    for (const u of L.u) { try { await loadScript(u); if (L.t()) { libState[name] = u; L.after && L.after(u); return u; } } catch (e) { /* next */ } }
    throw Object.assign(new Error(`Couldn't load the "${name}" component. Its file in the lib folder could not be loaded - make sure the whole site folder was uploaded.`), { engine: true });
  })().catch(e => { delete libState['p_' + name]; throw e; });
  return libState['p_' + name];
}
const canvasBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not encode the image (too large?)')), type, q));
const loadImgEl = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not decode image')); i.src = src; });
