// Page chrome: theme toggle, header state, mobile menu, hero fan and the XML -> invoice scroll story.
(function () {
  'use strict';
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Theme ---------- */
  const toggle = document.querySelector('[data-theme-toggle]');
  function labelToggle() {
    if (!toggle) return;
    const dark = root.getAttribute('data-theme') === 'dark';
    toggle.setAttribute('aria-pressed', String(dark));
    toggle.setAttribute('aria-label', dark ? toggle.dataset.labelLight : toggle.dataset.labelDark);
    toggle.title = toggle.getAttribute('aria-label');
  }
  if (toggle) {
    toggle.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* private mode */ }
      labelToggle();
    });
    labelToggle();
  }
  // Follow the system setting until the person picks a theme themselves.
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener && mq.addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) { root.setAttribute('data-theme', e.matches ? 'dark' : 'light'); labelToggle(); }
  });

  /* ---------- Header + mobile menu ---------- */
  const head = document.querySelector('.site-head');
  const menuBtn = document.querySelector('.menu-toggle');
  if (head && menuBtn) {
    const setMenu = (open) => {
      head.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn.addEventListener('click', () => setMenu(!head.classList.contains('menu-open')));
    head.querySelectorAll('.site-nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- Decorative QR patterns (illustration only, not scannable) ---------- */
  document.querySelectorAll('svg.qr').forEach((svg, idx) => {
    const n = 25; let seed = 7 + idx * 131;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const finder = (x, y) => {
      const inBox = (ox, oy) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
      for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
        if (inBox(ox, oy)) {
          const dx = x - ox, dy = y - oy;
          return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0;
        }
      }
      if ((x < 8 && (y < 8 || y > n - 9)) || (x > n - 9 && y < 8)) return 0;
      return -1;
    };
    const ns = 'http://www.w3.org/2000/svg';
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const f = finder(x, y);
      if (f === 1 || (f === -1 && rnd() > 0.52)) {
        const r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1.02); r.setAttribute('height', 1.02);
        svg.appendChild(r);
      }
    }
  });

  /* ---------- Hero fan: deals out on load, spreads as you scroll ---------- */
  const fan = document.querySelector('.fan');
  if (fan && !reduced) {
    fan.classList.add('is-stacked');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setTimeout(() => fan.classList.remove('is-stacked'), 250);
    }));
    // after the deal-out, scroll drives the spread without lag
    setTimeout(() => fan.querySelectorAll('.doc').forEach((d) => (d.style.transition = 'transform .15s linear')), 1300);
  }

  /* ---------- Story ---------- */
  const story = document.querySelector('.story');
  const visual = story && story.querySelector('.story-visual');
  const steps = story ? Array.from(story.querySelectorAll('.story-steps li')) : [];
  const lines = story ? Array.from(story.querySelectorAll('.xml-pane .ln[data-g]')) : [];
  const parts = story ? Array.from(story.querySelectorAll('.ps[data-g]')) : [];
  let lastStep = -1;
  if (story && !reduced) story.classList.add('is-live');

  function setStep(step) {
    if (step === lastStep) return;
    lastStep = step;
    steps.forEach((li, i) => {
      li.classList.toggle('is-active', i + 1 === step);
      li.classList.toggle('is-done', i + 1 < step);
    });
    lines.forEach((ln) => ln.classList.toggle('is-lit', Number(ln.dataset.g) === step));
    parts.forEach((p) => {
      const g = Number(p.dataset.g);
      p.classList.toggle('is-shown', g <= step);
      p.classList.toggle('is-lit', g === step);
    });
  }

  /* ---------- One scroll loop for everything ---------- */
  let ticking = false;
  function frame() {
    ticking = false;
    const y = window.scrollY;
    if (head) head.classList.toggle('is-scrolled', y > 8);
    if (fan && !reduced) {
      const s = Math.min(1, Math.max(0, y / (window.innerHeight * 0.8)));
      fan.style.setProperty('--s', s.toFixed(3));
    }
    if (story && story.classList.contains('is-live')) {
      const rect = story.getBoundingClientRect();
      const total = story.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -rect.top / total));
      visual.style.setProperty('--p', Math.min(1, p * 1.25).toFixed(3));
      setStep(Math.min(4, Math.floor(p * 5)));
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();
})();
