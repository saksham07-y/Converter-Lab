# Tools audit
Generated 2026-12-22 from the files in this repository.

## What the site really contains
| Kind | Count | What it is |
|---|---|---|
| Interactive tools | 99 | Hand-built pages in `/tools/<name>/` that process a file or input in the browser |
| Conversion guides (catalogue) | 6,725 entries, 6,667 distinct generated pages | Pages in `/tools/<slug>/` that open the nearest real tool with a preset and a tailored guide |
| Unit pair pages | 906 | `/units/<category>/<pair>/`, one per ordered pair of units |
| Near-duplicate aliases | 275 | Names such as jpeg/jpg or android/iphone video, now canonicalised to one primary page |

## Catalogue composition (aliases removed)
| Group | Entries |
|---|---|
| Time-zone pairs | 3,078 |
| Format pairs and single-format pages | 2,554 |
| Unit pairs and categories | 965 |
| Other (tool guides, API guides, languages, site pages) | 128 |

Time-zone pairs are the largest group. They share one calculator and differ only by their preset, so they are treated as programmatic matrices, not as separate tools.

## Wording used on the site
"99 tools run in your browser, and 6,600+ conversion guides cover format pairs, units and time zones." The earlier "6,500+ tools" and "7,000 tools" claims were removed from the homepage and the tools list.

## Alias consolidation
`data/canonical-map.json` maps each alias slug to its primary page. Alias pages keep working, set their canonical tag to the primary, are hidden from the tools list and are never listed in a sitemap. GitHub Pages cannot send 301 redirects, so canonical tags are the mechanism.

Rules: jpeg to jpg, tiff to tif, mpeg to mpg, htm to html, wave to wav, midi to mid, 3gpp to 3gp, targz to tgz, heif to heic, qt to mov; android, iphone, ipad and kindle video presets to mobile-video-converter; android, iphone, ipad and ipod audio presets to audio-converter; camera-brand RAW pages to raw-converter. The converters still offer every output format in their selectors.

## Sitemaps
Run `node scripts/build-sitemaps.js`. It writes `sitemap.xml` (an index) and three files, then checks every listed URL.

| File | URLs |
|---|---|
| sitemap-pages.xml | 12 |
| sitemap-blog.xml | 28 |
| sitemap-tools-core.xml | 117 (99 tools, hubs, unit category hubs) |
| sitemap-all-tools.xml | 6,667 (every distinct generated guide page, aliases excluded) |
| Not listed | 275 alias pages and the 906 unit pair pages |

`sitemap-all-tools.xml` is controlled by `includeAllTools` in `data/sitemap-config.json` (set it to `false` to stop listing the generated guide pages). Pages not listed stay crawlable. To list a single page in the core file, add its path to `promote` and rebuild. `lastmod` changes only when a file's content hash changes (state in `data/sitemap-state.json`). Pages that carry `noindex` are excluded automatically; nine unlisted draft posts currently do.

## Checks
`node scripts/audit.js` verifies there are no duplicate links inside any menu, that canonicals are self-referencing (or a valid alias target) and that WebApplication and FAQPage structured data match the visible heading and text. The site has no FAQPage markup at the moment.
