/* Converter Lab - privacy notice */
'use strict';

(() => {
  const key = 'cl-cookie-choice-v1';
  const root = document.body.dataset.root || '';
  let choice = '';

  try {
    choice = localStorage.getItem(key) || '';
  } catch (error) {
    console.warn('Cookie choice could not be read from browser storage.', error);
  }
  if (choice !== 'dismissed' && choice !== 'accepted' && choice !== 'rejected') choice = '';

  const banner = document.createElement('section');
  banner.className = 'cookie-banner';
  banner.setAttribute('aria-labelledby', 'cookie-title');
  banner.setAttribute('aria-describedby', 'cookie-copy');
  banner.hidden = Boolean(choice);
  banner.innerHTML = '<h2 id="cookie-title">Privacy notice</h2>' +
    '<p id="cookie-copy">Converter Lab processes selected files in your browser and currently loads no advertising or analytics scripts. The app sets no cookies. Browser storage remembers your theme, demo-guide preference and whether you dismiss this notice. Read our <a class="cookie-privacy" href="#">privacy policy</a> or review the <a class="cookie-libraries" href="#">open-source libraries</a>.</p>' +
    '<div class="cookie-actions"><button class="btn cookie-dismiss" type="button">Dismiss</button>' +
    '<button class="btn cookie-see" type="button">Dismiss &amp; view libraries</button></div>';
  banner.querySelector('.cookie-privacy').href = root + 'privacy/';
  banner.querySelector('.cookie-libraries').href = root + 'licenses/';
  document.body.append(banner);

  function choose(value) {
    try {
      localStorage.setItem(key, value);
      banner.hidden = true;
    } catch (error) {
      console.warn('Privacy notice dismissal could not be saved to browser storage.', error);
      banner.hidden = true;
      const notice = document.createElement('p');
      notice.className = 'cookie-error-toast';
      notice.setAttribute('role', 'status');
      notice.textContent = 'Browser storage is unavailable, so the notice may appear again on your next visit.';
      document.body.append(notice);
      setTimeout(() => notice.remove(), 7000);
    }
  }

  banner.querySelector('.cookie-dismiss').addEventListener('click', () => choose('dismissed'));
  banner.querySelector('.cookie-see').addEventListener('click', () => {
    choose('dismissed');
    window.location.href = root + 'licenses/';
  });

  const footerNote = document.querySelector('.foot-note');
  if (footerNote) {
    const manage = document.createElement('button');
    manage.className = 'cookie-manage';
    manage.type = 'button';
    manage.textContent = 'Privacy notice';
    manage.addEventListener('click', () => {
      banner.hidden = false;
      banner.querySelector('.cookie-dismiss').focus();
    });
    const disclaimer = document.createElement('a');
    disclaimer.href = root + 'disclaimer/';
    disclaimer.textContent = 'Disclaimer';
    if (!footerNote.querySelector('a[href$="/disclaimer/"]')) {
      footerNote.append(' ', disclaimer);
    }
    footerNote.append(' ', manage);
  }
})();
