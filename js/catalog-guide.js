(() => {
  'use strict';

  const params = new URLSearchParams(PAGE_QS);
  const name = params.get('catalogName');
  const type = params.get('catalogType');
  if (!name || !['conversion', 'converter', 'other'].includes(type)) return;

  const pair = type === 'conversion' ? name.match(/^(.+?)\s+to\s+(.+)$/i) : null;
  const from = pair ? pair[1].trim() : '';
  const to = pair ? pair[2].trim() : '';
  const displayFormats = {
    '3g2': '3G2', '3ga': '3GA', '3gp': '3GP', '3gpp': '3GPP', '7z': '7Z',
    aac: 'AAC', aiff: 'AIFF', avi: 'AVI', bmp: 'BMP', docx: 'DOCX',
    epub: 'EPUB', flac: 'FLAC', gif: 'GIF', gz: 'GZ', heic: 'HEIC',
    heif: 'HEIF', ico: 'ICO', jpg: 'JPG', jpeg: 'JPEG', mkv: 'MKV',
    mov: 'MOV', mp3: 'MP3', mp4: 'MP4', ogg: 'OGG', opus: 'Opus',
    pdf: 'PDF', png: 'PNG', rar: 'RAR', svg: 'SVG', tar: 'TAR',
    tgz: 'TGZ', tif: 'TIFF', tiff: 'TIFF', wav: 'WAV', webm: 'WebM',
    webp: 'WebP', wma: 'WMA', wmv: 'WMV', zip: 'ZIP', utc: 'UTC',
    gmt: 'GMT', pst: 'PST', pdt: 'PDT', est: 'EST', edt: 'EDT',
    cst: 'CST', cdt: 'CDT', mst: 'MST', mdt: 'MDT'
  };
  const showFormat = value => displayFormats[String(value).toLowerCase()] || value;
  const fromLabel = pair ? showFormat(from) : '';
  const toLabel = pair ? showFormat(to) : '';
  const toolId = document.body.dataset.tool;
  const activeTool = typeof TOOLS !== 'undefined' ? TOOLS.find(tool => tool.id === toolId) : null;
  const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const familyFormats = {
    image: new Set('ai art arw avif bmp cdr cgm cr2 cr3 crw dcr dcs dds dib dng dpx drf emf emz eps gif heic heif ico jfif jpeg jpg jxl k25 kdc nef nrw orf pcx pef png ppm psb psd raf raw rw2 svg svgz tga tif tiff webp wmf x3f'.split(' ')),
    audio: new Set('3ga aac aif aifc aiff alac amr ape caf flac m4a m4b m4p m4r mid midi mp1 mp2 mp3 mka oga ogg opus rawaudio rmi wav wave weba wma'.split(' ')),
    video: new Set('3g2 3gp 3gpp asf avi divx f4v flv m1v m2ts m4v mkv mod mov mp4 mpeg mpg mpv mts mxf ogv qt rm rmvb swf ts vob webm wmv wtv xvid'.split(' ')),
    document: new Set('azw azw3 cbr cbz chm csv djv djvu doc docm docx dot dotx epub fb2 htm html hwp lit markdown md mobi odp ods odt pages pdf pot potx pps ppsx ppt pptm pptx pub rtf text txt vsd vsdx wps xls xlsm xlsx xml xps'.split(' ')),
    archive: new Set('7z gz rar tar targz tgz zip'.split(' '))
  };
  const formatInfo = {
    jpg: ['JPEG image', 'compact photographs and broad device compatibility', 'JPEG uses lossy compression and does not preserve transparency; repeated saves can soften detail.'],
    jpeg: ['JPEG image', 'compact photographs and broad device compatibility', 'JPEG uses lossy compression and does not preserve transparency; repeated saves can soften detail.'],
    png: ['PNG image', 'sharp graphics, screenshots and transparent backgrounds', 'PNG is lossless, but photographic files can be larger than JPEG or WebP.'],
    webp: ['WebP image', 'web graphics that need a good quality-to-size balance', 'Older applications may not accept WebP, so check the destination before choosing it.'],
    avif: ['AVIF image', 'efficient web images where modern browser support is expected', 'Some older software and upload forms cannot open AVIF files.'],
    heic: ['HEIC image', 'space-efficient photos from Apple devices', 'Compatibility varies across desktop software and web services.'],
    heif: ['HEIF image', 'space-efficient photos from supported cameras and phones', 'Compatibility varies across desktop software and web services.'],
    gif: ['GIF image', 'simple short animations and legacy web graphics', 'GIF is limited to 256 colours per frame and can become large for detailed animation.'],
    svg: ['SVG vector image', 'logos, icons and illustrations that need to scale cleanly', 'SVG is vector markup; converting it to a raster format fixes a chosen pixel size.'],
    ico: ['ICO icon', 'Windows icons and favicons with one or more embedded sizes', 'ICO is intended for icons rather than general-purpose photographs.'],
    bmp: ['BMP image', 'older Windows applications and straightforward uncompressed images', 'BMP files are often much larger than modern compressed image formats.'],
    mp3: ['MP3 audio', 'music and spoken audio for broad playback support', 'MP3 is lossy; re-encoding an existing MP3 can reduce quality further.'],
    aac: ['AAC audio', 'efficient lossy audio for phones and streaming workflows', 'Some older players or editing tools may prefer MP3 or WAV.'],
    ogg: ['OGG audio', 'open-web audio workflows and supported media players', 'OGG support is less universal in consumer hardware and editing software.'],
    opus: ['Opus audio', 'voice, calls and efficient streaming at low bitrates', 'Some older devices and media applications do not support Opus.'],
    wav: ['WAV audio', 'editing, archiving and workflows that benefit from uncompressed audio', 'Uncompressed WAV can consume much more storage than a compressed audio format.'],
    flac: ['FLAC audio', 'lossless archiving with smaller files than uncompressed WAV in many cases', 'FLAC is not supported by every older player or publishing platform.'],
    aiff: ['AIFF audio', 'uncompressed audio workflows common in some Apple and studio tools', 'AIFF files can be large and are not as universally supported as MP3.'],
    wma: ['WMA audio', 'legacy Windows media libraries', 'WMA support is limited in some modern browsers, phones and editing tools.'],
    mp4: ['MP4 video', 'sharing and playback across phones, browsers and common platforms', 'MP4 is a container; codec support and re-encoding settings still affect playback and quality.'],
    mov: ['MOV video', 'QuickTime and camera-editing workflows', 'Some destinations handle MP4 more consistently than MOV.'],
    webm: ['WebM video', 'web playback and browser-focused delivery', 'WebM is not accepted by every editor, device or upload service.'],
    avi: ['AVI video', 'legacy desktop applications and older media libraries', 'AVI can be bulky and may contain codecs unavailable on the target device.'],
    mkv: ['Matroska video', 'video files that need flexible track and subtitle support', 'Some televisions, browsers and upload services do not accept MKV.'],
    wmv: ['WMV video', 'older Windows playback and publishing workflows', 'WMV support is less consistent on non-Windows devices.'],
    flv: ['Flash Video', 'accessing or repackaging legacy Flash-era clips', 'FLV is obsolete for modern web playback and should usually be converted for sharing.'],
    pdf: ['PDF document', 'fixed-layout sharing and printing across different devices', 'PDF pages do not always convert back into fully editable document structure.'],
    docx: ['Word document', 'editable text documents and office collaboration', 'Fonts, page breaks and advanced layout may change when converted.'],
    txt: ['plain-text document', 'simple notes and text that must open almost anywhere', 'Plain text does not retain rich formatting, images or page layout.'],
    epub: ['EPUB ebook', 'reflowable reading on ebook readers and reading apps', 'Complex page layouts may not translate cleanly into a reflowable ebook.'],
    html: ['HTML document', 'web content and browser-readable text', 'External styles, scripts and embedded assets may not be included in a converted file.'],
    zip: ['ZIP archive', 'bundling files for common desktop and web workflows', 'Compression gains depend on the files; already-compressed media may barely shrink.'],
    tar: ['TAR archive', 'grouping files while retaining a Unix-friendly archive structure', 'TAR alone groups files but does not compress them.'],
    gz: ['GZIP-compressed file', 'compressing a single stream or pairing with TAR for folders', 'GZIP is not a multi-file archive format by itself.'],
    rar: ['RAR archive', 'working with archives created by RAR-compatible software', 'RAR extraction or creation is not supported by every browser tool.'],
    '7z': ['7z archive', 'high-compression archiving when the receiving software supports it', '7z compatibility is narrower than ZIP and compression can require more processing.']
  };
  const profileFor = value => {
    const key = slug(value);
    if (formatInfo[key]) return { family: Object.keys(familyFormats).find(family => familyFormats[family].has(key)) || 'file', label: formatInfo[key][0], use: formatInfo[key][1], tradeoff: formatInfo[key][2] };
    const family = Object.keys(familyFormats).find(candidate => familyFormats[candidate].has(key));
    const familyNames = { image: 'image', audio: 'audio', video: 'video', document: 'document', archive: 'archive' };
    return family
      ? { family, label: `${showFormat(value)} ${familyNames[family]} format`, use: `a workflow that accepts ${showFormat(value)}`, tradeoff: `support for ${showFormat(value)} depends on the application, codec and the file itself.` }
      : { family: 'other', label: showFormat(value), use: `a workflow that requires ${showFormat(value)}`, tradeoff: `the exact meaning and compatibility of ${showFormat(value)} can depend on the source application or measurement system.` };
  };
  const findUnit = value => {
    if (typeof UNITS === 'undefined') return null;
    const unitKey = input => String(input).toLowerCase()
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
      .replace(/[\(\)\[\].]/g, ' ').replace(/°/g, '')
      .replace(/[^a-z0-9µ]+/g, '').replace(/celsiusc$/, 'celsius').replace(/fahrenheitf$/, 'fahrenheit');
    const key = unitKey(value);
    for (const [category, units] of Object.entries(UNITS)) {
      for (const unit of units) {
        if ([unit.s, unit.n, `${unit.n}s`].some(alias => unitKey(alias) === key)) return { category, unit };
      }
    }
    const synonyms = {
      m: ['meter', 'meters', 'metre', 'metres'],
      km: ['kilometer', 'kilometers', 'kilometre', 'kilometres'],
      cm: ['centimeter', 'centimeters', 'centimetre', 'centimetres'],
      mm: ['millimeter', 'millimeters', 'millimetre', 'millimetres'],
      'µm': ['micrometer', 'micrometers', 'micrometre', 'micrometres', 'micron', 'microns'],
      ft: ['foot', 'feet'], in: ['inch', 'inches'], yd: ['yard', 'yards'], mi: ['mile', 'miles'],
      nmi: ['nautical mile', 'nautical miles'], kg: ['kilogram', 'kilograms'],
      lb: ['pound', 'pounds', 'lbs'], g: ['gram', 'grams'], oz: ['ounce', 'ounces'],
      L: ['liter', 'liters', 'litre', 'litres'],
      'gal (US)': ['us gallon', 'us gallons', 'gallon', 'gallons'],
      'gal (UK)': ['uk gallon', 'uk gallons', 'imperial gallon', 'imperial gallons'],
      'm²': ['square meter', 'square meters', 'square metre', 'square metres'],
      'km²': ['square kilometer', 'square kilometers', 'square kilometre', 'square kilometres'],
      'cm²': ['square centimeter', 'square centimeters', 'square centimetre', 'square centimetres'],
      'mm²': ['square millimeter', 'square millimeters', 'square millimetre', 'square millimetres'],
      'ft²': ['square foot', 'square feet'], 'in²': ['square inch', 'square inches'],
      'yd²': ['square yard', 'square yards'], 'mi²': ['square mile', 'square miles'],
      'm³': ['cubic meter', 'cubic meters', 'cubic metre', 'cubic metres'],
      'cm³': ['cubic centimeter', 'cubic centimeters', 'cubic centimetre', 'cubic centimetres'],
      '°C': ['celsius', 'celsius c'], '°F': ['fahrenheit', 'fahrenheit f'],
      K: ['kelvin'], '°R': ['rankine']
    };
    for (const [symbol, aliases] of Object.entries(synonyms)) {
      if (!aliases.some(alias => unitKey(alias) === key)) continue;
      const unit = Object.values(UNITS).flat().find(entry => entry.s === symbol);
      if (unit) {
        const category = Object.keys(UNITS).find(key => UNITS[key].includes(unit));
        return { category, unit };
      }
    }
    return null;
  };
  const isTimeZone = value => typeof TIME_ZONE_ALIASES !== 'undefined' &&
    Object.keys(TIME_ZONE_ALIASES).some(alias => slug(alias) === slug(value));
  const unitFrom = pair ? findUnit(from) : null;
  const unitTo = pair ? findUnit(to) : null;
  const timePair = pair && (isTimeZone(from) || isTimeZone(to) || toolId === 'time-converter');
  const conversionFamily = timePair ? 'time' : unitFrom && unitTo ? 'unit' : pair ? profileFor(from).family : activeTool && activeTool.cat || 'file';
  const fromProfile = pair ? profileFor(from) : null;
  const toProfile = pair ? profileFor(to) : null;
  const categoryLabel = { image: 'image', audio: 'audio', video: 'video', document: 'document', archive: 'archive', unit: 'measurement', time: 'time-zone', file: 'file' }[conversionFamily] || 'file';
  const targetAdvice = conversionFamily === 'unit' && unitTo
    ? `${toLabel} expresses a ${unitTo.category.toLowerCase()} measurement on the target scale, which is useful when your calculation, plan or reference uses that unit.`
    : timePair
      ? `${toLabel} expresses the same moment using the destination time-zone convention.`
      : toProfile
        ? `${toProfile.label} is useful for ${toProfile.use}.`
        : `Choose ${toLabel} when the receiving app, device or measurement task calls for that target.`;
  const targetTradeoff = conversionFamily === 'unit'
    ? unitFrom && unitFrom.category === 'Volume'
      ? 'Confirm whether the destination expects US or imperial measures; similarly named volume units can differ substantially.'
      : 'Rounding can matter in technical work, and the receiving form or specification may require a particular unit label.'
    : timePair
      ? 'Short zone abbreviations can be ambiguous, and daylight-saving transitions can change the offset or local clock time.'
      : toProfile
        ? toProfile.tradeoff
        : `${toLabel} may be more convenient for a specific device or workflow, but verify that the destination accepts it.`;
  const sameFamily = fromProfile && toProfile && fromProfile.family === toProfile.family;
  const similarity = conversionFamily === 'unit' && unitFrom && unitTo && unitFrom.category === unitTo.category
    ? `${fromLabel} and ${toLabel} are both ${unitFrom.category.toLowerCase()} measurements. They describe the same kind of quantity, but use different scales; the converter applies the relationship between those units.`
    : conversionFamily === 'unit'
      ? `${fromLabel} and ${toLabel} are not listed in the same measurement category. Check that the selected units represent the same kind of quantity before using a result.`
    : timePair
      ? `${fromLabel} and ${toLabel} are time-zone labels for expressing the same moment on different local clocks. Their offset can depend on the date and daylight-saving rules.`
      : sameFamily
        ? `${fromLabel} and ${toLabel} are both ${categoryLabel} formats, so they serve related workflows. The main difference is how each format stores or represents the content and which software accepts it.`
        : `${fromLabel} and ${toLabel} serve different roles in this ${categoryLabel} conversion: ${fromProfile ? fromProfile.use : 'the source contains the material you already have'}; ${toProfile ? toProfile.use : 'the target is selected for the destination workflow'}.`;
  const supportsPair = (() => {
    if (!pair) return false;
    if (conversionFamily === 'unit') return Boolean(unitFrom && unitTo && unitFrom.category === unitTo.category);
    if (timePair) return Boolean(isTimeZone(from) && isTimeZone(to));
    if (!activeTool || !activeTool.ins || !activeTool.outs) return false;
    const fromKey = slug(from), toKey = slug(to);
    const aliases = { jpeg: 'jpg', jpe: 'jpg', aif: 'aiff', oga: 'ogg', htm: 'html', markdown: 'md', qt: 'mov', targz: 'tgz' };
    const normalizeFormat = value => aliases[slug(value)] || slug(value);
    return activeTool.ins.some(value => normalizeFormat(value) === normalizeFormat(fromKey)) &&
      activeTool.outs.some(value => normalizeFormat(value) === normalizeFormat(toKey));
  })();
  const unitUseCases = {
    Length: 'compare travel distances, room measurements or material cut lengths.',
    Mass: 'check package weights, ingredient quantities or shipping specifications.',
    Temperature: 'translate weather readings, recipe settings or lab values between scales.',
    Volume: 'adapt liquid quantities for recipes, containers or equipment with regional unit labels.',
    Area: 'estimate floor, land or surface measurements while keeping squared units distinct from length.',
    Speed: 'compare road speeds, vehicle readings or engineering specifications.',
    Time: 'convert durations for schedules, billing or elapsed-time calculations.',
    Data: 'compare storage requirements and check whether the target uses decimal or binary prefixes.',
    Energy: 'align energy ratings, consumption figures or engineering calculations.',
    Power: 'compare appliance ratings, motor output or equipment specifications.',
    Pressure: 'translate tyre, weather or process readings while checking the required reference unit.',
    Angle: 'convert drawing, navigation or geometry values between degrees and radians.',
    Frequency: 'compare signal, rotation or clock rates using the required time base.',
    'Fuel economy': 'compare vehicle efficiency figures while checking whether the scale is reciprocal.'
  };
  const pairUseCases = () => {
    if (conversionFamily === 'unit' && unitFrom) {
      return [
        `Use this ${fromLabel} to ${toLabel} conversion to ${unitUseCases[unitFrom.category] || 'prepare a value for a calculation or specification that uses the target unit.'}`,
        `It is useful when a form, plan, report or specification requires ${toLabel} but your starting value is in ${fromLabel}.`
      ];
    }
    if (timePair) {
      return [
        `Use ${fromLabel} to ${toLabel} when coordinating a meeting, trip or deadline between people or services using those zones.`,
        'It is most useful when you know the event date and need the destination calendar day as well as the local clock time.'
      ];
    }
    const sourceFamily = fromProfile && fromProfile.family;
    const targetFamily = toProfile && toProfile.family;
    if (sourceFamily === 'video' && targetFamily === 'audio') {
      return [
        `Use ${fromLabel} to ${toLabel} to keep the soundtrack from a clip when you do not need its picture.`,
        'This can suit a lecture, interview, music performance or voice note; confirm the source contains the audio track you want.'
      ];
    }
    if (slug(to) === 'gif') {
      return [
        `Use ${fromLabel} to GIF to make a short looping preview, instruction clip or animated post.`,
        'Keep the segment brief and check frame rate and dimensions so the animation stays practical to view and share.'
      ];
    }
    if (targetFamily === 'image' && ['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(slug(to))) {
      return [
        `Use ${fromLabel} to ${toLabel} to prepare a picture for a website, form or application that requests ${toLabel}.`,
        'Choose the target with the destination in mind: transparency, photographic detail and broad compatibility can lead to different choices.'
      ];
    }
    if (targetFamily === 'document' && slug(to) === 'pdf') {
      return [
        `Use ${fromLabel} to ${toLabel} when you need a shareable or print-ready document from the source.`,
        'This is useful for submissions and review copies where a stable page layout matters more than editing the original content.'
      ];
    }
    if (targetFamily === 'document' && ['docx', 'odt', 'rtf'].includes(slug(to))) {
      return [
        `Use ${fromLabel} to ${toLabel} when the next step is editing or reusing the document text.`,
        'After conversion, review page breaks, fonts, tables and images in the target editor before sending the file.'
      ];
    }
    if (targetFamily === 'audio') {
      return [
        `Use ${fromLabel} to ${toLabel} when the target player, editor or publishing service expects ${toLabel}.`,
        'Common situations include preparing a podcast or recording for playback; choose settings appropriate to speech or music.'
      ];
    }
    if (targetFamily === 'video') {
      return [
        `Use ${fromLabel} to ${toLabel} when a device, editor or website requires the target video format.`,
        'This is useful for sharing or importing a clip across apps, but check codec support and picture dimensions at the destination.'
      ];
    }
    if (targetFamily === 'archive') {
      return [
        `Use ${fromLabel} to ${toLabel} when you need to package files for software that accepts the target archive.`,
        'This can help with transfer or storage; verify the archive contents before deleting or replacing the source.'
      ];
    }
    if (targetFamily === 'document') {
      return [
        `Use ${fromLabel} to ${toLabel} when a reader, publishing workflow or document editor requires ${toLabel}.`,
        'Check that page structure, embedded media and text remain usable in the destination application.'
      ];
    }
    return [
      `Use ${fromLabel} to ${toLabel} when a recipient, device or workflow specifically requires ${toLabel}.`,
      `Keep the ${fromLabel} original until you have confirmed the converted result works in its intended destination.`
    ];
  };
  const pairAdvancedTips = () => {
    if (conversionFamily === 'unit') {
      const tips = [
        'Keep enough significant digits during intermediate calculations and round only when presenting the final value.',
        `Check the selected category and unit symbols before copying a ${toLabel} result.`
      ];
      if (unitFrom && unitFrom.category === 'Temperature') tips.push('Temperature scales include offsets as well as scale factors; do not convert them by simple multiplication.');
      if (unitFrom && unitFrom.category === 'Fuel economy') tips.push('Fuel-economy scales can run in opposite directions: a higher miles-per-gallon value means lower fuel use per distance.');
      if (unitFrom && unitFrom.category === 'Data') tips.push('Do not treat KB and KiB as interchangeable: decimal and binary prefixes represent different byte counts.');
      if (unitFrom && unitFrom.category === 'Volume') tips.push('Check US versus imperial units explicitly; a US gallon and an imperial gallon have different volumes.');
      if (unitFrom && unitFrom.category === 'Area') tips.push('Area factors are squared: verify that both labels are area units, not the corresponding lengths.');
      return tips;
    }
    if (timePair) {
      return [
        'Use a named city or region when possible; abbreviations such as CST can refer to more than one zone.',
        'Check the destination date after conversion because a large offset can move an event to the previous or following day.',
        'For events near daylight-saving changes, verify the local time with the destination calendar because an hour can repeat or be skipped.'
      ];
    }
    const tips = [
      `Confirm the downloaded ${toLabel} file opens in the exact app or service that requested it.`,
      'Keep the original file until the converted copy has been checked; renaming an extension does not convert the underlying data.'
    ];
    const sourceFamily = fromProfile && fromProfile.family;
    const targetFamily = toProfile && toProfile.family;
    if (sourceFamily === 'image' || targetFamily === 'image') {
      if (['jpg', 'jpeg'].includes(slug(to))) tips.push('JPEG cannot preserve transparency; choose a background colour first if the source contains transparent areas.');
      if (slug(from) === 'svg' && targetFamily === 'image') tips.push('For SVG raster output, select pixel dimensions or scale based on the largest size where the image will be displayed.');
      if (slug(to) === 'gif') tips.push('GIF uses a limited colour palette; short segments, smaller dimensions and a modest frame rate can help keep the result manageable.');
      else if (slug(from) === 'gif') tips.push('A non-animated target may preserve only one GIF frame; check the result if motion matters.');
      if (['jpg', 'jpeg', 'webp', 'avif'].includes(slug(from)) && ['jpg', 'jpeg', 'webp', 'avif'].includes(slug(to))) tips.push('Avoid repeated lossy round-trips; convert from the highest-quality original and compare fine edges at full size.');
    }
    if (sourceFamily === 'audio' || targetFamily === 'audio') {
      tips.push('For lossy audio outputs, start from the best source available and avoid increasing bitrate as a substitute for lost quality.');
      tips.push('When the controls allow it, match sample rate and channel count to the destination rather than changing them without a need.');
    }
    if (sourceFamily === 'video' || targetFamily === 'video') {
      tips.push('Do not upscale beyond the source dimensions; use a lower resolution or shorter trim when file size or processing time is the priority.');
      tips.push(slug(to) === 'gif'
        ? 'Check the animation loop, frame pacing and clip duration; GIF output does not carry the source audio track.'
        : 'Check frame rate, audio presence and clip duration after conversion, especially when preparing a file for upload.');
    }
    if (sourceFamily === 'document' || targetFamily === 'document') {
      tips.push('Compare page count, headings, tables and line breaks in the output; fixed-layout and editable formats preserve different things.');
      if (slug(from) === 'pdf' && ['docx', 'odt', 'rtf'].includes(slug(to))) tips.push('A scanned PDF may need OCR before its page image can become selectable, editable text.');
    }
    if (sourceFamily === 'archive' || targetFamily === 'archive') {
      tips.push('Check the file list and extract a test copy before sharing an archive; changing archive containers does not repair damaged files.');
      if (slug(to) === 'zip') tips.push('Already-compressed photos, audio and video may not shrink further when placed in ZIP.');
    }
    return tips;
  };
  const toolAdvancedTips = () => {
    const view = activeTool && activeTool.view || '';
    if (view === 'unit') return [
      'Check the category and full unit labels before copying a value; regional variants such as US and imperial measures can differ.',
      'Keep full precision during intermediate calculations and round only to the precision required by the final task.',
      'Use Swap to confirm that reversing the conversion returns the original value within the displayed precision.'
    ];
    if (view === 'time') return [
      'Prefer named regions over ambiguous abbreviations when setting up a schedule.',
      'Include the event date so daylight-saving rules and calendar-day rollover are handled.',
      "Verify critical meetings or deadlines against the destination region's local calendar."
    ];
    const tips = [
      `For ${name}, test one representative file first and confirm the result before processing a larger batch.`,
      'Keep a backup of the source and verify the downloaded output in its destination app.'
    ];
    const id = toolId || '';
    if (/compress/i.test(name) || activeTool && activeTool.compress) {
      if (/png/i.test(name)) {
        tips.push('For PNG palette reduction, inspect gradients and transparency edges for colour banding or halos.');
      } else {
        tips.push('For lossy media, lower quality or dimensions gradually and compare the result; a smaller file is not automatically a better result.');
      }
      tips.push('If the source is already compressed, compare it with the original rather than repeatedly compressing the same output.');
    }
    if (view === 'imgcompress') {
      tips.push('Resize to the dimensions the destination needs before targeting a file size; pixel count often affects quality more than a small quality-slider adjustment.');
    }
    if (/video|gif|trim/i.test(id) || activeTool && activeTool.cat === 'media') {
      if (/audio|mp3|wav|ogg/i.test(`${id} ${name}`)) {
        tips.push('Choose bitrate and channel count for the listening context; mono can be appropriate for speech, while music may need stereo.');
        tips.push('Leave the browser tab open for long recordings and compare the output duration with the source.');
      } else {
        tips.push('Choose output resolution and frame rate for the destination instead of preserving unnecessarily high settings.');
        tips.push('Leave the browser tab open while processing long clips and check the audio track in the finished file.');
      }
    }
    if (/pdf|document|ebook/i.test(id) || activeTool && activeTool.cat === 'docs') {
      tips.push('Inspect page order, text selection and layout after processing, particularly for scanned or image-heavy documents.');
      tips.push('For sensitive files, confirm the operation in the browser and avoid uploading the result to unrelated services.');
    }
    if (/image|color|crop|rotate|flip|collage|round|bg-/i.test(id) || activeTool && activeTool.cat === 'image') {
      tips.push('Preview transparency, crop edges and dimensions at full size before saving, especially for logos and product images.');
      tips.push('Use a lossless output when you need transparency or plan to edit the image again.');
    }
    if (/unit|time|pst-to-est|cst-to-est/i.test(id)) {
      tips.push('Check the category and full unit or region label before copying a value; abbreviations and similarly named units can be ambiguous.');
      tips.push('For critical calculations or schedules, verify the result against the relevant specification and date.');
    }
    if (/zip|archive/i.test(id) || activeTool && activeTool.view === 'zip') {
      tips.push('Check the archive listing and extract a small test copy before sharing or deleting the input files.');
      tips.push('Already-compressed media usually gains little from another archive compression pass.');
    }
    return [...new Set(tips)];
  };
  const toolUseCases = () => {
    if (activeTool && activeTool.view === 'unit') return [
      `Use ${name} when a measurement, recipe, shipping label or specification uses a different unit from the value you have.`,
      'It is useful for checking regional unit variants, comparing values across a category or preparing a result for a form.'
    ];
    if (activeTool && activeTool.view === 'time') return [
      `Use ${name} to coordinate a meeting, trip or deadline between locations, or to interpret a date-based timestamp.`,
      'It is most useful when you know the event date and need to check both the destination clock time and calendar day.'
    ];
    if (/api/i.test(name)) return [
      `Use the ${name} catalog entry to find the related browser workflow and review its available controls.`,
      'This site provides a browser interface rather than a public API endpoint for automated integrations.'
    ];
    if (activeTool && activeTool.desc) {
      const description = activeTool.desc.trim();
      const sentence = description.charAt(0).toLowerCase() + description.slice(1);
      const action = /^(convert|turn|make|shrink|reduce|pick|crop|cut|rotate|flip|round|remove|draw|arrange|click|combine|split|extract|compress|resize|edit|sign|protect|unlock|organize|render|annotate)\b/i.test(description);
      return action
        ? [`Use ${name} when you need to ${sentence}`, 'It is a good fit when the options on this page match the destination requirements and you want to process the file locally.']
        : [`Use ${name} for ${sentence.charAt(0).toLowerCase() + sentence.slice(1)}`, 'It is a good fit when the options on this page match the destination requirements and you want to process the file locally.'];
    }
    return [
      `Use ${name} when the task or destination specifically calls for that catalog option.`,
      'Confirm the operation is present in the page controls before preparing important files.'
    ];
  };
  const toolHowToSteps = () => {
    if (activeTool && activeTool.view === 'unit') return [
      'Choose a measurement category, then enter a value in the From field.',
      'Select the source and destination units; the result updates as you type.',
      'Use Swap or Copy as needed and check the full unit labels before using the value.'
    ];
    if (activeTool && activeTool.view === 'time') return [
      'Enter the date and time or timestamp in the relevant input field.',
      'Choose the source and destination zone or time format shown on the page.',
      'Check the converted date and any daylight-saving adjustment before scheduling.'
    ];
    if (activeTool && activeTool.view === 'zip') return [
      'Select the files or folder you want to package.',
      'Choose the compression option shown on the page, if one is available.',
      'Create and download the archive, then check its file list before sharing.'
    ];
    if (activeTool && activeTool.view === 'imgcompress') return [
      'Add a supported image using the drop area or file picker.',
      'Set a target size only when the destination requires one; adjust dimensions or colour options as needed.',
      'Compare the result and confirm transparency and detail before downloading.'
    ];
    if (activeTool && activeTool.ins && activeTool.outs) return [
      `Add a supported source file${activeTool.ins.length ? ` such as ${activeTool.ins.slice(0, 5).join(', ')}` : ''}.`,
      `Choose an output${activeTool.outs.length ? ` such as ${activeTool.outs.slice(0, 5).join(', ')}` : ''} and adjust the relevant options.`,
      'Run the conversion, inspect the result and download it.'
    ];
    return [
      `Provide the input requested by ${name} using the controls on this page.`,
      'Adjust the operation-specific options and review the preview or status message.',
      'Run the operation, inspect the result and save it locally.'
    ];
  };
  const toolCapabilitySummary = () => {
    if (activeTool && activeTool.ins && activeTool.outs) {
      return `The current page accepts formats such as ${activeTool.ins.slice(0, 8).join(', ')} and offers outputs such as ${activeTool.outs.slice(0, 8).join(', ')}. The selector is the source of truth for supported choices.`;
    }
    if (activeTool && activeTool.view === 'unit') return 'The category, From and To controls determine the available measurement units; calculations update locally.';
    if (activeTool && activeTool.view === 'time') return 'The date, time-zone and timestamp controls determine which time conversions are available.';
    if (activeTool && activeTool.view === 'imgcompress') return 'The image controls expose target size, colour, dithering and dimension options for this compression workflow.';
    if (activeTool && activeTool.view === 'zip') return 'The page packages the files or folders you select; check the displayed options and resulting archive listing.';
    if (activeTool && activeTool.view) return `This page provides controls for the ${name} operation. Follow the labels shown and verify the resulting file before relying on it.`;
    return 'Catalog names may describe a wider set of requested operations than the current browser tool implements.';
  };
  const toolAdvantages = () => {
    if (/api/i.test(name)) return [
      'An API is intended for software-to-software integration.',
      'This catalog link opens the browser tool, not a public API endpoint; do not send automated requests to it.'
    ];
    if (activeTool && activeTool.view === 'unit') return [
      'The result updates locally as you enter a value, and the page can show equivalent values across the selected category.',
      'Check unit names and rounding because regional variants can use different scales.'
    ];
    if (activeTool && activeTool.view === 'time') return [
      'Date-aware conversion makes it easier to coordinate schedules across time zones.',
      'The result depends on the selected date and zone; daylight-saving transitions can change the local time or date.'
    ];
    if (activeTool && activeTool.view === 'imgcompress') return [
      'Palette, dimensions and target-size controls let you balance PNG file size against image detail.',
      'More aggressive palette reduction can introduce visible banding, especially in gradients.'
    ];
    if (activeTool && activeTool.view) return [
      `The page provides controls dedicated to the ${name} operation and lets you review the result before saving.`,
      'The available settings are specific to this workflow; verify the output in its intended destination.'
    ];
    if (activeTool) return [
      'The browser-based workflow lets you inspect the available settings before processing and download the result directly to your device.',
      `The trade-off depends on the source material and the options available for ${name}.`
    ];
    return [
      'The browser-based workflow can be inspected before use and does not upload files when an implemented tool is available.',
      `This catalog entry may describe an operation that is not available in the linked controls for ${name}.`
    ];
  };
  const toolLimitations = () => {
    if (/api/i.test(name)) return [
      'This is a catalog guide, not a hosted API endpoint or integration service.',
      'Use the available browser controls manually; no public API is provided.'
    ];
    if (activeTool && activeTool.view === 'unit') return [
      'Only the categories and units listed in the page controls can be selected.',
      'Results have finite numeric precision; apply task-appropriate rounding.'
    ];
    if (activeTool && activeTool.view === 'time') return [
      'Available zone entries and rules may not resolve ambiguous abbreviations to the location you intended.',
      'Verify critical schedules around daylight-saving changes and date boundaries.'
    ];
    if (activeTool && activeTool.view === 'imgcompress') return [
      'Palette reduction can alter colour detail, and target dimensions or size may not suit every destination.',
      'Large images and batches depend on the memory available to the browser.'
    ];
    if (activeTool && activeTool.view) return [
      `The page is limited to the controls and operations provided for ${name}.`,
      'Large files or batches may take longer or exceed available browser memory.'
    ];
    if (activeTool) return [
      'Processing occurs in the browser, so available memory and codec support vary by device.',
      'Check the controls for supported options and inspect the output before relying on it.'
    ];
    return [
      'Processing occurs in the browser, so available memory and codec support vary by device.',
      'Some catalog entries are discovery suggestions rather than separately implemented converters. The page controls show the operations that are available now.'
    ];
  };
  const toolSuggestions = () => {
    if (activeTool && activeTool.view === 'imgcompress') return [
      'Leave the target size off unless a form or upload service sets a strict limit.',
      'Use a small test image to compare palette, dithering and transparency settings before processing a batch.'
    ];
    if (activeTool && activeTool.view === 'unit') return [
      'Use the category matching the quantity and check the full unit name, especially for regional variants.',
      'Keep extra precision during calculations and round only when presenting the final value.'
    ];
    if (activeTool && activeTool.view === 'time') return [
      'Prefer named regions over ambiguous abbreviations when setting up a schedule.',
      'Include the date when converting time zones so daylight-saving rules and date rollover are handled.'
    ];
    if (activeTool && activeTool.ins && activeTool.outs) return [
      'Start with a copy of the original and a representative sample before processing a large batch.',
      'Check the output in the application or device where you plan to use it.',
      'If the exact format is not offered in the selector, choose a supported alternative rather than renaming the extension.'
    ];
    return [
      'Start with a copy of the original file and a small sample when testing unfamiliar settings.',
      'Confirm the operation and output in the intended destination before processing a larger batch.'
    ];
  };
  const summary = pair
    ? conversionFamily === 'unit'
      ? `Explore ${fromLabel} to ${toLabel} unit conversion: compare scales, precision and practical uses.`
      : timePair
        ? `Explore ${fromLabel} to ${toLabel} time-zone conversion, including date changes and daylight-saving considerations.`
        : `Explore ${fromLabel} to ${toLabel}: compare format compatibility, strengths, trade-offs and practical settings before converting.`
    : `${name} guide: learn what this catalog option is for, how to use its converter page and what to check before you begin.`;
  const pageTitle = `${pair ? `${fromLabel} to ${toLabel}` : name} | Converter Lab`;
  const pageDescription = summary.length > 158 ? `${summary.slice(0, 155).trimEnd()}...` : summary;

  document.title = pageTitle;
  const setMeta = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.content = value;
  };
  setMeta('meta[name="description"]', pageDescription);
  setMeta('meta[property="og:title"]', pageTitle);
  setMeta('meta[property="og:description"]', pageDescription);
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    const url = new URL(location.href);
    url.hash = '';
    canonical.href = url.href;
  }
  setMeta('meta[property="og:url"]', canonical ? canonical.href : location.href);

  const heading = document.querySelector('#main h1');
  if (heading) heading.textContent = pair ? `${fromLabel} to ${toLabel}` : name;
  const lead = document.querySelector('#main > .lead');
  if (lead) lead.textContent = summary;
  document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
    const schema = JSON.parse(script.textContent);
    if (schema['@type'] === 'WebApplication') {
      schema.name = name;
      schema.description = pageDescription;
      schema.url = canonical ? canonical.href : location.href;
      script.textContent = JSON.stringify(schema);
    } else if (schema['@type'] === 'BreadcrumbList' && schema.itemListElement.length) {
      schema.itemListElement[schema.itemListElement.length - 1].name = name;
      script.textContent = JSON.stringify(schema);
    }
  });

  const article = document.createElement('article');
  article.className = 'seo catalog-guide';
  const section = (title, paragraphs, bullets) => {
    const element = document.createElement('section');
    const h2 = document.createElement('h2');
    h2.textContent = title;
    element.append(h2);
    (paragraphs || []).forEach(text => {
      const p = document.createElement('p');
      p.textContent = text;
      element.append(p);
    });
    if (bullets && bullets.length) {
      const list = document.createElement('ul');
      bullets.forEach(text => {
        const li = document.createElement('li');
        li.textContent = text;
        list.append(li);
      });
      element.append(list);
    }
    article.append(element);
  };

  section(`How to use ${pair ? `${fromLabel} to ${toLabel}` : name}`, [], pair
    ? conversionFamily === 'unit'
      ? [`Choose the ${unitFrom ? unitFrom.category : 'matching'} category and enter the value in ${fromLabel}.`, `Select ${toLabel} as the destination unit; the result updates from the same underlying quantity.`, 'Use Swap to reverse the direction or Copy to save the displayed result.']
      : timePair
        ? [`Enter the date and time in the ${fromLabel} zone.`, `Choose ${toLabel} as the destination zone and review the converted date as well as the clock time.`, 'Check daylight-saving changes for the date you are planning.']
          : [`Add ${/^(?:[aeiou]|[fhlmnrsx])/i.test(fromLabel) ? 'an' : 'a'} ${fromLabel} file using the drop area or file picker.`, `Check the output selector and choose ${toLabel} if it is available.`, 'Review any quality, size, timing or page options shown for this converter.', 'Run the conversion, inspect the result and download it before closing the page.']
    : toolHowToSteps());

  if (pair) {
    section(`Similarities and differences: ${fromLabel} vs ${toLabel}`, [similarity]);
    section(`Advantages and disadvantages of ${toLabel}`, [targetAdvice, targetTradeoff]);
    section('Trade-offs to consider', conversionFamily === 'unit'
      ? [
        'Unit conversion changes how a quantity is expressed, not the physical quantity itself.',
        'Displayed precision is finite; use the unit labels and an appropriate rounding level for the task.'
      ]
      : timePair
        ? [
          'A time-zone conversion can land on a different calendar date, not just a different hour.',
          'Abbreviations may represent multiple regions; use named locations for scheduling when possible.'
        ]
        : [
          fromProfile ? `Source format: ${fromProfile.label} is commonly used for ${fromProfile.use}. ${fromProfile.tradeoff}` : `Keep an untouched copy of the ${from} source in case you need to try another output.`,
          fromProfile && toProfile && fromProfile.family === toProfile.family
            ? `Changing from ${fromLabel} to ${toLabel} can alter compression, quality, metadata or compatibility even when both formats contain the same media type.`
            : `A conversion between ${fromLabel} and ${toLabel} can change structure or remove features that the target format cannot represent.`
        ]);
    section('When this conversion is a good choice', [
      `Choose ${fromLabel} to ${toLabel} when your next app, device or recipient specifically needs ${toLabel}.`,
      conversionFamily === 'unit'
        ? `Use ${toLabel} when a form, report, specification or calculation expects that unit; follow the relevant technical standard when precision is critical.`
        : timePair
          ? 'Use the date as well as the time when scheduling across regions, because daylight-saving changes can alter the offset.'
          : `For a one-off conversion, keep the original ${fromLabel} file and compare the downloaded ${toLabel} result before sharing or replacing it.`
    ]);
    section('Availability and limitations', [
      supportsPair
        ? conversionFamily === 'unit'
        ? `Both ${fromLabel} and ${toLabel} are available in the ${unitFrom.category} category on this page. The displayed value is calculated locally.`
        : timePair
          ? `Both ${fromLabel} and ${toLabel} are recognized time-zone entries on this page. Results use the selected date and the available time-zone rules.`
          : `The current converter page lists ${fromLabel} as an input and ${toLabel} as an output. Actual results still depend on file contents, browser support and available device memory.`
        : `This catalog entry describes ${fromLabel} to ${toLabel}, but this shared page may not currently offer that exact pair. If ${toLabel} is missing from the output selector, use a different supported route or keep the source unchanged.`,
      timePair
        ? 'Short time-zone abbreviations can be ambiguous between regions. Prefer a named city or region and verify the calendar date around daylight-saving transitions.'
        : conversionFamily === 'unit'
        ? 'Check that both units belong to the same category and watch for regional variants such as US and imperial measures.'
          : 'Some conversions require re-encoding and may reduce quality or change metadata. Large files can take longer or exceed available browser memory.'
    ]);
  } else {
    const category = activeTool && activeTool.cat || 'utility';
    section(`About ${name}`, [
      activeTool && activeTool.desc ? activeTool.desc : `${name} is listed in the Converter Lab catalog. This page opens the closest available ${category} workflow; check its controls to confirm the exact operation is available.`,
      toolCapabilitySummary()
    ]);
    section('Advantages and trade-offs', toolAdvantages());
    section('Suggestions for use', toolSuggestions());
    section('Limitations', toolLimitations());
  }

  section('Advanced tips', [], pair ? pairAdvancedTips() : toolAdvancedTips());
  section('Practical use cases', [], pair ? pairUseCases() : toolUseCases());

  const privacy = document.createElement('p');
  privacy.className = 'updated';
  privacy.textContent = 'Calculations and file processing run in your browser when you use Converter Lab tools. Keep the original until you have checked the result.';
  article.append(privacy);
  const existingGuide = document.querySelector('#main article.seo');
  const app = document.querySelector('#main #app');
  if (existingGuide) existingGuide.replaceWith(article);
  else if (app) app.after(article);
  else document.querySelector('#main')?.append(article);
})();
