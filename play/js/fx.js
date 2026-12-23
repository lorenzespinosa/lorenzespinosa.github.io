/* Marquee bulbs, confetti and snow, all drawn in code. Sound is in sound.js. */
(function (root) {
  'use strict';
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- Marquee bulbs around the screen. They double as the clock. ---- */
  let bulbs = [], lit = -1;
  function layBulbs() {
    const box = document.getElementById('bulbs');
    const w = box.clientWidth, h = box.clientHeight;
    const gap = Math.max(34, Math.min(w, h) / 13);
    const nx = Math.max(4, Math.round(w / gap)), ny = Math.max(4, Math.round(h / gap));
    const pts = [];
    for (let i = 0; i < nx; i++) pts.push([(i / nx) * w, 0]);
    for (let i = 0; i < ny; i++) pts.push([w, (i / ny) * h]);
    for (let i = 0; i < nx; i++) pts.push([w - (i / nx) * w, h]);
    for (let i = 0; i < ny; i++) pts.push([0, h - (i / ny) * h]);
    const half = Math.round(nx / 2);
    const turned = pts.slice(half).concat(pts.slice(0, half)); // the clock starts at top centre
    box.innerHTML = turned.map(([x, y], i) => `<i style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--n:${i % 4}"></i>`).join('');
    bulbs = [...box.children];
    lit = -1;
  }
  function clock(fraction, hot = false) { // null = idle chase, 0..1 = time left, hot = last seconds
    const box = document.getElementById('bulbs');
    box.classList.toggle('hot', hot);
    if (fraction === null) {
      if (box.dataset.mode !== 'chase') { box.dataset.mode = 'chase'; bulbs.forEach((b) => b.classList.remove('off', 'edge')); lit = -1; }
      return;
    }
    box.dataset.mode = 'clock';
    const n = Math.ceil(fraction * bulbs.length);
    if (n === lit) return;
    lit = n;
    bulbs.forEach((b, i) => { b.classList.toggle('off', i < bulbs.length - n); b.classList.toggle('edge', n > 0 && i === bulbs.length - n); });
  }

  /* Hot Potato: single bulbs go on and off by chance. A few at a time, so the screen as a whole never flashes. */
  const CHANGE = 0.07;
  function flicker(dark) {
    const box = document.getElementById('bulbs');
    box.dataset.mode = 'clock';
    box.classList.remove('hot');
    lit = -1;
    bulbs.forEach((b) => { b.classList.remove('edge'); if (calm.matches) b.classList.remove('off'); else if (Math.random() < CHANGE) b.classList.toggle('off', Math.random() < dark); });
  }

  /* ---- Confetti and snow share one canvas ---- */
  let cv, c2, bits = [], flakes = [], snowing = false, raf = 0, last = 0;
  function size() {
    if (!cv) return;
    const d = Math.min(2, root.devicePixelRatio || 1);
    cv.width = root.innerWidth * d;
    cv.height = root.innerHeight * d;
    c2.setTransform(d, 0, 0, d, 0, 0);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), w = root.innerWidth, h = root.innerHeight;
    last = now;
    c2.clearRect(0, 0, w, h);
    if (snowing) {
      c2.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of flakes) {
        f.y += f.v * dt;
        f.a += dt;
        if (f.y > h + 8) { f.y = -8; f.x = Math.random() * w; }
        c2.beginPath();
        c2.arc(f.x + Math.sin(f.a) * 14, f.y, f.r, 0, 7);
        c2.fill();
      }
    }
    bits = bits.filter((b) => b.y < h + 30);
    for (const b of bits) {
      b.vy += 900 * dt;
      b.vx *= 1 - 1.1 * dt;
      b.vy = Math.min(b.vy, 430 + b.s * 16);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
      c2.save();
      c2.translate(b.x, b.y);
      c2.rotate(b.a);
      c2.fillStyle = b.c;
      c2.fillRect(-b.s / 2, (-b.s / 3) * Math.cos(b.a * 2), b.s, (b.s / 1.5) * Math.abs(Math.cos(b.a * 2)) + 1);
      c2.restore();
    }
    raf = bits.length || snowing ? requestAnimationFrame(frame) : 0;
    if (!raf) c2.clearRect(0, 0, w, h);
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function confetti(colors, n = 160) {
    if (calm.matches) return;
    const w = root.innerWidth, h = root.innerHeight;
    for (let i = 0; i < n; i++) {
      const side = i % 2;
      bits.push({
        x: side ? w * 0.96 : w * 0.04, y: h * 0.85, s: 8 + Math.random() * 12, a: Math.random() * 6, w: (Math.random() - 0.5) * 12,
        vx: (side ? -1 : 1) * (150 + Math.random() * w * 0.75), vy: -h * (0.7 + Math.random() * 0.75), c: colors[i % colors.length],
      });
    }
    kick();
  }
  function snow(on) {
    snowing = on && !calm.matches;
    if (snowing && !flakes.length)
      flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * root.innerWidth, y: Math.random() * root.innerHeight, r: 1.5 + Math.random() * 3.5, v: 22 + Math.random() * 46, a: Math.random() * 6 }));
    kick();
  }
  function init() {
    cv = document.getElementById('fx');
    c2 = cv.getContext('2d');
    size();
    layBulbs();
    root.addEventListener('resize', () => { size(); layBulbs(); });
  }

  /* The bulbs answer together with the sound, and a win brings the crowd in. */
  const APPLAUSE_MS = 700, WIN_SECS = 1.8;
  function play(name, how) {
    root.SOUND.play(name, how);
    if (['good', 'bad', 'win'].includes(name)) root.MOTION.mood(name);
    if (name === 'win') root.SOUND.dip(WIN_SECS);
    if (name === 'win') setTimeout(root.SOUND.play, APPLAUSE_MS, 'applause');
  }
  root.FX = { ...root.SOUND, init, play, clock, flicker, confetti, snow };
})(window);
