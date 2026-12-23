(() => {
  const source = document.getElementById('sourcePreview');
  const sourceDetails = document.getElementById('sourceDetails');
  const output = document.getElementById('outputPreview');
  const outputEmpty = document.getElementById('outputEmpty');
  const outputDetails = document.getElementById('outputDetails');
  const fileInput = document.getElementById('demoFile');
  const quality = document.getElementById('demoQuality');
  const qualityValue = document.getElementById('qualityValue');
  const convertButton = document.getElementById('convertImage');
  const sampleButton = document.getElementById('useSample');
  const download = document.getElementById('downloadImage');
  const status = document.getElementById('demoStatus');

  let activeFile = null;
  let activeObjectUrl = null;
  let pendingObjectUrl = null;
  let outputObjectUrl = null;
  let loadId = 0;
  let conversionId = 0;

  function setStatus(message, isError) {
    status.textContent = message;
    status.dataset.state = isError ? 'error' : 'ready';
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} bytes`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function clearOutput(message) {
    if (outputObjectUrl) URL.revokeObjectURL(outputObjectUrl);
    outputObjectUrl = null;
    output.hidden = true;
    outputEmpty.hidden = false;
    outputDetails.textContent = message;
    download.hidden = true;
    download.removeAttribute('href');
  }

  function loadSource(url, file, objectUrl) {
    const requestId = ++loadId;
    conversionId += 1;
    convertButton.disabled = false;
    clearOutput('Waiting for image...');
    if (pendingObjectUrl) URL.revokeObjectURL(pendingObjectUrl);
    pendingObjectUrl = objectUrl;
    let handled = false;
    source.onload = () => {
      if (handled || requestId !== loadId) return;
      handled = true;
      if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = objectUrl;
      pendingObjectUrl = null;
      activeFile = file;
      sourceDetails.textContent = `${file ? file.name : 'Sample landscape'} · ${source.naturalWidth} x ${source.naturalHeight} px${file ? ` · ${formatBytes(file.size)}` : ''}`;
      convertImage();
    };
    source.onerror = () => {
      if (handled || requestId !== loadId) return;
      handled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      pendingObjectUrl = null;
      if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
      activeFile = null;
      sourceDetails.textContent = 'Could not load this image.';
      convertButton.disabled = false;
      setStatus('This image could not be opened by your browser. Try a PNG, JPG or WebP image.', true);
    };
    source.src = url;
    if (source.complete && source.naturalWidth) source.onload();
  }

  function convertImage() {
    if (!source.complete || !source.naturalWidth) {
      setStatus('Choose an image that your browser can open before converting.', true);
      return;
    }

    const requestId = ++conversionId;
    const canvas = document.createElement('canvas');
    canvas.width = source.naturalWidth;
    canvas.height = source.naturalHeight;
    convertButton.disabled = true;
    clearOutput('Converting image...');
    setStatus('Converting locally in your browser...', false);

    try {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is not available in this browser.');
      context.drawImage(source, 0, 0);
      canvas.toBlob(blob => {
        if (requestId !== conversionId) return;
        convertButton.disabled = false;
        if (!blob || blob.type !== 'image/webp') {
          outputDetails.textContent = 'No WebP image was created.';
          setStatus('WebP output is not available in this browser. Try a recent version of Chrome, Edge, Firefox or Safari.', true);
          return;
        }
        if (outputObjectUrl) URL.revokeObjectURL(outputObjectUrl);
        outputObjectUrl = URL.createObjectURL(blob);
        output.src = outputObjectUrl;
        output.hidden = false;
        outputEmpty.hidden = true;
        outputDetails.textContent = `${source.naturalWidth} x ${source.naturalHeight} px · WebP · ${formatBytes(blob.size)}${activeFile ? ` (original ${formatBytes(activeFile.size)})` : ''}`;
        const baseName = activeFile ? activeFile.name.replace(/\.[^.]+$/, '') : 'converter-lab-sample';
        download.href = outputObjectUrl;
        download.download = `${baseName}.webp`;
        download.hidden = false;
        setStatus('Conversion complete. Preview the result or download the WebP image.', false);
      }, 'image/webp', Number(quality.value) / 100);
    } catch (error) {
      if (requestId !== conversionId) return;
      convertButton.disabled = false;
      outputDetails.textContent = 'This image could not be converted.';
      setStatus(error instanceof Error ? error.message : 'The image could not be converted.', true);
    }
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    loadSource(objectUrl, file, objectUrl);
  });

  quality.addEventListener('input', () => {
    qualityValue.value = `${quality.value}%`;
    qualityValue.textContent = `${quality.value}%`;
  });
  quality.addEventListener('change', convertImage);
  convertButton.addEventListener('click', convertImage);
  sampleButton.addEventListener('click', () => {
    fileInput.value = '';
    loadSource('sample-landscape.svg', null, null);
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
  }

  loadSource('sample-landscape.svg', null, null);
  window.addEventListener('pagehide', () => {
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    if (pendingObjectUrl) URL.revokeObjectURL(pendingObjectUrl);
    if (outputObjectUrl) URL.revokeObjectURL(outputObjectUrl);
  });
})();
