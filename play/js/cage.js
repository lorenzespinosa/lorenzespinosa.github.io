/* The bingo ball cage: a tap rolls it for a moment, holding keeps it shaking, letting go sends one ball out.
   It never knows the number. BINGO shows that after the ball is out, so nothing here can give it away. */
(function (root) {
  'use strict';
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const TAP = 800, OUT = 380, WILDEST = 5000, HINT = 450, DRUMS = 350; // milliseconds
  const BALLS = 26, SIZE = 0.14, MIDDLE = 0.41, STEP = 1 / 120; // a ball compared to the cage, how far down the cage hangs, seconds per step of the physics
  const INK = '#2a0b1c', PAPER = '#fff8f1', GOLD = '#ffd84a';
  const COLORS = ['#ff7468', '#62b6ff', GOLD, '#5fe08c', '#c09bff', '#ffa64d', '#ff9edb', '#35d3cd'];
  const TURN = Math.PI * 2;
  let run = null; // { held, since, freed, balls, spin, drums, ... } while the cage is on the screen

  const wildness = () => (run.held || run.freed ? Math.min(1, ((run.freed || performance.now()) - run.since) / WILDEST) : 0);

  /* ---- The balls. The cage is a circle of size 1 around 0, 0. ---- */
  function fill(n) {
    return Array.from({ length: n }, (_, i) => ({ x: ((i % 5) - 2) * SIZE * 2.05, y: 0.72 - Math.floor(i / 5) * SIZE * 1.9, vx: 0, vy: 0, turn: Math.random() * TURN, color: COLORS[i % COLORS.length] }));
  }
  function knock(hit) { // only the harder hits are heard, and never too many at once
    const now = performance.now();
    if (hit < 0.9 || now - run.knocked < 95 - 50 * wildness()) return;
    run.knocked = now;
    root.FX.play('clack', { rate: 0.85 + Math.random() * 0.35, level: Math.min(1, 0.25 + hit * 0.18) });
  }
  function step(wild) {
    const { balls } = run, wall = 1 - SIZE, speed = 2.6 + wild * 2.2;
    for (const b of balls) {
      b.vy += 7.5 * STEP;
      if (Math.random() < STEP * (1.6 + wild * 5.4)) { b.vx += (Math.random() - 0.5) * (3 + wild * 4); b.vy -= 2 + Math.random() * (2.4 + wild * 2.6); }
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      b.turn += b.vx * STEP * 4;
      const far = Math.hypot(b.x, b.y);
      if (far > wall) { // bounce, and get dragged along by the turning cage
        const nx = b.x / far, ny = b.y / far, out = b.vx * nx + b.vy * ny, drag = 0.09 * (speed + b.vx * ny - b.vy * nx);
        b.x = nx * wall;
        b.y = ny * wall;
        if (out > 0) { b.vx -= 1.6 * out * nx; b.vy -= 1.6 * out * ny; knock(out); }
        b.vx -= ny * drag;
        b.vy += nx * drag;
      }
    }
    for (let i = 0; i < balls.length; i++) for (let k = i + 1; k < balls.length; k++) {
      const a = balls[i], b = balls[k], dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy) || 0.001;
      if (gap >= SIZE * 2) continue;
      const nx = dx / gap, ny = dy / gap, push = SIZE - gap / 2, meet = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      if (meet > 0) { const j = meet * 0.88; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; knock(meet); }
    }
    run.spin += speed * STEP;
  }

  /* ---- Drawing ---- */
  function disc(g, x, y, r, color, line) {
    g.beginPath();
    g.arc(x, y, r, 0, TURN);
    g.fillStyle = color;
    g.fill();
    if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
  }
  function drawBall(g, x, y, r, color, line, turn = 0, off = 0.12) { // the same ball as the one with the number, still blank
    disc(g, x, y, r, color, line);
    disc(g, x + Math.cos(turn) * r * off, y + Math.sin(turn) * r * off, r * 0.6, PAPER, line * 0.7);
  }
  function shape(g, points, color, line) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.lineWidth = line;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.stroke();
  }
  function draw(now) {
    const { canvas, g, w, h } = run, wild = wildness(), R = Math.min(w * 0.38, h * 0.3), line = Math.max(3, R * 0.028), t = now / 1000;
    const shake = calm.matches || run.freed ? 0 : R * (0.008 + wild * 0.03), cx = w / 2 + Math.sin(t * 57) * shake, cy = h * MIDDLE + Math.cos(t * 49) * shake * 0.6;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const foot = h * MIDDLE + R * 1.38, mid = w / 2;
    [-1, 1].forEach((s) => shape(g, [[mid + s * R * 0.62, cy + R * 0.7], [mid + s * R * 0.84, cy + R * 0.5], [mid + s * R * 1.06, foot], [mid + s * R * 0.78, foot]], '#ff7468', line));
    shape(g, [[mid - R * 1.16, foot - R * 0.06], [mid + R * 1.16, foot - R * 0.06], [mid + R * 1.16, foot + R * 0.08], [mid - R * 1.16, foot + R * 0.08]], GOLD, line);
    disc(g, cx, cy, R * 1.13, GOLD, line * 1.2);
    disc(g, cx, cy, R * 1.0, '#bfe3ff', line);
    g.lineWidth = line * 0.55;
    g.strokeStyle = '#677f99';
    for (const wide of [0, 0.42, 0.78]) { g.beginPath(); g.ellipse(cx, cy, R, R * wide, run.spin, 0, TURN); g.stroke(); } // the wires, turning with the rim
    run.balls.forEach((b) => drawBall(g, cx + b.x * R, cy + b.y * R, SIZE * R, b.color, line * 0.75, b.turn));
    for (let i = 0; i < 16; i++) { const a = run.spin + (i / 16) * TURN; disc(g, cx + Math.cos(a) * R * 1.065, cy + Math.sin(a) * R * 1.065, R * 0.034, i % 2 ? PAPER : '#ff7468', line * 0.5); } // the turning rim
    if (!run.freed) return;
    /* One ball jumps out of the top and comes at the room. */
    const p = Math.min(1, (now - run.freed) / OUT), up = 1 - (1 - p) ** 3, big = run.end / 2, r = SIZE * R + (big - SIZE * R) * p ** 2.2;
    drawBall(g, w / 2, cy - R * 0.2 - Math.sin(p * Math.PI) * R * 0.85 + (h / 2 - cy + R * 0.2) * up, r, GOLD, line * (0.75 + p), 0, 0);
  }
  function size() {
    const { canvas } = run, d = Math.min(2, root.devicePixelRatio || 1);
    run.w = canvas.clientWidth;
    run.h = canvas.clientHeight;
    canvas.width = run.w * d;
    canvas.height = run.h * d;
    run.g.setTransform(d, 0, 0, d, 0, 0);
    run.end = Math.min(run.w * 0.8, run.h * 0.62);
  }

  /* ---- Start, let go, stop ---- */
  function frame(now) {
    if (!run) return;
    if (!run.alive()) return stop(true);
    if (!run.held && !run.freed && now - run.since >= TAP) free(now);
    if (run.freed && now - run.freed >= (calm.matches ? 0 : OUT)) return finish();
    if (run.held && !run.drums && now - run.since > DRUMS) run.drums = root.FX.loop('drumroll', 0.25, 1.75);
    if (run.drums) run.drums.level(0.12 + wildness() * 0.88);
    run.box.classList.toggle('ready', run.held && now - run.since > HINT);
    if (!calm.matches) for (run.owed = Math.min(0.05, run.owed + (now - run.last) / 1000); run.owed >= STEP; run.owed -= STEP) step(0.25 + wildness() * 0.75);
    run.last = now;
    draw(now);
    run.raf = requestAnimationFrame(frame);
  }
  function free(now) {
    run.freed = now;
    run.box.classList.remove('ready');
    if (run.drums) run.drums.stop();
    root.FX.play('popout');
  }
  function stop(called_off) {
    if (!run) return;
    const { box, raf, drums, off } = run;
    cancelAnimationFrame(raf);
    if (drums) drums.stop();
    box.remove();
    run = null;
    document.body.classList.remove('rolling');
    root.FX.quiet(false);
    if (called_off) off();
  }
  const finish = () => { const { done, end } = run; stop(false); done(end); };

  /* what: { left: balls still in, held, alive: is the game still there, done: show the number, off: nothing was called } */
  function start(what) {
    if (run) return;
    const box = document.createElement('div');
    box.id = 'cage';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<canvas></canvas><p>Let go to see the number!</p>';
    document.body.append(box);
    const now = performance.now(), canvas = box.firstChild;
    run = { ...what, box, canvas, g: canvas.getContext('2d'), since: now, last: now, owed: 0, freed: 0, knocked: 0, spin: 0, drums: null, balls: fill(Math.max(1, Math.min(BALLS, what.left))) };
    if (what.word) box.lastChild.textContent = what.word;
    size();
    document.body.classList.add('rolling');
    root.FX.hush();
    root.FX.quiet(true);
    draw(now);
    run.raf = requestAnimationFrame(frame);
  }
  const letGo = () => { if (run) run.held = false; };
  root.addEventListener('resize', () => { if (run) size(); });
  /* The key can come up in another window, where nobody here would hear it. */
  root.addEventListener('blur', () => { if (run && run.held) stop(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && run) { if (run.held) stop(true); else finish(); } });

  /* The ball with its number lands big in the middle, then goes to its place. */
  function land(el, from) {
    if (!el || calm.matches) return;
    el.style.animation = 'none'; // it doesn't roll in as well
    const r = el.getBoundingClientRect(), dx = root.innerWidth / 2 - (r.left + r.width / 2), dy = root.innerHeight / 2 - (r.top + r.height / 2), k = Math.min(from / r.height, (root.innerWidth * 0.8) / r.width), at = `${dx}px ${dy}px`;
    el.animate([{ translate: at, scale: k * 0.94, zIndex: 9 }, { translate: at, scale: k * 1.06, zIndex: 9, offset: 0.07 }, { translate: at, scale: k, zIndex: 9, offset: 0.14 }, { translate: at, scale: k, zIndex: 9, offset: 0.7, easing: 'cubic-bezier(.5, 0, .2, 1)' }, { translate: '0 0', scale: 1, zIndex: 9 }], { duration: 1650 });
  }
  root.CAGE = { start, letGo, stop: () => stop(true), land, get rolling() { return !!run; } };
})(window);
