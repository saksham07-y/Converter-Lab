'use strict';

const catalogSearch = document.querySelector('#catalogSearch');
const catalogType = document.querySelector('#catalogType');
const catalogCount = document.querySelector('#catalogCount');
const catalogList = document.querySelector('#toolCatalog');
const catalogMore = document.querySelector('#catalogMore');
const catalogError = document.querySelector('#catalogError');
const PAGE_SIZE = Number(document.body.dataset.catalogPageSize) || 100;
const toolPageIds = new Set(TOOLS.map(tool => tool.id));
const exactConverterPages = {
  archive: 'archive-converter',
  audio: 'audio-converter',
  document: 'document-converter',
  ebook: 'ebook-converter',
  ico: 'ico-converter',
  image: 'image-converter',
  mp3: 'mp3-converter',
  mp4: 'mp4-converter',
  pdf: 'pdf-converter',
  svg: 'svg-converter',
  unit: 'unit-converter',
  video: 'video-converter',
  zip: 'zip-converter'
};
const converterFamilies = new Map();
const addConverterFamily = (page, formats) => formats.split(/\s+/).forEach(format => converterFamilies.set(format, page));
addConverterFamily('video-converter', '3g2 3gp 3gpp androidvideo asf avi divx dvrms f4p f4v flv ipadvideo iphonevideo ipodvideo kindlevideo m1v m2ts m4v mkv mod mobilevideo mov mp4 mpeg mpg mpv mts mxf ogv pspvideo qt rm rmvb swf ts vob webm wmv wtv xboxvideo xvid');
addConverterFamily('audio-converter', '3ga aac aif aifc aiff alac amr androidaudio ape caf flac ipadaudio iphoneaudio ipodaudio m4a m4b m4p m4r mid midi mp1 mp2 mp3 mka oga ogg opus rawaudio rmi wav wave weba wma');
addConverterFamily('image-converter', 'ai art arw avif bmp canonraw cdr cgm cr2 cr3 crw dcr dcs dds dib dng dpx drf emf emz eps gif heic heif ico image jfif jpeg jpg jxl k25 kdc kodakraw leicaraw nef nikonraw nrw orf panasonicraw pcx pef pentaxraw png ppm psb psd pspraw ptx raf raw rw2 rwl samsungraw sigmaraw sk sk1 sonyraw sr2 srf srw svg svgz tga tif tiff vector webp wmf wmz x3f');
addConverterFamily('document-converter', 'azw azw3 azw4 cbr cbz chm csv djv djvu doc docm docx dot dotx ebook eml epub excel fb2 htm html hwp lit markdown md mobi odd ocr odp ods odt pages pdf pot potx pps ppsx ppt pptm pptx ps pub rtf text txt vsd vsdx webpage word wps xls xlsm xlsx xml xps');
addConverterFamily('archive-converter', '7z archive gz rar tar targz tgz zip');
const unitConverterNames = new Set('area angle charge data density electric electricity energy force frequency flow flowrate fuel fuel economy length light magnetism mass power pressure radiation sound speed temperature time torque unit viscosity volume voltage weight'.split(/\s+/).map(value => value.replace(/[^a-z0-9]/g, '')));
unitConverterNames.add('fueleconomy');
const unitIndex = new Map();
const unitKey = value => String(value).toLowerCase()
  .replace(/²/g, '2').replace(/³/g, '3')
  .replace(/\bcentimeters?\b|\bcentimetres?\b/g, 'centimetre')
  .replace(/\bkilometers?\b|\bkilometres?\b/g, 'kilometre')
  .replace(/\bmillimeters?\b|\bmillimetres?\b/g, 'millimetre')
  .replace(/\bmicrometers?\b|\bmicrometres?\b/g, 'micrometre')
  .replace(/\bmeters?\b|\bmetres?\b/g, 'metre')
  .replace(/\bfeet\b/g, 'foot').replace(/\binches\b/g, 'inch')
  .replace(/\byards\b/g, 'yard').replace(/\bmiles\b/g, 'mile')
  .replace(/\bpounds?\b|\blbs\b/g, 'pound')
  .replace(/\bounces\b/g, 'ounce').replace(/\bkilograms\b/g, 'kilogram').replace(/\bgrams\b/g, 'gram')
  .replace(/\bliters?\b|\blitres?\b/g, 'litre').replace(/\bgallons\b/g, 'gallon')
  .replace(/[\(\)\[\].]/g, ' ').replace(/°/g, '').replace(/[^a-z0-9µ]+/g, '').replace(/celsiusc$/, 'celsius').replace(/fahrenheitf$/, 'fahrenheit');
