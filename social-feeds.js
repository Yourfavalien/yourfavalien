(function () {
  'use strict';

  const providers = {
    'https://www.tiktok.com': {
      frame: document.querySelector('[data-yfa-social="tiktokEmbed"] iframe'),
      getHeight: message => typeof message.signalSource === 'string' ? message.height : undefined
    },
    'https://www.instagram.com': {
      frame: document.querySelector('[data-yfa-social="instagramEmbed"] iframe'),
      getHeight: message => message.type === 'MEASURE' ? message.details?.height : undefined
    }
  };

  window.addEventListener('message', event => {
    const provider = providers[event.origin];
    if (!provider?.frame || event.source !== provider.frame.contentWindow) return;

    let message = event.data;
    if (typeof message === 'string') {
      try {
        message = JSON.parse(message);
      } catch {
        return;
      }
    }

    if (!message || typeof message !== 'object') return;
    const height = provider.getHeight(message);
    if (!Number.isFinite(height) || height < 150) return;
    provider.frame.height = String(Math.min(Math.ceil(height), 1800));
    provider.frame.dataset.embedMeasured = "";
  });

  // TikTok and Instagram embeds are third-party, so they load only after the
  // visitor accepts optional features, or taps to load one. Until then a dark
  // placeholder keeps the page on-look and sends nothing to TikTok or Instagram.
  const frames = Object.values(providers).map(p => p.frame).filter(f => f?.dataset.yfaSrc);
  const load = frame => {
    if (frame.src) return;
    frame.src = frame.dataset.yfaSrc;
    frame.hidden = false;
    frame.style.removeProperty('display');
    frame.parentElement.querySelector('.yfa-embed-gate')?.remove();
  };
  const gate = frame => {
    if (frame.src || frame.parentElement.querySelector('.yfa-embed-gate')) return;
    const name = frame.dataset.yfaSrc.includes('tiktok') ? 'TikTok' : 'Instagram';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'yfa-embed-gate';
    button.textContent = `Tap to load ${name} posts`;
    button.setAttribute('aria-label', `Load ${name} posts. This connects to ${name}.`);
    button.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;min-height:120px;border:1px solid rgba(255,255,255,.22);border-radius:inherit;background:rgba(0,0,0,.55);color:#fff;font-family:inherit;font-size:11px;font-weight:400;line-height:1.4;letter-spacing:.2em;text-transform:uppercase;cursor:pointer';
    button.addEventListener('click', () => load(frame));
    frame.hidden = true;
    frame.style.setProperty('display', 'none', 'important');
    frame.before(button);
  };
  const allowed = () => Boolean(window.YFA_PRIVACY?.allows?.('preferences'));
  const apply = () => frames.forEach(frame => allowed() ? load(frame) : gate(frame));
  window.addEventListener('yfa:privacy-change', apply);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
