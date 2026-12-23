(() => {
  const trigger = document.getElementById('watchDemo');
  const dialog = document.getElementById('conversionDemo');
  const closeButton = document.getElementById('closeDemo');
  const seenKey = 'converterLabDemoGuideSeen';

  if (!trigger || !dialog || !closeButton) return;

  try {
    trigger.hidden = window.localStorage.getItem(seenKey) === 'true';
  } catch (error) {
    console.error('Could not read the demo guide preference.', error);
  }

  trigger.addEventListener('click', event => {
    if (typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    dialog.showModal();
    trigger.hidden = true;
    try {
      window.localStorage.setItem(seenKey, 'true');
    } catch (error) {
      console.error('Could not save the demo guide preference.', error);
    }
  });

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dialog.close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog.open) {
      event.preventDefault();
      dialog.close();
    }
  }, true);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (trigger.hidden) document.getElementById('homeDrop')?.focus();
    else trigger.focus();
  });
})();
