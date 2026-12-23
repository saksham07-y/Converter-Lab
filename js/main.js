/* Converter Lab - Startup: drag and drop, paste, header and router init */
'use strict';

/* ================= init ================= */
document.addEventListener('dragover', e => { e.preventDefault(); const d = $('#drop') || $('#homeDrop'); if (d) d.classList.add('over'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) { const d = $('#drop') || $('#homeDrop'); if (d) d.classList.remove('over'); } });
document.addEventListener('drop', e => { e.preventDefault(); const d = $('#drop') || $('#homeDrop'); if (d) d.classList.remove('over'); if (dropHook) { dropHook(e); return; } const f = [...(e.dataTransfer ? e.dataTransfer.files : [])]; if (!f.length) return; if (state.tool) addFiles(f); else if (!location.hash.match(/unit|time/)) smartDrop(f); });
document.addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length && state.tool) addFiles(f); });
setupHeader(); initHome(); window.addEventListener('hashchange', router); router();

(() => {
  const script = document.createElement('script');
  script.src = ROOT + 'js/cookie-consent.js';
  script.onerror = () => console.error('Could not load the cookie-choice notice.');
  document.head.append(script);
})();

if (!window.__PAGE_QS && new URLSearchParams(location.search).has('catalogName')) {
  const script = document.createElement('script');
  script.src = ROOT + 'js/catalog-guide.js';
  script.onerror = () => console.error('Could not load the catalog-specific guide.');
  document.head.append(script);
}

/* offline support: cache pages and libraries after first use (http/https only) */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', () => { navigator.serviceWorker.register(ROOT + 'sw.js').catch(() => {}); });

/* Everything the current tool needs is prepared in the background as soon as the page opens, from the site's own files,
   so by the time a file is added there is nothing left to load. */
window.addEventListener('load', () => setTimeout(async () => {
  try {
    for (const n of ['jszip', 'jspdf', 'pdflib', 'pdfjs', 'mammoth', 'docx', 'lamejs', 'heic']) { try { await ensure(n); } catch (e) { /* ignore */ } await new Promise(r => setTimeout(r, 50)); }
    if (!PAGE_TOOL || /video|mp4|mov|avi|mkv|webm|flv|wmv|mpg|mpeg|3gp|m4v|ogv|gif|mp3|wav|ogg|aac|flac|m4a|wma|audio|trim|crop-|ts/.test(PAGE_TOOL)) { try { await getFF({ progress() {} }); } catch (e) { /* retried on use */ } }
  } catch (e) { /* ignore */ }
}, 600));

/* long lists: show the first 10 rows, then "+N more" */
(function () {
  const LIM = 10, SEL = ':scope > .card.item, :scope > .rr, :scope > .pt-row';
  let t = 0;
  function cap() {
    t = 0;
    document.querySelectorAll('#queue, #results .rlist, .pt-list, .ziplist, .list').forEach(box => {
      const rows = [...box.children].filter(c => !c.classList.contains('more-btn')), n = rows.length, open = box.dataset.all === '1';
      rows.forEach((r, i) => { const hide = !open && i >= LIM; if (r.classList.contains('cap-hide') !== hide) r.classList.toggle('cap-hide', hide); });
      let b = [...box.children].find(c => c.classList.contains('more-btn'));
      if (n <= LIM) { if (b) b.remove(); return; }
      const txt = open ? 'Show fewer' : '+' + (n - LIM) + ' more';
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'btn more-btn'; b.addEventListener('click', () => { box.dataset.all = box.dataset.all === '1' ? '0' : '1'; cap(); }); }
      if (b.textContent !== txt) b.textContent = txt;
      if (box.lastElementChild !== b) box.append(b);
    });
  }
  new MutationObserver(() => { if (!t) t = requestAnimationFrame(cap); }).observe(document.body, { childList: true, subtree: true });
})();