const registerUnitAlias = (category, unit, alias) => unitIndex.set(unitKey(alias), { category, symbol: unit.s });
for (const [category, units] of Object.entries(UNITS)) {
  for (const unit of units) {
    registerUnitAlias(category, unit, unit.s);
    registerUnitAlias(category, unit, unit.n);
    registerUnitAlias(category, unit, unit.n + 's');
  }
}
const unitSynonyms = {
  m: ['meter', 'meters', 'metre', 'metres'],
  km: ['kilometer', 'kilometers', 'kilometre', 'kilometres'],
  cm: ['centimeter', 'centimeters', 'centimetre', 'centimetres'],
  mm: ['millimeter', 'millimeters', 'millimetre', 'millimetres'],
  'µm': ['micrometer', 'micrometers', 'micrometre', 'micrometres', 'micron', 'microns'],
  ft: ['foot', 'feet'],
  in: ['inch', 'inches'],
  yd: ['yard', 'yards'],
  mi: ['mile', 'miles'],
  nmi: ['nautical mile', 'nautical miles'],
  kg: ['kilogram', 'kilograms'],
  lb: ['pound', 'pounds', 'lbs'],
  g: ['gram', 'grams'],
  oz: ['ounce', 'ounces'],
  L: ['liter', 'liters', 'litre', 'litres'],
  'gal (US)': ['us gallon', 'us gallons', 'gallon', 'gallons'],
  'gal (UK)': ['uk gallon', 'uk gallons', 'imperial gallon', 'imperial gallons'],
  'm²': ['square meter', 'square meters', 'square metre', 'square metres'],
  'km²': ['square kilometer', 'square kilometers', 'square kilometre', 'square kilometres'],
  'cm²': ['square centimeter', 'square centimeters', 'square centimetre', 'square centimetres'],
  'mm²': ['square millimeter', 'square millimeters', 'square millimetre', 'square millimetres'],
  'ft²': ['square foot', 'square feet'],
  'in²': ['square inch', 'square inches'],
  'yd²': ['square yard', 'square yards'],
  'mi²': ['square mile', 'square miles'],
  'm³': ['cubic meter', 'cubic meters', 'cubic metre', 'cubic metres'],
  'cm³': ['cubic centimeter', 'cubic centimeters', 'cubic centimetre', 'cubic centimetres'],
  '°C': ['celsius', 'celsius c'],
  '°F': ['fahrenheit', 'fahrenheit f'],
  K: ['kelvin'],
  '°R': ['rankine']
};
for (const [symbol, aliases] of Object.entries(unitSynonyms)) {
  const unit = Object.entries(UNITS).flatMap(([category, units]) => units.filter(entry => entry.s === symbol).map(entry => ({ category, entry })))[0];
  if (unit) for (const alias of aliases) registerUnitAlias(unit.category, unit.entry, alias);
}
const timeZoneNames = new Set(Object.keys(TIME_ZONE_ALIASES).map(unitKey));
const rootPages = new Set(['about', 'privacy', 'terms']);
let entries = [], matches = [], visibleCount = 0;

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function converterFamily(value) {
  const key = unitKey(value).replace(/[^a-z0-9]/g, '');
  const family = converterFamilies.get(key);
  if (family) return family;
  const name = value.toLowerCase();
  if (/\bvideo\b/.test(name)) return 'video-converter';
  if (/\baudio\b/.test(name)) return 'audio-converter';
  if (/\b(image|photo|picture|vector|raw)\b/.test(name)) return 'image-converter';
  if (/\b(document|ebook|book|word|text|spreadsheet|pdf)\b/.test(name)) return 'document-converter';
  if (/\b(archive|zip|rar|7z|tar)\b/.test(name)) return 'archive-converter';
  return null;
}

