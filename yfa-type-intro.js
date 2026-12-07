(() => {
  'use strict';
  const curtain = document.querySelector('#curtain');
  const dialog = curtain.parentElement;
  const word = document.querySelector('#word');
  const chrome = document.querySelector('#chrome');
  const dock = document.querySelector('.yfa-brand img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let siteReducedMotion = false;
  try { siteReducedMotion = localStorage.getItem('yfa-access-reduce') === '1'; } catch {}
  const holdMs = 300, flightMs = 560, swipeMs = 300;
  let touchStart = null, swipeBoostAt = null;

  // One full-field exposure per beat. Everything after it only removes white:
  // full field, white letterforms, optional cropped strip, solid black.
  const beats = [
    {name:'your',     wide:36, phone:68, light:50, trim:170, black:220, length:345},
    {name:'favorite', wide:91, phone:98, light:50, trim:150, black:192, length:355},
    {name:'alien',    wide:53, phone:79, light:66, trim:205, black:249, length:342},
    {name:'your',     wide:45, phone:75, light:50, trim:136, black:180, length:346},
    {name:'favorite', wide:96, phone:98, light:66, trim:180, black:226, length:355},
    {name:'alien',    wide:64, phone:90, light:50, trim:192, black:242, length:342}
  ];
  const clamp = n => Math.min(1, Math.max(0, n));
  let entryPending = true;
  let mode = '', beat = 0, beatStart = 0, logoStart = null, raf = 0, lastPhase = '';

  function showBeat(now) {
    const cue = beats[beat];
    const age = now - beatStart;
    const phase = age < cue.light ? 'light' : age < cue.trim ? 'type' : age < cue.black ? 'strip' : 'black';
    if (lastPhase === phase) return;
    lastPhase = phase;
    curtain.style.backgroundColor = phase === 'light' ? '#fff' : '#000';
    word.hidden = phase !== 'type' && phase !== 'strip';
    word.style.setProperty('--shape', 'url("/assets/yfa-intro-' + cue.name + '.svg")');
    word.style.setProperty('--wide', cue.wide + 'vw');
    word.style.setProperty('--narrow', cue.phone + 'vw');
    word.style.clipPath = phase === 'strip' ? 'inset(29% 0 29%)' : 'none';
  }
  function flyLogo(age) {
    const place = dock.getBoundingClientRect();
    if (!place.width || !place.height) return true;
    Object.assign(chrome.style, { left: place.left + 'px', top: place.top + 'px', width: place.width + 'px', height: place.height + 'px' });
    const width = Math.min(innerWidth * .81, innerHeight * 1.6, 740);
    const u = clamp((age - holdMs) / flightMs);
    const left = 1 - u * u * (3 - 2 * u);
    const x = (innerWidth / 2 - place.left - place.width / 2) * left;
    const y = (innerHeight / 2 - place.top - place.height / 2) * left;
    const scale = 1 + (width / place.width - 1) * left;
    chrome.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    const swipeAge = Math.max(0, age - holdMs - flightMs);
    const boost = swipeBoostAt === null ? 0 : Math.max(0, swipeAge - swipeBoostAt);
    const swipe = clamp((swipeAge + boost) / swipeMs);
    const reveal = swipe * swipe * (3 - 2 * swipe);
    curtain.style.transform = 'translateY(' + (-100 * reveal) + '%)';
    document.body.style.setProperty('--yfa-type-reveal', String(reveal));
    return swipe === 1;
  }
  function finish() {
    if (!mode) return;
    mode = '';
    cancelAnimationFrame(raf);
    curtain.hidden = true;
    word.hidden = true;
    chrome.removeAttribute('style');
    curtain.removeAttribute('style');
    document.body.classList.remove('is-yfa-type-playing');
    document.body.style.removeProperty('--yfa-type-reveal');
    dialog.close();
  }
  function beginLogo(now) {
    logoStart = now;
    word.hidden = true;
    curtain.style.backgroundColor = '#000';
    chrome.style.visibility = 'visible';
  }
  function tick(now) {
    if (!mode) return;
    if (logoStart === null) {
      // Anchor each new exposure to its real rendered time. A dropped
      // frame can prolong one beat, never bunch the next pulses together.
      if (now - beatStart >= beats[beat].length) {
        beat++;
        beatStart = now;
        lastPhase = '';
      }
      if (beat === beats.length) beginLogo(now);
      else showBeat(now);
    }
    if (logoStart !== null) {
      const age = now - logoStart;
      if (flyLogo(age)) { finish(); return; }
    }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (mode || !dialog.showModal || motion.matches || siteReducedMotion || document.hidden) return;
    mode = 'strobe';
    dialog.showModal();
    logoStart = null;
    beat = 0;
    lastPhase = '';
    beatStart = performance.now();
    swipeBoostAt = null;
    chrome.style.visibility = 'hidden';
    document.body.classList.add('is-yfa-type-playing');
    curtain.style.backgroundColor = '#000';
    curtain.hidden = false;
    tick(beatStart);
  }
  function advanceSwipe() {
    if (!mode || logoStart === null) return;
    // Let the logo finish docking before accelerating the upward reveal.
    if (swipeBoostAt === null) swipeBoostAt = Math.max(0, performance.now() - logoStart - holdMs - flightMs);
  }
  curtain.addEventListener('touchstart', e => { touchStart = e.touches[0].clientY; }, {passive:true});
  curtain.addEventListener('touchend', e => {
    if (touchStart !== null && touchStart - e.changedTouches[0].clientY > 32) advanceSwipe();
    touchStart = null;
  }, {passive:true});
  curtain.addEventListener('wheel', e => { if (e.deltaY > 10) advanceSwipe(); }, {passive:true});
  dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
  function enter() {
    if (document.hidden || !entryPending) return;
    entryPending = false;
    start();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
    else enter();
  });
  motion.addEventListener('change', () => { if (motion.matches) finish(); });
  enter();
})();
