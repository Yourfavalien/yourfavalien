(function () {
  'use strict';

  if (window.YFA_PRIVACY) return;
  const STORAGE_KEY = 'yfa-privacy-choices-v1';
  // Cookie-free analytics is on by default unless the visitor opts out.
  const defaults = { preferences: false, xiloStorage: false, analytics: true, advertising: false };
  const metricoolIntroducedAt = Date.parse('2026-10-23T06:55:04Z');
  const browserBlocksAnalytics = () => navigator.globalPrivacyControl === true;

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || saved.version !== 1) return null;
      const current = Object.assign({}, defaults, saved.choices);
      // Earlier "Accept optional" choices saved analytics=false because
      // Metricool did not exist yet. Recognize that legacy acceptance, but
      // preserve every later analytics opt-out and all "Reject optional" choices.
      const savedAt = Date.parse(saved.savedAt);
      if (Number.isFinite(savedAt) && savedAt < metricoolIntroducedAt &&
          saved.choices?.analytics === false &&
          saved.choices.preferences === true && saved.choices.xiloStorage === true) {
        current.analytics = true;
      }
      return current;
    } catch (_) { return null; }
  }

  let choices = read();
  let metricoolScriptRequested = false;
  let metricoolVisitRecorded = false;

  // Load analytics by default, but respect stored opt-outs and browser privacy signals.
  function loadMetricoolIfAllowed() {
    if (!api.allows('analytics') || metricoolVisitRecorded) return;
    // The status page opens site pages in hidden frames; those checks aren't real visits.
    if (window.top !== window.self) return;

    function recordVisit() {
      if (!api.allows('analytics') || metricoolVisitRecorded) return;
      if (!window.beTracker || typeof window.beTracker.t !== 'function') return;
      window.beTracker.t({ hash: 'b6a13e8ef3101900e1f581361cd46681' });
      metricoolVisitRecorded = true;
    }

    if (window.beTracker) {
      recordVisit();
      return;
    }
    if (metricoolScriptRequested) return;
    metricoolScriptRequested = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://tracker.metricool.com/resources/be.js';
    script.onload = recordVisit;
    script.onerror = function () {
      metricoolScriptRequested = false;
      script.remove();
    };
    document.head.appendChild(script);
  }

  const api = window.YFA_PRIVACY = {
    allows: function (category) {
      if (category === 'necessary') return true;
      if (category === 'analytics' && browserBlocksAnalytics()) return false;
      return Boolean((choices || defaults)[category]);
    },
    hasChoice: function () { return Boolean(choices); },
    getChoices: function () {
      const result = Object.assign({}, defaults, choices || {});
      if (browserBlocksAnalytics()) result.analytics = false;
      return result;
    },
    open: function () { openSettings(); }
  };

  function save(next) {
    choices = Object.assign({}, defaults, next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), choices: choices })); } catch (_) {}
    window.dispatchEvent(new CustomEvent('yfa:privacy-change', { detail: api.getChoices() }));
    loadMetricoolIfAllowed();
  }

  function addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .yfa-privacy{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(0,0,0,.82);padding:20px;font-family:Arial,Helvetica,sans-serif;color:#f7f2f5}.yfa-privacy[hidden]{display:none}.yfa-privacy__panel{position:relative;width:min(610px,100%);max-height:calc(100vh - 40px);overflow:auto;margin:auto;border:1px solid rgba(255,255,255,.24);border-radius:12px;background:radial-gradient(circle at 90% 0,rgba(181,23,94,.24),transparent 42%),linear-gradient(145deg,#160a10,#070507 70%);box-shadow:0 34px 120px rgba(0,0,0,.8);padding:clamp(28px,5vw,46px)}.yfa-privacy__eyebrow{margin-bottom:12px;color:#4de8d8;font:800 10px/1 Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase}.yfa-privacy h2{margin:0 0 14px;font:800 clamp(30px,6vw,46px)/.98 Georgia,serif;letter-spacing:-.025em;text-transform:uppercase}.yfa-privacy p{margin:0 0 24px;color:#d2c7cd;font-size:14px;line-height:1.65}.yfa-privacy a{color:#69f0df}.yfa-privacy__actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}.yfa-privacy button{min-height:48px;border:1px solid #fff;border-radius:4px;padding:12px 16px;font:800 10px/1 Arial,sans-serif;letter-spacing:.11em;text-transform:uppercase;cursor:pointer}.yfa-privacy__accept,.yfa-privacy__reject{background:#fff;color:#080608}.yfa-privacy__manage{background:transparent;color:#fff}.yfa-privacy__manage{grid-column:1/-1;border-color:rgba(255,255,255,.35)!important}.yfa-privacy__details{display:grid;gap:10px;margin:5px 0 24px}.yfa-privacy__row{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:16px;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:rgba(255,255,255,.025)}.yfa-privacy__row strong{display:block;font-size:13px}.yfa-privacy__row small{display:block;margin-top:6px;color:#b8abb2;line-height:1.45}.yfa-privacy__row input{flex:0 0 auto;width:20px;height:20px;accent-color:#4de8d8}@media(max-width:560px){.yfa-privacy{padding:12px}.yfa-privacy__panel{max-height:calc(100vh - 24px);padding:26px 20px}.yfa-privacy__actions{grid-template-columns:1fr}.yfa-privacy__manage{grid-column:auto}}
    `;
    document.head.appendChild(style);
  }

  function categoryRow(key, title, description, locked) {
    const checked = locked === 'on' || (!locked && api.allows(key));
    return '<label class="yfa-privacy__row"><span><strong>' + title + '</strong><small>' + description + '</small></span><input type="checkbox" data-category="' + key + '"' + (checked ? ' checked' : '') + (locked ? ' disabled' : '') + '></label>';
  }

  function makeDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'yfa-privacy';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'yfa-privacy-title');
    document.body.appendChild(overlay);
    return overlay;
  }

  let overlay, returnFocus;
  function close() { overlay.hidden = true; returnFocus?.focus(); }
  function showDialog() {
    if (overlay.hidden) returnFocus = document.activeElement;
    overlay.hidden = false;
    const heading = overlay.querySelector('h2'); if (heading) { heading.tabIndex = -1; heading.style.outline = 'none'; heading.focus(); } else overlay.querySelector('button, input:not([disabled])')?.focus();
  }
  function applyAndClose(next) { save(next); close(); }

  function openSummary() {
    overlay.innerHTML = '<section class="yfa-privacy__panel"><div class="yfa-privacy__eyebrow">YourFavAlien · Privacy</div><h2 id="yfa-privacy-title">Cookies & privacy</h2><p>We use necessary technology to operate and protect the site. Cookie-free website analytics through Metricool is ON by default. You can turn analytics off here or anytime under Privacy Choices. Other optional features require your permission. Read our <a href="/privacy.html">privacy policy</a>.</p><div class="yfa-privacy__actions"><button class="yfa-privacy__accept" data-action="accept">Accept optional</button><button class="yfa-privacy__reject" data-action="reject">Reject optional</button><button class="yfa-privacy__manage" data-action="manage">Customize choices</button><button class="yfa-privacy__manage" data-action="close">Close without changing choices</button></div></section>';
    showDialog();
  }

  function openSettings() {
    overlay.innerHTML = '<section class="yfa-privacy__panel"><div class="yfa-privacy__eyebrow">YourFavAlien · Privacy</div><h2 id="yfa-privacy-title">Customize choices</h2><p>Website analytics is ON by default and can be switched off here; it does not use analytics cookies. Xilo still works without chat storage, but refreshing or leaving the page resets its visible history.</p><div class="yfa-privacy__details">' +
      categoryRow('necessary', 'Necessary and security', 'Required for the site, Cloudflare protection, and remembering this choice.', 'on') +
      categoryRow('preferences', 'Site preferences', 'Remembers optional interface choices such as signup-popup dismissal.', false) +
      categoryRow('xiloStorage', 'Xilo chat storage', 'Keeps recent Xilo messages and a conversation token only for this browser session.', false) +
      categoryRow('analytics', 'Website analytics (Metricool)', 'On by default. Sends page-visit information to Metricool without analytics cookies. You may turn it off anytime.', browserBlocksAnalytics() ? 'off' : false) +
      '</div><div class="yfa-privacy__actions"><button class="yfa-privacy__accept" data-action="save">Save choices</button><button class="yfa-privacy__reject" data-action="reject">Reject optional</button><button class="yfa-privacy__manage" data-action="close">Close without saving</button></div></section>';
    showDialog();
  }

  function initialize() {
    addStyles();
    overlay = makeDialog();
    overlay.addEventListener('click', function (event) {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'close') close();
      if (action === 'accept') applyAndClose({ preferences: true, xiloStorage: true, analytics: true });
      if (action === 'reject') applyAndClose({ preferences: false, xiloStorage: false, analytics: false, advertising: false });
      if (action === 'manage') openSettings();
      if (action === 'save') {
        const next = {};
        overlay.querySelectorAll('[data-category]').forEach(function (input) { next[input.dataset.category] = input.checked; });
        applyAndClose(next);
      }
    });
    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-yfa-privacy-open]')) openSettings();
    });
    document.addEventListener('keydown', event => {
      if (overlay.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Tab') {
        const controls = [...overlay.querySelectorAll('button, a[href], input:not([disabled])')];
        const first = controls[0], last = controls[controls.length-1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    });
    loadMetricoolIfAllowed();
    if (!choices) openSummary();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();

