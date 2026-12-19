/* YourFavAlien flash intro.
   Black and white only: YOUR / FAVORITE / ALIEN and the logo flash across rapid-fire screens
   (about two display frames each), with doubled, torn and jumping glitch screens,
   then the chrome logo slams in and docks in the header.
   Skipped for reduced motion (system setting or the site's Accessibility switch). Tap, swipe or Esc skips. */
(() => {
  'use strict';
  const dialog = document.querySelector('.yfa-flash-intro');
  if (!dialog) return;
  const curtain = dialog.querySelector('#fxCurtain');
  const chrome = dialog.querySelector('#fxChrome');
  const dock = document.querySelector('.yfa-header .yfa-brand img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedBySite = () => { try { return localStorage.getItem('yfa-access-reduce') === '1'; } catch { return false; } };
  const LOGO_SRC = chrome.getAttribute('src');

  // Screen helpers. x and y place an item's centre (% of the screen); w is vw, h is vh.
  const W = (w, x, y, width, height) => ({ t: 'word', w, x, y, width, height });
  const L = (x, y, width) => ({ t: 'logo', x, y, width });
  const grid = (w, cols, rows, fill = .86) => {
    const items = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      items.push(W(w, (c + .5) * 100 / cols, (r + .5) * 100 / rows, 100 / cols * fill, 100 / rows * fill));
    }
    return items;
  };
  const stack = () => [W('your', 50, 18, 46, 26), W('favorite', 50, 50, 94, 30), W('alien', 50, 82, 64, 26)];

  // d: how long the screen stays up (ms). 34 ms is about two frames on a 60 Hz screen.
  const FRAMES = [
    { d: 34, white: true, items: [] },
    { d: 34, items: [W('your', 50, 50, 70, 62)] },
    { d: 34, white: true, items: [W('your', 50, 50, 70, 62)] },
    { d: 34, items: grid('your', 3, 4) },
    { d: 34, items: [W('favorite', 50, 50, 98, 44)], fx: 'slice' },
    { d: 34, white: true, items: [W('favorite', 50, 28, 96, 34), W('alien', 50, 74, 70, 34)] },
    { d: 34, items: [W('alien', 38, 50, 150, 90)] },
    { d: 34, items: [L(50, 50, 84)], fx: 'double' },
    { d: 34, white: true, items: grid('alien', 2, 5) },
    { d: 34, items: [W('your', 22, 18, 36, 20), W('favorite', 50, 50, 70, 24), W('alien', 78, 82, 40, 20)] },
    { d: 34, items: [W('favorite', 50, 50, 98, 50)], fx: 'double' },
    { d: 34, white: true, items: [L(50, 22, 80), L(50, 50, 80), L(50, 78, 80)] },
    { d: 34, items: [W('alien', 50, 50, 76, 64)], fx: 'shake' },
    { d: 34, white: true, items: [] },
    { d: 34, items: stack(), fx: 'slice' },
    { d: 34, items: grid('alien', 4, 6) },
    { d: 34, white: true, items: [W('favorite', 60, 50, 170, 80)] },
    { d: 34, items: [L(50, 50, 96)], fx: 'shake' },
    { d: 34, items: [W('alien', 50, 50, 80, 70)], fx: 'double' },
    { d: 34, white: true, items: [W('your', 50, 50, 70, 62)] },
    { d: 34, items: [W('favorite', 50, 50, 98, 44)], fx: 'slice' },
    { d: 34, white: true, items: stack() },
    { d: 34, items: [W('alien', 50, 50, 90, 76)] },
    { d: 34, items: [] }
  ];
  // The ending is unchanged: the logo slams in, holds, then docks as the curtain lifts.
  const SLAM_MS = 150, IMPACT_MS = 45, HOLD_MS = 240, FLIGHT_MS = 420, SWIPE_MS = 280;

  function itemNode(item) {
    if (item.t === 'logo') {
      const img = document.createElement('img');
      img.className = 'fx-item is-logo';
      img.alt = '';
      img.src = LOGO_SRC;
      Object.assign(img.style, { left: item.x + '%', top: item.y + '%', width: item.width + 'vw' });
      return img;
    }
    const div = document.createElement('div');
    div.className = 'fx-item is-word';
    div.style.setProperty('--shape', `url("/assets/yfa-intro-${item.w}.svg")`);
    Object.assign(div.style, { left: item.x + '%', top: item.y + '%', width: item.width + 'vw', height: item.height + 'vh' });
    return div;
  }
  const screens = FRAMES.map(frame => {
    const screen = document.createElement('div');
    screen.className = 'fx-screen' + (frame.white ? ' is-white' : '');
    screen.hidden = true;
    if (frame.fx) screen.dataset.fx = frame.fx;
    ['is-ghost is-ghost-a', 'is-ghost is-ghost-b', 'is-main'].forEach(kind => {
      if (kind !== 'is-main' && !frame.fx) return;
      const layer = document.createElement('div');
      layer.className = 'fx-layer ' + kind;
      frame.items.forEach(item => layer.append(itemNode(item)));
      screen.append(layer);
    });
    curtain.append(screen);
    return screen;
  });

  let mode = '', frame = -1, frameStart = 0, logoStart = null, raf = 0, skipAt = null;

  function show(index) {
    screens.forEach((screen, i) => { screen.hidden = i !== index; });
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
    if (logoStart === null && (frame < 0 || now - frameStart >= FRAMES[frame].d)) {
      frame++;
      frameStart = now;
      if (frame >= FRAMES.length) {
        logoStart = now;
        show(-1);
        chrome.style.visibility = 'visible';
      } else show(frame);
    }
    if (logoStart !== null && logo(now)) { finish(); return; }
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    if (!mode) return;
    mode = '';
    cancelAnimationFrame(raf);
    show(-1);
    curtain.removeAttribute('style');
    chrome.removeAttribute('style');
    document.body.classList.remove('is-yfa-flash-playing');
    document.body.style.removeProperty('--yfa-flash-reveal');
    if (dialog.open) dialog.close();
  }

  function skip() {
    if (!mode) return;
    if (logoStart === null) { frame = FRAMES.length - 1; frameStart = -Infinity; return; }
    if (skipAt === null) skipAt = performance.now();
  }

  function start() {
    if (mode || !dialog.showModal || motion.matches || reducedBySite() || document.hidden) return;
    mode = 'playing';
    frame = -1; logoStart = null; skipAt = null;
    document.body.classList.add('is-yfa-flash-playing');
    curtain.removeAttribute('style');
    chrome.style.visibility = 'hidden';
    dialog.showModal();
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
  // Preview check: ?fx-frame=N holds one screen still so it can be looked at.
  const hold = new URLSearchParams(location.search).get('fx-frame');
  if (hold !== null && screens[+hold]) { mode = 'hold'; document.body.classList.add('is-yfa-flash-playing'); dialog.showModal(); show(+hold); return; }
  start();
})();
