// Guided BOGO Claim Email Helper (pre-fills mailto: + copy-to-clipboard fallback)
(function () {
  'use strict';

  function parseDate(dateStr) {
    if (!dateStr || dateStr === 'Unknown') return 0;
    const ts = Date.parse(dateStr);
    return isNaN(ts) ? 0 : ts;
  }

  async function initBogoHelper() {
    const form = document.getElementById('bogo-helper-form');
    const purchasedSelect = document.getElementById('bogo-purchased');
    const freeSelect = document.getElementById('bogo-free-choice');
    const orderInput = document.getElementById('bogo-order-id');
    const excludedNote = document.getElementById('bogo-excluded-note');
    const statusBox = document.getElementById('bogo-form-status');
    const copyBtn = document.getElementById('bogo-copy-btn');

    if (!form || !purchasedSelect || !freeSelect) return;

    try {
      const resp = await fetch('/data/portfolio.json');
      if (resp.ok) {
        const list = await resp.json();
        if (Array.isArray(list)) {
          const watchFaces = list.filter((x) => x.isWatchFace !== false && x.isAvailable !== false);
          // Identify newest release (excluded from BOGO free selection per terms)
          const sortedByDate = [...watchFaces].sort((a, b) => parseDate(b.releaseDate) - parseDate(a.releaseDate));
          const newestWf = sortedByDate[0] || null;

          // 1. Purchased dropdown: all paid watch faces + paid apps, sorted alphabetically
          const purchasable = list
            .filter((x) => x.isAvailable !== false && !x.isFree)
            .sort((a, b) => (a.appName || '').localeCompare(b.appName || ''));

          const purchFrag = document.createDocumentFragment();
          purchasable.forEach((item) => {
            const opt = document.createElement('option');
            opt.value = item.appName;
            opt.textContent = item.isWatchFace === false ? `${item.appName} (App)` : item.appName;
            purchFrag.appendChild(opt);
          });
          purchasedSelect.appendChild(purchFrag);

          // 2. Free choice dropdown: available paid watch faces excluding newest release
          const eligibleFree = watchFaces
            .filter((x) => !x.isFree && (!newestWf || x.id !== newestWf.id))
            .sort((a, b) => (a.appName || '').localeCompare(b.appName || ''));

          const freeFrag = document.createDocumentFragment();
          eligibleFree.forEach((item) => {
            const opt = document.createElement('option');
            opt.value = item.appName;
            opt.textContent = item.appName;
            freeFrag.appendChild(opt);
          });
          freeSelect.appendChild(freeFrag);

          if (excludedNote && newestWf && newestWf.appName) {
            const tpl = window.i18n
              ? window.i18n.t('bogo.excluded_note', 'Note: {name} is the newest release and is not eligible for BOGO yet.')
              : 'Note: {name} is the newest release and is not eligible for BOGO yet.';
            excludedNote.textContent = tpl.replace('{name}', newestWf.appName);
            excludedNote.style.display = 'block';
          }
        }
      }
    } catch (e) {
      console.warn('Could not load portfolio for BOGO helper:', e);
    }

    function buildEmailPayload() {
      const purchased = purchasedSelect.value.trim();
      const freeChoice = freeSelect.value.trim();
      const orderId = (orderInput ? orderInput.value.trim() : '');

      if (!purchased || !freeChoice) {
        if (statusBox) {
          statusBox.textContent = window.i18n
            ? window.i18n.t('bogo.error_select_both', 'Please select both your purchased item and your desired free watch face.')
            : 'Please select both your purchased item and your desired free watch face.';
          statusBox.className = 'contact-status-message error';
          statusBox.style.display = 'block';
        }
        return null;
      }

      if (statusBox) statusBox.style.display = 'none';

      const subject = `BOGO Claim: ${purchased} -> ${freeChoice}`;
      const lines = [
        'Hello,',
        '',
        'I would like to claim my Buy One, Get One (BOGO) watch face:',
        `- Purchased: ${purchased}`,
        `- Desired Free Watch Face: ${freeChoice}`,
      ];
      if (orderId) {
        lines.push(`- Google Play Order ID: ${orderId}`);
      }
      lines.push('', '(Receipt screenshot attached)', '', 'Thank you!');
      return { subject, body: lines.join('\n') };
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const payload = buildEmailPayload();
      if (!payload) return;
      const mailtoUrl = `mailto:support@amoledwatchfaces.com?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.body)}`;
      window.location.href = mailtoUrl;
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const payload = buildEmailPayload();
        if (!payload) return;
        const fullText = `To: support@amoledwatchfaces.com\nSubject: ${payload.subject}\n\n${payload.body}`;
        try {
          await navigator.clipboard.writeText(fullText);
          const span = copyBtn.querySelector('span');
          const origText = span ? span.textContent : copyBtn.textContent;
          const copiedLabel = window.i18n ? window.i18n.t('bogo.btn_copied_email', 'Copied!') : 'Copied!';
          if (span) span.textContent = copiedLabel;
          else copyBtn.textContent = copiedLabel;
          setTimeout(() => {
            if (span) span.textContent = origText;
            else copyBtn.textContent = origText;
          }, 2200);
        } catch (err) {
          console.warn('Clipboard copy failed:', err);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBogoHelper);
  } else {
    initBogoHelper();
  }
})();
