/* YourFavAlien chrome details: home scroll cue and a thin chrome progress line. */
(() => {
  'use strict';
  if (document.documentElement.dataset.yfaRedesign !== 'home') return;

  const start = () => {
    const gallery = document.querySelector('[data-home-gallery]');
    if (!gallery) return;
    const desktop = matchMedia('(min-width:701px)');

    const cue = document.createElement('div');
    cue.className = 'yfa-cue';
    cue.setAttribute('aria-hidden', 'true');
    cue.textContent = 'Scroll';
    const bar = document.createElement('div');
    bar.className = 'yfa-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(cue, bar);

    let ticking = false;
    const update = () => {
      ticking = false;
      const horizontal = desktop.matches;
      const pos = horizontal ? gallery.scrollLeft : gallery.scrollTop;
      const max = horizontal ? gallery.scrollWidth - gallery.clientWidth : gallery.scrollHeight - gallery.clientHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(pos / max, 1) : 0})`;
      if (pos > 40) cue.classList.add('is-gone');
    };
    gallery.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    desktop.addEventListener('change', update);
    update();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
