/* YourFavAlien flash intro.
   Hard strobe cuts between photos, glitch and stutter frames on the words,
   then the chrome logo slams in and docks in the header.
   Photos: the first visible photos of the Mothership Gallery (falls back to site photos).
   Skipped for reduced motion (system setting or the site's Accessibility switch). Tap, swipe or Esc skips. */
(() => {
  'use strict';
  const dialog = document.querySelector('.yfa-flash-intro');
  if (!dialog) return;
  const curtain = dialog.querySelector('#fxCurtain');
  const photo = dialog.querySelector('#fxPhoto');
  const ghostA = dialog.querySelector('.fx-ghost--a');
  const ghostB = dialog.querySelector('.fx-ghost--b');
  const wordBoxes = Array.from(dialog.querySelectorAll('.fx-wordbox'));
  const words = Array.from(dialog.querySelectorAll('.fx-word'));
  const chrome = dialog.querySelector('#fxChrome');
  const dock = document.querySelector('.yfa-header .yfa-brand img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedBySite = () => { try { return localStorage.getItem('yfa-access-reduce') === '1'; } catch { return false; } };

  const MOTHERSHIP = 'https://yourfavalien-mothership.aydenmtz54.workers.dev/assets/';
  const FALLBACK_PHOTOS = ['/assets/about-1.webp', '/assets/contact-1.optimized.webp', '/assets/dont-look-away-campaign-2400.jpg', '/assets/welcome-orbit-1200.jpg'];
  const WORDS = { your: { wide: 40, phone: 72 }, favorite: { wide: 92, phone: 98 }, alien: { wide: 58, phone: 84 } };

  // One row per frame: how long it stays up (ms), what it shows, and the glitch on it.
  // Big white frames are kept to three in the whole run.
  const FRAMES = [
    { d: 70,  k: 'white' },
    { d: 110, k: 'photo', i: 0 },
    { d: 60,  k: 'photo', i: 0, fx: 'rgb' },
    { d: 90,  k: 'word',  w: 'your' },
    { d: 50,  k: 'word',  w: 'your', fx: 'slice' },
    { d: 100, k: 'photo', i: 1, fx: 'shake' },
    { d: 45,  k: 'black' },
    { d: 110, k: 'word',  w: 'favorite', fx: 'rgb' },
    { d: 60,  k: 'photo', i: 1, fx: 'slice' },
    { d: 60,  k: 'word',  w: 'favorite', fx: 'invert' },
    { d: 100, k: 'photo', i: 2 },
    { d: 45,  k: 'photo', i: 3, fx: 'rgb' },
    { d: 45,  k: 'photo', i: 2, fx: 'slice' },
    { d: 110, k: 'word',  w: 'alien', fx: 'rgb' },
    { d: 45,  k: 'word',  w: 'alien', fx: 'slice' },
    { d: 45,  k: 'word',  w: 'alien', fx: 'shake' },
    { d: 60,  k: 'black' }
  ];
  const SLAM_MS = 150, IMPACT_MS = 45, HOLD_MS = 240, FLIGHT_MS = 420, SWIPE_MS = 280;

  let photos = FALLBACK_PHOTOS.slice();
  let mode = '', frame = -1, frameStart = 0, logoStart = null, raf = 0, skipAt = null;

  const resized = url => /^https:\/\/[^/]+\/assets\/.+\.(jpe?g|png|webp)(\?|$)/i.test(url) && /(^|\.)yourfavalien\.com$/.test(location.hostname)
    ? `https://${location.hostname}/cdn-cgi/image/width=${innerWidth < 700 ? 720 : 1280},quality=75,format=auto,fit=scale-down/${url}`
    : url;
  const preload = src => new Promise(resolve => { const img = new Image(); img.decoding = 'async'; img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(src)); img.onerror = () => resolve(null); img.src = src; });
  const withTimeout = (promise, ms, fallback) => Promise.race([promise, new Promise(resolve => setTimeout(() => resolve(fallback), ms))]);

  async function galleryPhotos() {
    const response = await fetch(`${MOTHERSHIP}system/site-content.json?v=${Math.floor(Date.now() / 60000)}`);
    if (!response.ok) throw new Error('no content');
    const content = await response.json();
    const gallery = (content.pages || []).find(page => String(page.slug).toLowerCase() === 'gallery');
    const items = (gallery && Array.isArray(gallery.images) ? gallery.images : [])
      .filter(item => item && item.url && item.visible !== false && !/\.(mp4|webm|mov)(\?|$)/i.test(String(item.path || item.url)));
    if (gallery && gallery.orderMode !== 'manual') {
      const time = item => { const t = Date.parse(item.uploadedAt || item.createdAt || ''); if (Number.isFinite(t)) return t; const m = String(item.path || item.url).match(/\/(\d{10,})-/); return m ? Number(m[1]) : 0; };
      items.sort((a, b) => time(b) - time(a));
    }
    return items.slice(0, 4).map(item => resized(item.url));
  }

  async function loadPhotos() {
    const picked = await withTimeout(galleryPhotos().catch(() => []), 400, []);
    const wanted = FALLBACK_PHOTOS.map((fallback, index) => picked[index] || fallback);
    // Each photo swaps in the moment it is ready; until then its site fallback stands in.
    await Promise.all(wanted.map((src, index) => preload(src).then(ok => { if (ok) photos[index] = ok; })));
  }

  function setPhoto(src) {
    if (photo.getAttribute('src') !== src) { photo.src = src; ghostA.src = src; ghostB.src = src; }
  }
  function setWord(name) {
    const cue = WORDS[name];
    words.forEach(el => {
      el.style.setProperty('--shape', `url("/assets/yfa-intro-${name}.svg")`);
      el.style.setProperty('--wide', cue.wide + 'vw');
      el.style.setProperty('--narrow', cue.phone + 'vw');
    });
  }

  function showFrame(cue) {
    curtain.dataset.fx = cue.fx || '';
    curtain.style.background = cue.k === 'white' ? '#fff' : '';
    const isPhoto = cue.k === 'photo';
    photo.hidden = ghostA.hidden = ghostB.hidden = !isPhoto;
    wordBoxes.forEach(box => { box.hidden = cue.k !== 'word'; });
    if (isPhoto) setPhoto(photos[cue.i % photos.length]);
    if (cue.k === 'word') setWord(cue.w);
  }

  function placeChrome() {
    const place = dock && dock.getBoundingClientRect();
    if (!place || !place.width) return null;
    Object.assign(chrome.style, { left: place.left + 'px', top: place.top + 'px', width: place.width + 'px', height: place.height + 'px' });
    return place;
  }

  function logo(now) {
    const age = now - logoStart;
    const place = placeChrome();
    if (!place) return true;
    const big = Math.min(innerWidth * .84, innerHeight * 1.6, 760) / place.width;
    const cx = innerWidth / 2 - place.left - place.width / 2;
    const cy = innerHeight / 2 - place.top - place.height / 2;
    let x = cx, y = cy, scale = big;
    if (age < SLAM_MS) {
      // Slam: drops in oversized and hits hard, with a short jolt.
      const u = age / SLAM_MS;
      scale = big * (1 + 0.75 * Math.pow(1 - u, 3));
      const jolt = u > .55 ? (1 - u) * 26 : 0;
      x += (Math.random() - .5) * jolt; y += (Math.random() - .5) * jolt;
      curtain.style.background = '#000';
    } else if (age < SLAM_MS + IMPACT_MS) {
      curtain.style.background = '#fff';
    } else {
      curtain.style.background = '#000';
      const u = Math.min(1, Math.max(0, (age - SLAM_MS - IMPACT_MS - HOLD_MS) / FLIGHT_MS));
      const left = 1 - u * u * (3 - 2 * u);
      x = cx * left; y = cy * left; scale = 1 + (big - 1) * left;
    }
    chrome.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    const swipeAge = age - SLAM_MS - IMPACT_MS - HOLD_MS - FLIGHT_MS + (skipAt === null ? 0 : Math.max(0, now - skipAt));
    const s = Math.min(1, Math.max(0, swipeAge / SWIPE_MS));
    const reveal = s * s * (3 - 2 * s);
    curtain.style.transform = `translateY(${-100 * reveal}%)`;
    document.body.style.setProperty('--yfa-flash-reveal', String(reveal));
    return s === 1;
  }

  function tick(now) {
    if (!mode) return;
    if (logoStart === null) {
      if (frame < 0 || now - frameStart >= FRAMES[frame].d) {
        frame++;
        frameStart = now;
        if (frame >= FRAMES.length) {
          logoStart = now;
          curtain.dataset.fx = '';
          photo.hidden = ghostA.hidden = ghostB.hidden = true;
          wordBoxes.forEach(box => { box.hidden = true; });
          chrome.style.visibility = 'visible';
        } else showFrame(FRAMES[frame]);
      }
    }
    if (logoStart !== null && logo(now)) { finish(); return; }
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    if (!mode) return;
    mode = '';
    cancelAnimationFrame(raf);
    curtain.removeAttribute('style');
    curtain.dataset.fx = '';
    chrome.removeAttribute('style');
    document.body.classList.remove('is-yfa-flash-playing');
    document.body.style.removeProperty('--yfa-flash-reveal');
    if (dialog.open) dialog.close();
    document.dispatchEvent(new CustomEvent('yfa:intro-done'));
  }

  function skip() {
    if (!mode) return;
    if (logoStart === null) { frame = FRAMES.length - 1; frameStart = -Infinity; return; }
    if (skipAt === null) skipAt = performance.now();
  }

  async function start() {
    if (mode || !dialog.showModal || motion.matches || reducedBySite() || document.hidden) return;
    mode = 'loading';
    document.body.classList.add('is-yfa-flash-playing');
    curtain.hidden = false;
    curtain.removeAttribute('style');
    photo.hidden = ghostA.hidden = ghostB.hidden = true;
    wordBoxes.forEach(box => { box.hidden = true; });
    chrome.style.visibility = 'hidden';
    dialog.showModal();
    FALLBACK_PHOTOS.forEach(preload);
    await withTimeout(loadPhotos(), 650, null);
    if (mode !== 'loading') return;
    mode = 'playing';
    frame = -1; logoStart = null; skipAt = null;
    raf = requestAnimationFrame(tick);
  }

  curtain.addEventListener('click', skip);
  let touchY = null;
  curtain.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
  curtain.addEventListener('touchend', e => { if (touchY !== null && Math.abs(touchY - e.changedTouches[0].clientY) > 24) skip(); touchY = null; }, { passive: true });
  curtain.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > 10) skip(); }, { passive: true });
  dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  motion.addEventListener('change', () => { if (motion.matches) finish(); });

  window.YFAFlashIntro = { replay: () => { finish(); start(); } };
  start();
})();
