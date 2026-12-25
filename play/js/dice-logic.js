/* Three color dice in a box, with no screen code: how they fall, bounce, knock into each other and come to rest.
   A die is 1 wide. The movement never looks at the colors: they are put on by chance before each roll, so every color is equally likely. */
(function (root) {
  'use strict';
  const WIDE = 3.7, DEEP = 2.7, LEAN = 0.2, SHELF = 1.95; // half the tray, front to back, how far the board leans back, how high the shelf is
  const STEP = 1 / 240, GRAVITY = 30, SPIN = 6, ROUNDS = 3; // SPIN: how easily a cube of this size turns
  const BOUNCE = 0.42, GRIP = 0.34, SLOW = 1.6, STILL = 0.12, STILL_SECS = 0.1, STUCK = 1.4; // seconds after which a die that leans or lies on another gets a nudge
  const WILDEST = 5; // seconds of holding until the box shakes as hard as it can
  const SPOTS = [-2.8, -1.4, 0, 1.4, 2.8].flatMap((x) => [[x, 0.9], [x, 1.9]]); // places in the tray, side to side and front to back
  const SIDES = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, -1, 0]]; // top, front, right, left, back, bottom
  const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5]);
  const WALLS = [ // which way each one pushes, and where it stands. The front one is glass: it is never drawn.
    [[0, 1, 0], 0], [[1, 0, 0], -WIDE], [[-1, 0, 0], -WIDE], [[0, 0, -1], -DEEP], [[0, Math.sin(LEAN), Math.cos(LEAN)], 0],
  ];

  /* ---- Vectors, and turns as quaternions [x, y, z, w] ---- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const unit = (q) => { const n = Math.hypot(...q) || 1; return q.map((x) => x / n); };
  const about = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
  const undo = (q) => [-q[0], -q[1], -q[2], q[3]];
  const turn = (q, v) => { const t = cross(q, v).map((x) => x * 2); return plus(plus(v, t, q[3]), cross(q, t)); };
  function between(a, b, k) { // the short way round
    const c = a.reduce((sum, x, i) => sum + x * b[i], 0), to = c < 0 ? b.map((x) => -x) : b, angle = Math.acos(Math.min(1, Math.abs(c)));
    if (angle < 0.001) return to;
    return unit(a.map((x, i) => (x * Math.sin((1 - k) * angle) + to[i] * Math.sin(k * angle)) / Math.sin(angle)));
  }

  /* ---- Colors. A die has one color per side, and there are 24 ways to put it down. ---- */
  const DIE = [0, 1, 2, 3, 4, 5];
  const QUARTER = Math.PI / 2, side = (v) => SIDES.reduce((best, s, i) => (dot(s, v) > dot(SIDES[best], v) ? i : best), 0);
  const WAYS = [null, [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [2, 0, 0]].flatMap((tip) => [0, 1, 2, 3].map((k) => mul(about([0, 1, 0], k * QUARTER), tip ? about([Math.sign(tip[0]), 0, tip[2]], tip[0] === 2 ? Math.PI : QUARTER) : [0, 0, 0, 1])));
  const repaint = (paint, way) => SIDES.map((s) => paint[side(turn(undo(way), s))]); // the colors as they lie after that turn
  const anyWay = (rand) => WAYS[Math.floor(rand() * WAYS.length)];
  const topSide = (q) => side(turn(undo(q), [0, 1, 0]));
  const top = (die) => die.paint[topSide(die.q)];

  /* ---- Where they lie ---- */
  const slot = (i) => (i - 1) * 2.1;
  const backAt = (y) => -y * Math.tan(LEAN);
  const onShelf = (i, paint, rand) => ({ p: [slot(i), SHELF + 0.5, backAt(SHELF) + 0.68], q: about([0, 1, 0], (rand() - 0.5) * 0.3), paint });
  const shelf = (rand = Math.random) => [0, 1, 2].map((i) => onShelf(i, repaint(DIE, anyWay(rand)), rand));
  /* Lying in the tray with these colors up, for a save that only knows the colors. */
  const laid = (dice) => dice.map((c, i) => ({ p: [slot(i), 0.5, DEEP / 2 + (i % 2 ? 0.3 : -0.2)], q: about([0, 1, 0], 0.35 - i * 0.4), paint: repaint(DIE, WAYS.find((w) => repaint(DIE, w)[0] === c)) }));
  const tidy = (dice) => dice.map(({ p, q, paint }) => ({ p: p.map((x) => +x.toFixed(3)), q: q.map((x) => +x.toFixed(4)), paint }));

  /* From the tray back up to the shelf, each die turned a new way by chance. at(k) is the picture on the way, 0 to 1. */
  function lift(dice, rand = Math.random) {
    const trips = dice.map((d, i) => { const way = anyWay(rand), end = onShelf(i, repaint(d.paint, way), rand); return { d, end, to: mul(end.q, way), flip: i % 2 ? -1 : 1 }; });
    return {
      at: (k) => trips.map(({ d, end, to, flip }, i) => {
        const x = Math.min(1, Math.max(0, k * 1.25 - i * 0.125)), e = x * x * (3 - 2 * x);
        return { p: [0, 1, 2].map((a) => d.p[a] + (end.p[a] - d.p[a]) * e + (a === 1 ? Math.sin(Math.PI * e) * 0.5 : 0)), q: mul(about([flip, 0, 0], e * Math.PI * 2), between(d.q, to, e)), paint: d.paint };
      }),
      end: trips.map((t) => t.end),
    };
  }

  /* ---- Movement ---- */
  const some = (sim, n) => (sim.rand() - 0.5) * 2 * n;
  /* lock: its color has been called. Others can still push it along, but never onto another side. */
  const loose = (sim, d) => ({ p: [...d.p], q: [...d.q], paint: d.paint, lock: !!d.lock, calm: 0, next: sim.t + 0.45 + sim.rand() * 0.15, ...(d.lock ? { v: [0, 0, 0], w: [0, 0, 0] } : { v: [some(sim, 1.6), 0, 0.6 + sim.rand() * 1.4], w: [4 + sim.rand() * 9, some(sim, 4), some(sim, 7)] }) });
  function drop(dice, held = false, rand = Math.random) {
    const sim = { held, rand, t: 0, since: 0, from: 0, owed: 0, still: false, hit: () => {}, dice: [] };
    dice.forEach((d) => add(sim, d));
    return sim;
  }
  function add(sim, d) { sim.dice.push(loose(sim, d)); sim.since = sim.t; sim.still = false; }
  function hold(sim) { sim.held = true; sim.from = sim.t; sim.still = false; }
  const ease = (d) => (d.lock ? 0 : SPIN);
  /* A push at one corner: j along n. */
  const push = (d, r, n, j) => { d.v = plus(d.v, n, j); d.w = plus(d.w, cross(r, n), j * ease(d)); };
  function meet(sim, a, ra, n, deep, b, rb) { // a (and b) touch, and n points to a
    const speed = (d, r) => plus(d.v, cross(d.w, r));
    const v = b ? plus(speed(a, ra), speed(b, rb), -1) : speed(a, ra), into = dot(v, n);
    const heavy = (axis) => { const x = cross(ra, axis), y = b ? cross(rb, axis) : null; return 1 + ease(a) * dot(x, x) + (b ? 1 + ease(b) * dot(y, y) : 0); };
    if (into < 0) {
      const j = (-into * (into < -1.2 ? 1 + BOUNCE : 1)) / heavy(n);
      push(a, ra, n, j);
      if (b) push(b, rb, n, -j);
      const slide = plus(v, n, -into), fast = Math.hypot(...slide);
      if (fast > 0.001) { const way = slide.map((x) => x / fast), k = Math.min(GRIP * j, fast / heavy(way)); push(a, ra, way, -k); if (b) push(b, rb, way, k); }
      if (into < -1.8) sim.hit(-into);
    }
    if (deep > 0.004) { a.p = plus(a.p, n, deep * (b ? 0.15 : 0.3)); if (b) b.p = plus(b.p, n, deep * -0.15); }
  }
  function walls(sim, d, corners) {
    for (const [n, at] of WALLS) {
      if (dot(d.p, n) - at > 0.87) continue;
      for (const r of corners) { const deep = at - dot(d.p, n) - dot(r, n); if (deep > 0) meet(sim, d, r, n, deep); }
    }
  }
  function pair(sim, a, b, corners) {
    const gap = plus(a.p, b.p, -1), far = Math.hypot(...gap);
    if (far > 1.74) return;
    if (far < 1) meet(sim, a, [0, 0, 0], gap.map((x) => x / (far || 1)), 1 - far, b, [0, 0, 0]);
    for (const [one, two] of [[a, b], [b, a]]) for (const r of corners.get(one)) { // a corner of one inside the other
      const rel = plus(plus(one.p, r), two.p, -1), l = turn(undo(two.q), rel), deep = l.map((x) => 0.5 - Math.abs(x)), least = Math.min(...deep);
      if (least <= 0) continue;
      const axis = deep.indexOf(least), n = turn(two.q, [0, 1, 2].map((i) => (i === axis ? Math.sign(l[i]) || 1 : 0)));
      meet(sim, one, r, n, least, two, rel);
    }
  }
  function shake(sim, d) { // holding: the box keeps tossing them
    if (sim.t < d.next || d.p[1] > 1) return;
    const { rand } = sim, wild = Math.min(1, (sim.t - sim.from) / WILDEST), any = (n) => some(sim, n);
    d.next = sim.t + 0.1 + rand() * (0.3 - wild * 0.16);
    d.v = [d.v[0] * 0.5 + any(3.2 + wild * 2) - d.p[0] * 0.6, 3.6 + rand() * (2 + wild * 2.4), d.v[2] * 0.5 + any(2.6 + wild * 1.6) - (d.p[2] - DEEP / 2) * 0.8];
    d.w = [any(10 + wild * 8), any(6), any(10 + wild * 8)];
  }
  function settle(sim, d) { // let go: a die that is nearly done tips onto its nearest side, and one that leans gets a nudge
    const up = [0, 1, 0], axis = turn(d.q, SIDES[topSide(d.q)]), speed = Math.hypot(...d.v) + Math.hypot(...d.w) * 0.4, flat = axis[1] > 0.9995 && d.p[1] < 0.53;
    if (speed < SLOW * 1.5) { if (!d.lock) d.w = plus(d.w.map((x) => x * (1 - 4 * STEP)), cross(axis, up), 50 * STEP); d.v = [d.v[0] * (1 - 3 * STEP), d.v[1], d.v[2] * (1 - 3 * STEP)]; }
    d.calm = speed < (sim.t - sim.since > STUCK * 1.5 ? STILL * 4 : STILL) && flat ? d.calm + STEP : 0;
    if (d.calm > STILL_SECS) { d.lock = true; d.w = [0, 0, 0]; }
    if (d.lock || sim.t - sim.since < STUCK || flat || speed > SLOW || sim.t < d.next) return;
    d.next = sim.t + 0.5;
    const others = sim.dice.filter((o) => o !== d), room = (s) => Math.min(...others.map((o) => Math.hypot(s[0] - o.p[0], s[1] - o.p[2]))) - Math.hypot(s[0] - d.p[0], s[1] - d.p[2]) * 0.3;
    const [x, z] = SPOTS.reduce((best, s) => (room(s) > room(best) ? s : best)); // hop to where there is room
    d.v = [(x - d.p[0]) * 2.6, 4.6, (z - d.p[2]) * 2.6];
    d.w = [(sim.rand() - 0.5) * 9, 0, (sim.rand() - 0.5) * 9];
  }
  function step(sim) {
    const { dice } = sim;
    sim.t += STEP;
    for (const d of dice) {
      if (sim.held && !d.lock) shake(sim, d); else settle(sim, d);
      d.v = [d.v[0], d.v[1] - GRAVITY * STEP, d.v[2]];
      d.p = plus(d.p, d.v, STEP);
      d.q = unit(d.q.map((x, i) => x + mul([...d.w, 0], d.q)[i] * 0.5 * STEP));
    }
    const corners = new Map(dice.map((d) => [d, CORNERS.map((c) => turn(d.q, c))]));
    for (let i = 0; i < ROUNDS; i++) {
      dice.forEach((a, k) => dice.slice(k + 1).forEach((b) => pair(sim, a, b, corners)));
      for (const d of dice) walls(sim, d, corners.get(d));
    }
    if (!sim.held && dice.every((d) => d.calm > STILL_SECS)) sim.still = true;
  }
  function run(sim, secs) { for (sim.owed = Math.min(0.05, sim.owed + secs); sim.owed >= STEP && !sim.still; sim.owed -= STEP) step(sim); }
  const letGo = (sim) => { if (sim.held) { sim.held = false; sim.since = sim.t; } };
  /* To the end at once, for reduced motion and for a window nobody sees. */
  function finish(sim) { letGo(sim); for (let i = 0; i < 20 / STEP && !sim.still; i++) step(sim); }
  /* What came up: from left to right, or in the order they fell while some are left on the shelf. */
  const result = (sim, left = []) => { const rest = tidy(left.length ? sim.dice : [...sim.dice].sort((a, b) => a.p[0] - b.p[0])); return { dice: rest.map(top), rest: [...rest, ...left] }; };

  const api = { WIDE, DEEP, LEAN, SHELF, WILDEST, SIDES, DIE, WAYS, repaint, top, topSide, shelf, laid, lift, drop, add, hold, run, letGo, finish, result, turn, plus, dot, cross, backAt, slot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DICELOGIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