function converterHref(name) {
  const normalizedName = name.replace(/\s+converter$/i, '');
  const key = unitKey(normalizedName).replace(/[^a-z0-9]/g, '');
  const page = exactConverterPages[key] || (unitConverterNames.has(key) ? 'unit-converter' : converterFamily(normalizedName)) || 'convert';
  return `tools/${page}.html`;
}

function unitPairHref(fromLabel, toLabel) {
  const from = unitIndex.get(unitKey(fromLabel)), to = unitIndex.get(unitKey(toLabel));
  if (!from || !to || from.category !== to.category) return null;
  const params = new URLSearchParams({ category: from.category, from: from.symbol, to: to.symbol });
  return `tools/unit-converter.html?${params}`;
}

function mediaPairHref(fromLabel, toLabel) {
  const keyFor = value => {
    const key = unitKey(value).replace(/[^a-z0-9]/g, '');
    return ({ jpeg: 'jpg', jpe: 'jpg', aif: 'aiff', oga: 'ogg', htm: 'html', markdown: 'md', qt: 'mov', targz: 'tgz' })[key] || key;
  };
  const from = keyFor(fromLabel), to = keyFor(toLabel);
  const alias = MEDIA_SEARCH_ALIASES.find(pair => pair.from === from && pair.to === to);
  if (alias) return `tools/${alias.toolId}.html?from=${encodeURIComponent(alias.from)}&to=${encodeURIComponent(alias.to)}`;
  const tool = TOOLS.find(candidate =>
    candidate.ins && candidate.outs &&
    candidate.ins.some(extension => nx(extension) === from) &&
    candidate.outs.some(extension => nx(extension) === to) &&
    route(from, to, candidate.anim)
  );
  return tool ? `tools/${tool.id}.html?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : null;
}

function conversionHref(name) {
  const pair = name.match(/^(.+?)\s+to\s+(.+)$/i);
  if (!pair) return 'convert.html';
  const [, from, to] = pair;
  const directPage = slugify(name);
  if (toolPageIds.has(directPage)) return `tools/${directPage}.html`;
  if (timeZoneNames.has(unitKey(from)) || timeZoneNames.has(unitKey(to)) || /(?:standard|daylight) time/i.test(name)) {
    const params = new URLSearchParams({ fromZone: from, toZone: to });
    return `tools/time-converter.html?${params}`;
  }
  const unitHref = unitPairHref(from, to);
  if (unitHref) return unitHref;
  const mediaHref = mediaPairHref(from, to);
  if (mediaHref) return mediaHref;
  const family = converterFamily(from) || converterFamily(to);
  const params = new URLSearchParams({ catalogFrom: from, catalogTo: to });
  return `tools/${family || 'unit-converter'}.html?${params}`;
}

function otherHref(name) {
  const slug = slugify(name);
  if (rootPages.has(slug)) return `${slug}.html`;
  if (toolPageIds.has(slug)) return `tools/${slug}.html`;
  const aliases = {
    'crop-pdf': 'pdf-crop',
    'extract-images-from-pdf': 'pdf-extract-images',
    'extract-pages-from-pdf': 'pdf-extract-pages',
    'flatten-pdf': 'pdf-flatten',
    'merge-pdf': 'pdf-merge',
    'organize-pdf': 'pdf-organize',
    'password-protect-pdf': 'pdf-protect',
    'resize-pdf': 'pdf-resize',
    'rotate-pdf': 'pdf-rotate',
    'split-pdf': 'pdf-split',
    'unlock-pdf': 'pdf-unlock',
    'video-trimmer': 'trim-video'
  };
  if (aliases[slug]) return `tools/${aliases[slug]}.html`;
  if (/conversion-api$/.test(slug)) {
    if (/audio/.test(slug)) return 'tools/audio-converter.html';
    if (/document|word/.test(slug)) return 'tools/document-converter.html';
    if (/image/.test(slug)) return 'tools/image-converter.html';
    if (/mp4/.test(slug)) return 'tools/mp4-converter.html';
    if (/pdf/.test(slug)) return 'tools/pdf-converter.html';
    if (/video/.test(slug)) return 'tools/video-converter.html';
    return 'convert.html';
  }
  const compression = name.match(/^Compress\s+(\w+)/i);
  if (compression) {
    const format = compression[1].toLowerCase() === 'jpg' ? 'jpeg' : compression[1].toLowerCase();
    const compressor = `${format}-compressor`;
    if (toolPageIds.has(compressor)) return `tools/${compressor}.html`;
    if (compression[1].toLowerCase() === 'pdf') return 'tools/pdf-compressor.html';
  }
  return 'convert.html';
}

function catalogQueryHref(row) {
  const href = row.type === 'converter' ? converterHref(row.name)
    : row.type === 'conversion' ? conversionHref(row.name)
      : otherHref(row.name);
  const [path, search = ''] = href.split('?');
  const params = new URLSearchParams(search);
  params.set('catalogName', row.name);
  params.set('catalogType', row.type);
  return `${path}?${params}`;
}
/* Every catalog entry now has its own static page: tools/<slug>.html (About, Privacy and Terms live at the site root). */
function catalogHref(row) {
  const slug = slugify(row.name);
  return rootPages.has(slug) ? `/${slug}/` : `/tools/${slug}/`;
}

function appendCatalogRows() {
  const rows = matches.slice(visibleCount, visibleCount + PAGE_SIZE);
  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = catalogHref(row);
    link.textContent = row.name;
    item.append(link);
    fragment.append(item);
  }
  catalogList.append(fragment);
  visibleCount += rows.length;
  catalogCount.textContent = matches.length
    ? `Showing ${visibleCount.toLocaleString()} of ${matches.length.toLocaleString()} matches (${entries.length.toLocaleString()} total entries).`
    : 'No entries match your search.';
  catalogMore.hidden = visibleCount >= matches.length;
}

function filterCatalog() {
  const query = catalogSearch.value.trim().toLowerCase();
  const type = catalogType.value;
  matches = entries.filter(row => (type === 'all' || row.type === type) && row.name.toLowerCase().includes(query));
  visibleCount = 0;
  catalogList.replaceChildren();
  appendCatalogRows();
}

catalogSearch.addEventListener('input', filterCatalog);
catalogType.addEventListener('change', filterCatalog);
catalogMore.addEventListener('click', appendCatalogRows);

fetch(ROOT + 'data/tool-catalog.json', { cache: 'no-cache' })
  .then(response => {
    if (!response.ok) throw new Error(`Could not load the catalog (${response.status}).`);
    return response.json();
  })
  .then(catalog => {
    if (!Array.isArray(catalog.items) || catalog.items.length !== catalog.count) throw new Error('The catalog data is incomplete.');
    return fetch(ROOT + 'data/canonical-map.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(aliases => {
      /* near-duplicate names (jpeg/jpg, android/mobile video ...) share one primary page, so list only the primary */
      entries = catalog.items.filter(row => !aliases[slugify(row.name)]);
      for (const option of catalogType.options) {
        const n = option.value === 'all' ? entries.length : entries.filter(row => row.type === option.value).length;
        option.textContent = option.textContent.replace(/\([\d,]+\)/, '(' + n.toLocaleString() + ')');
      }
      filterCatalog();
    });
  })
  .catch(error => {
    console.error('Tool catalog failed to load:', error);
    catalogCount.hidden = true;
    catalogError.hidden = false;
    catalogError.textContent = 'The tool list could not be loaded. Refresh the page to try again.';
  });
