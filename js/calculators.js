'use strict';

function calculatorField(label, id, value, update, min = '0', step = 'any') {
  return h('label', { class: 'fld' },
    h('span', { class: 'lbl' }, label),
    h('input', { id, type: 'number', min, step, value, oninput: update }));
}

function calculatorResult(id) {
  return h('p', { id, class: 'note', 'aria-live': 'polite' });
}

function calculatorValue(field) {
  return Number(field.querySelector('input').value);
}

EXTRA_VIEWS.aspect = () => {
  const result = calculatorResult('aspectResult');
  let width, height, target, axis;
  const update = () => {
    const w = calculatorValue(width), hgt = calculatorValue(height), size = calculatorValue(target);
    if (![w, hgt, size].every(Number.isInteger) || w < 1 || hgt < 1 || size < 1) {
      result.textContent = 'Enter positive whole-number pixel dimensions.';
      return;
    }
    let a = w, b = hgt;
    while (b) [a, b] = [b, a % b];
    const outWidth = axis.value === 'width' ? size : Math.round(size * w / hgt);
    const outHeight = axis.value === 'height' ? size : Math.round(size * hgt / w);
    result.textContent = `Aspect ratio: ${w / a}:${hgt / a}. Matching dimensions: ${outWidth} × ${outHeight} px.`;
  };
  width = calculatorField('Source width (px)', 'aspectWidth', '1920', update, '1', '1');
  height = calculatorField('Source height (px)', 'aspectHeight', '1080', update, '1', '1');
  target = calculatorField('Target dimension (px)', 'aspectTarget', '1280', update, '1', '1');
  axis = h('select', { id: 'aspectAxis', onchange: update },
    h('option', { value: 'width', selected: true }, 'Set target width'),
    h('option', { value: 'height' }, 'Set target height'));
  app.replaceChildren(
    h('div', { class: 'card pad' },
      h('h2', null, 'Calculate proportional dimensions'),
      h('div', { class: 'calculator-fields' }, width, height, target,
        h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Calculate from'), axis)),
      result,
      h('p', { class: 'muted' }, 'The calculator preserves the source ratio. Crop the image if you need a different shape; stretching can distort it.')),
    h('p', { class: 'note' }, 'Runs locally in your browser. No image upload is needed.'));
  update();
};

EXTRA_VIEWS.contrast = () => {
  const result = calculatorResult('contrastResult');
  let foreground, background;
  const luminance = hex => {
    const channels = hex.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16) / 255);
    const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const update = () => {
    const ratio = (Math.max(luminance(foreground.value), luminance(background.value)) + 0.05) /
      (Math.min(luminance(foreground.value), luminance(background.value)) + 0.05);
    result.textContent = `Contrast: ${ratio.toFixed(2)}:1. WCAG AA: ${ratio >= 4.5 ? 'passes' : 'fails'} for normal text and ${ratio >= 3 ? 'passes' : 'fails'} for large text. WCAG AAA: ${ratio >= 7 ? 'passes' : 'fails'} for normal text and ${ratio >= 4.5 ? 'passes' : 'fails'} for large text.`;
  };
  foreground = h('input', { id: 'contrastForeground', type: 'color', value: '#1f2937', oninput: update });
  background = h('input', { id: 'contrastBackground', type: 'color', value: '#ffffff', oninput: update });
  app.replaceChildren(
    h('div', { class: 'card pad' },
      h('h2', null, 'Choose text and background colors'),
      h('div', { class: 'calculator-fields' },
        h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Text color'), foreground),
        h('label', { class: 'fld' }, h('span', { class: 'lbl' }, 'Background color'), background)),
      result,
      h('p', { class: 'muted' }, 'Large text means at least 18 pt regular or 14 pt bold. This check covers text contrast only; it is not a full accessibility audit.')),
    h('p', { class: 'note' }, 'Runs locally in your browser. No colors or files are sent anywhere.'));
  update();
};

EXTRA_VIEWS.bitrate = () => {
  const result = calculatorResult('bitrateResult');
  let minutes, seconds, size, audio;
  const update = () => {
    const duration = calculatorValue(minutes) * 60 + calculatorValue(seconds);
    const megabytes = calculatorValue(size), audioKbps = calculatorValue(audio);
    if (![duration, megabytes, audioKbps].every(Number.isFinite) || duration <= 0 || megabytes <= 0 || audioKbps < 0) {
      result.textContent = 'Enter a positive duration and target size, and a non-negative audio bitrate.';
      return;
    }
    const totalKbps = megabytes * 8000 / duration;
    const videoKbps = totalKbps * 0.95 - audioKbps;
    result.textContent = videoKbps > 0
      ? `Starting video bitrate: about ${Math.round(videoKbps)} kb/s. This reserves 5% for container overhead and subtracts ${Math.round(audioKbps)} kb/s audio from the target of about ${Math.round(totalKbps)} kb/s total.`
      : 'The target is too small for the selected duration and audio bitrate. Increase the file size or reduce the audio bitrate.';
  };
  minutes = calculatorField('Duration (minutes)', 'bitrateMinutes', '1', update, '0', '1');
  seconds = calculatorField('Additional seconds', 'bitrateSeconds', '0', update, '0', '1');
  size = calculatorField('Target file size (decimal MB)', 'bitrateSize', '10', update, '0.01');
  audio = calculatorField('Audio bitrate (kb/s)', 'bitrateAudio', '128', update, '0', '1');
  app.replaceChildren(
    h('div', { class: 'card pad' },
      h('h2', null, 'Estimate a starting video bitrate'),
      h('div', { class: 'calculator-fields' }, minutes, seconds, size, audio),
      result,
      h('p', { class: 'muted' }, 'This is an estimate, not a guaranteed file size. Codec, scene complexity and container overhead affect the final result; check the exported file.')),
    h('p', { class: 'note' }, 'Runs locally in your browser. No video is needed to calculate an estimate.'));
  update();
};

EXTRA_VIEWS.grayscale = tool => renderEditor(tool, {
  defaults: () => ({ ...COLOR_DEF(), gray: 100 }),
  suffix: '-grayscale',
  apply: (canvas, options) => colorFlipApply(canvas, options),
  controls: (options, api) => h('div', null,
    h('p', { class: 'muted' }, 'Grayscale is applied locally. Lower the amount to retain some original color.'),
    api.F.range('Grayscale amount', 'gray', 0, 100, value => value + '%'))
});
