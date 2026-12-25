/* The Color Game box, drawn in code: three dice on a shelf, an upright board and a tray, like the one at the fair.
   One press drops one die. A long press drops all of them and the box keeps tossing them. Let go and they come to rest. The roll itself is in dice-logic.js. */
(function (root) {
  'use strict';
  const D = root.DICELOGIC, calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const INK = '#2a0b1c', PAPER = '#fff8f1', GOLD = '#ffd84a', BLUE = '#3f9be8', DEEP_BLUE = '#2873b5', BOARD = '#fff0cf', PLANK = '#efd6a4';
  const LIFT = 520, OPEN = 170, TAP = 350, SHOW = 300, LAST = 420; // ms: back to the shelf, a door tips, longer than this is a long press, between two colors, after the last
  const PART = 0.08; // how near the camera is while some dice are still on the shelf
  const HIGH = 3.1, LIP = 0.5, THICK = 0.2, PACE = 0.86; // the board, the front edge, the wood, and how fast time goes in the box
  const LIGHT = [-0.26, 0.88, 0.4];
  let colors = [], roll = null, view = { near: 0 }, drawn = '', freed = -1e4;

  /* ---- The camera: from the front for the drop, from above to read the colors ---- */
  const mix = (a, b, k) => a + (b - a) * k;
  function camera(near) {
    const tilt = mix(0.5, 1.12, near), far = mix(12, 11, near), aim = [0, mix(1.1, 0.4, near), mix(0.9, D.DEEP / 2, near)];
    const back = [0, Math.sin(tilt), Math.cos(tilt)], up = [0, Math.cos(tilt), -Math.sin(tilt)];
    return { eye: D.plus(aim, back, far), look: (p) => { const r = D.plus(p, aim, -1), z = far - D.dot(r, back); return [r[0] / z, -D.dot(r, up) / z, z]; } };
  }
  const topZ = D.backAt(HIGH), SIDE = D.WIDE + THICK;
  const WHOLE = [[-SIDE, HIGH + 0.25, topZ], [SIDE + 0.75, HIGH + 0.25, topZ], [-SIDE, -0.1, D.DEEP + THICK], [SIDE, -0.1, D.DEEP + THICK]];
  const TRAY = [[-SIDE, 0.5, 0], [SIDE, 0.5, 0], [-SIDE, 0, D.DEEP + THICK], [SIDE, 0, D.DEEP + THICK]];
  function fit(look, points, w, h) {
    const at = points.map(look), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), wide = Math.max(...xs) - Math.min(...xs), tall = Math.max(...ys) - Math.min(...ys), k = Math.min((w * 0.96) / wide, (h * 0.95) / tall);
    return [k, w / 2 - k * (Math.max(...xs) + Math.min(...xs)) / 2, h / 2 - k * (Math.max(...ys) + Math.min(...ys)) / 2];
  }

  /* ---- Drawing ---- */
  const shades = new Map();
  function shade(hex, dark) { // toward ink, in steps, so the same few colors come back
    const key = hex + Math.round(dark * 20);
    if (!shades.has(key)) { const part = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = part(hex), b = part(INK), k = Math.round(dark * 20) / 20; shades.set(key, `rgb(${a.map((x, i) => Math.round(mix(x, b[i], k))).join()})`); }
    return shades.get(key);
  }
  function scene(canvas, dice, { near = 0, open, pull = 0, shown = [], jolt = 0 }) {
    const g = canvas.getContext('2d'), dpr = Math.min(2, root.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const cam = camera(near), a = fit(cam.look, WHOLE, w, h), b = fit(cam.look, TRAY, w, h), [k, ox, oy] = a.map((x, i) => mix(x, b[i], near));
    const wood = Math.max(2.5, h * 0.011), sx = jolt * Math.sin(performance.now() * 0.061) * h, sy = jolt * Math.cos(performance.now() * 0.047) * h * 0.6;
    const at = (p) => { const [x, y] = cam.look(p); return [ox + sx + x * k, oy + sy + y * k]; };
    const path = (points) => { g.beginPath(); points.forEach((p, i) => { const [x, y] = at(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); };
    const shape = (points, fill, line = wood) => { path(points); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); } };
    const line = (points, color, size) => { path(points); g.lineWidth = size; g.strokeStyle = color; g.stroke(); };
    g.lineJoin = g.lineCap = 'round';
    const X = D.WIDE, Z = D.DEEP, on = (x, y, out = 0) => [x, y, D.backAt(y) + out]; // on the board

    /* The box */
    shape([on(-SIDE, 0), on(SIDE, 0), on(SIDE, HIGH + THICK), on(-SIDE, HIGH + THICK)], BLUE, wood * 1.5);
    shape([on(-X, 0), on(X, 0), on(X, HIGH), on(-X, HIGH)], BOARD);
    for (const y of [1, 2]) line([on(-X + 0.12, y), on(X - 0.12, y)], PLANK, wood * 0.8);
    shape([[-X, 0, 0], [X, 0, 0], [X, 0, Z], [-X, 0, Z]], BOARD);
    for (const x of [-1, 1]) line([[x * 0.97, 0, 0.12], [x * 0.97, 0, Z - 0.12]], PLANK, wood * 0.8);
    for (const s of [-1, 1]) {
      shape([[s * X, 0, 0], [s * X, 0, Z], [s * X, LIP, Z], [s * X, 1.05, D.backAt(1.05)]], DEEP_BLUE);
      shape([[s * X, LIP, Z], [s * SIDE, LIP, Z + THICK], [s * SIDE, 1.05, D.backAt(1.05)], [s * X, 1.05, D.backAt(1.05)]], BLUE);
    }
    /* One door per die, on a hinge, and the rope: down from the bar over the top, and along it to the knob */
    const hinge = D.backAt(D.SHELF) + 0.06, knob = [SIDE + 0.42, 2.05 - pull * 0.75, topZ + 0.3], bar = [[D.slot(0), HIGH + THICK, topZ], [SIDE + 0.42, HIGH + THICK, topZ], knob];
    const doors = [0, 1, 2].map((i) => { const flap = open[i] * 1.75, c = Math.cos(flap), n = Math.sin(flap), y = D.SHELF - n * 1.15, z = hinge + c * 1.15, l = D.slot(i) - 1, r = D.slot(i) + 1; return { i, y, z, l, r, y2: y - 0.16 * c, z2: z - 0.16 * n }; });
    for (const [color, size] of [[INK, 1.9], [PAPER, 0.8]]) { for (const d of doors) line([[D.slot(d.i), d.y, d.z], [D.slot(d.i), HIGH + THICK, topZ]], color, wood * size); line(bar, color, wood * size); }
    { const [x, y] = at(knob), r = k * 0.02; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#ff7468'; g.fill(); g.lineWidth = wood; g.strokeStyle = INK; g.stroke(); }
    for (const { y, z, l, r, y2, z2 } of doors) {
      shape([[l, D.SHELF, hinge], [r, D.SHELF, hinge], [r, y, z], [l, y, z]], GOLD);
      shape([[l, y, z], [r, y, z], [r, y2, z2], [l, y2, z2]], '#e8a81c');
    }

    /* Shadows lie on the tray, then the dice from back to front */
    for (const [i, d] of dice.entries()) {
      if (d.p[1] > D.SHELF && open[i] < 0.5) continue;
      const size = 0.66 + d.p[1] * 0.1, ring = Array.from({ length: 18 }, (_, i) => [Math.max(-X, Math.min(X, d.p[0] + 0.1 + Math.cos(i * 0.349) * size)), 0, Math.max(0.02, Math.min(Z, d.p[2] + Math.sin(i * 0.349) * size))]);
      path(ring); g.closePath(); g.fillStyle = `rgba(42,11,28,${(0.34 / (1 + d.p[1] * 0.8)).toFixed(3)})`; g.fill();
    }
    dice.map((d, i) => ({ d, i, far: Math.hypot(...D.plus(d.p, cam.eye, -1)) })).sort((m, n) => n.far - m.far).forEach(({ d, i }) => die(d, shown[i]));
    /* The front edge of the tray hides the feet of a die that lies close to it */
    shape([[-SIDE, LIP * 0.7, Z + THICK], [SIDE, LIP * 0.7, Z + THICK], [SIDE, -0.1, Z + THICK], [-SIDE, -0.1, Z + THICK]], DEEP_BLUE, wood * 1.3);
    shape([[-X, LIP * 0.7, Z], [X, LIP * 0.7, Z], [SIDE, LIP * 0.7, Z + THICK], [-SIDE, LIP * 0.7, Z + THICK]], BLUE);

    function die(d, lit) { // lit: 0 to 1 while its color is being shown, undefined before that
      const up = D.topSide(d.q), grow = lit === undefined ? 1 : 1 + Math.sin(Math.min(1, lit) * Math.PI) * 0.16;
      const faces = D.SIDES.map((s, i) => ({ i, n: D.turn(d.q, s) })).filter(({ n }) => D.dot(n, D.plus(cam.eye, D.plus(d.p, n, 0.5), -1)) > 0);
      const quad = (n, i, size) => { const u = D.turn(d.q, D.SIDES[(i === 0 || i === 5) ? 1 : 0]), v = D.cross(n, u), mid = D.plus(d.p, n, 0.5 * grow); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a1, b1]) => D.plus(D.plus(mid, u, a1 * size * grow), v, b1 * size * grow)); };
      for (const { i, n } of faces) shape(quad(n, i, 0.47), INK, wood * 1.5);
      for (const { i, n } of faces) {
        const top = lit !== undefined && i === up, dark = lit !== undefined && !top ? 0.6 * Math.min(1, lit * 2) : (1 - Math.max(0, D.dot(n, LIGHT))) * 0.3, color = shade(colors[d.paint[i]], top ? 0 : dark);
        const inner = quad(n, i, 0.36);
        path(inner); g.closePath(); g.fillStyle = color; g.fill(); g.lineWidth = k * 0.008; g.strokeStyle = color; g.stroke();
        if (top) { path(quad(n, i, 0.47)); g.closePath(); g.lineWidth = wood * 1.7; g.strokeStyle = PAPER; g.stroke(); }
      }
    }
  }

  /* ---- A roll. Every press drops the next die. A long press drops the rest and keeps rolling every die not called yet. ---- */
  const canvas = () => document.querySelector('.drop canvas');
  const fallen = () => roll.opens.filter(Boolean).length;
  const wild = () => (roll.sim && roll.sim.held ? Math.min(1, (roll.sim.t - roll.sim.from) / D.WILDEST) : 0);
  function clack(hit) { // only the harder knocks are heard, and never too many at once
    const now = performance.now();
    if (now - roll.knocked < 45) return;
    roll.knocked = now;
    root.FX.play('clack', { rate: 0.55 + Math.random() * 0.2, level: Math.min(1, 0.1 + hit * 0.11) });
  }
  function release(many) { // open the next doors, one just after the other
    const now = Math.max(performance.now(), roll.lift ? roll.since + LIFT + 90 : 0);
    for (let i = fallen(), k = 0; i < 3 && k < many; i++, k++) roll.opens[i] = now + k * 70;
  }
  function join(i) { // a die leaves its shelf
    const d = roll.dice[i];
    if (roll.sim) D.add(roll.sim, d); else { roll.sim = D.drop([...roll.dice.slice(0, roll.down).map((x) => ({ ...x, lock: true })), d]); roll.sim.hit = clack; }
  }
  function show(now) { // the colors: each one as its die stops, or after a long press all at the end, from left to right
    const { sim, lit } = roll, waits = sim.dice.map((d, i) => i).filter((i) => lit[i] === undefined && (roll.all ? sim.still : sim.dice[i].lock));
    if (!waits.length || now - roll.shown < SHOW) return;
    const next = waits.reduce((a, b) => (sim.dice[b].p[0] < sim.dice[a].p[0] ? b : a));
    lit[next] = roll.shown = now;
    root.FX.play('lamp');
    roll.light(sim.dice.filter((d, i) => lit[i] !== undefined).map(D.top));
  }
  function frame(now) {
    if (!roll) return;
    if (!roll.alive() || !canvas()) return stop();
    const secs = Math.min(0.05, (now - roll.last) / 1000), lifting = roll.lift ? Math.min(1, (now - roll.since) / LIFT) : 1;
    roll.last = now;
    if (roll.held && lifting === 1 && now - roll.pressed > TAP && !roll.all) { roll.all = true; release(3); }
    if (lifting === 1 && roll.lift) roll.dice = roll.lift.end;
    const open = roll.opens.map((at) => (lifting < 1 ? Math.max(0, 1 - lifting * 2.5) : at ? Math.min(1, Math.max(0, (now - at) / OPEN)) : 0));
    for (let i = roll.sim ? roll.sim.dice.length : roll.down; i < 3 && open[i] > 0.35 && lifting === 1; i++) { join(i); root.FX.play('clack', { rate: 0.45 }); }
    const { sim } = roll;
    if (sim && roll.held && roll.all && !sim.held) D.hold(sim);
    if (sim && !sim.still) D.run(sim, secs * PACE);
    const loud = sim && sim.held;
    if (loud && !roll.drums && sim.t - sim.from > 0.5) roll.drums = root.FX.loop('drumroll', 0.25, 1.75);
    if (roll.drums) roll.drums.level(loud ? 0.12 + wild() * 0.7 : 0);
    roll.hint(!!loud);
    const down = fallen(), all = down === 3;
    if (sim) {
      show(now);
      if (sim.still && !roll.held && sim.dice.length === down && sim.dice.every((d, i) => roll.lit[i] !== undefined) && now - roll.shown > (all ? LAST : 200)) return finish();
    }
    const aim = !sim ? view.near && roll.down ? PART : 0 : loud ? 0.55 : !all ? PART : sim.t - sim.since < 0.3 ? view.near : 1;
    view.near += (aim - view.near) * (1 - Math.exp(-secs * (sim ? 3.6 : 9)));
    if (sim && sim.still && all) view.near = Math.min(1, view.near + secs);
    const pulled = Math.max(...roll.opens.map((at) => at || 0)), age = now - pulled;
    scene(canvas(), lifting < 1 ? roll.lift.at(lifting) : [...(sim ? sim.dice : []), ...roll.dice.slice(sim ? sim.dice.length : 0)], { near: view.near, open, pull: age < 0 ? 0 : loud ? 1 : Math.min(1, age / OPEN) * Math.max(0, Math.min(1, 2 - age / 250)), shown: roll.lit.map((at) => (at === undefined ? at : (now - at) / 260)), jolt: loud ? 0.002 + wild() * 0.007 : 0 });
    roll.raf = requestAnimationFrame(frame);
  }
  function end() {
    const was = roll;
    cancelAnimationFrame(was.raf);
    if (was.drums) was.drums.stop();
    roll = null;
    drawn = '';
    document.body.classList.remove('rolling');
    root.FX.quiet(false);
    return was;
  }
  function stop() { if (roll) end().off(); } // the last result stays
  function finish() { const { sim, dice, done } = end(), what = D.result(sim, dice.slice(sim.dice.length)); if (what.dice.length === 3) view.near = 1; done(what); }
  function rush() { // to the end at once
    if (!roll.alive()) return stop();
    if (roll.lift) roll.dice = roll.lift.end;
    for (let i = roll.sim ? roll.sim.dice.length : roll.down; i < fallen(); i++) join(i);
    roll.sim.hit = () => {};
    D.finish(roll.sim);
    finish();
  }

  /* what: { held, dice: as they lie now, down: how many are in the tray, alive, light, hint, done, off } */
  function press(what) {
    const now = performance.now();
    if (!what.held && now - freed < 500) return; // the click that ends a press
    if (roll) { // the next one, while the last is still rolling
      if (roll.held || calm.matches) return;
      Object.assign(roll, { held: what.held, pressed: now });
      return release(1);
    }
    const again = what.down === 3, down = again ? 0 : what.down;
    roll = { ...what, down, lift: again ? D.lift(what.dice) : null, opens: [0, 1, 2].map((i) => (i < down ? 1 : 0)), lit: [0, 1, 2].map((i) => (i < down ? -1e4 : undefined)), since: now, last: now, pressed: now, shown: -1e4, knocked: 0, all: false, sim: null, drums: null };
    release(1);
    if (document.hidden || (calm.matches && !what.held)) return rush();
    document.body.classList.add('rolling');
    root.FX.quiet(true);
    roll.light(D.result({ dice: what.dice.slice(0, down) }, [0]).dice);
    if (calm.matches) { const was = roll; setTimeout(() => { if (roll === was) roll.hint(true); }, TAP); return; } // nothing moves: the colors come when the key goes up
    if (roll.lift) root.FX.play('whoosh', { rate: 1.2 });
    roll.raf = requestAnimationFrame(frame);
  }
  function letGo() {
    if (!roll || !roll.held) return;
    roll.held = false;
    freed = performance.now();
    if (freed - roll.pressed > TAP && !roll.all) { roll.all = true; release(3); } // also when it ends while the dice are still on their way up
    if (calm.matches) return rush();
    if (roll.sim) D.letGo(roll.sim);
  }
  root.addEventListener('blur', () => { if (roll && roll.held) stop(); }); // the key can come up in another window
  document.addEventListener('visibilitychange', () => { if (document.hidden && roll) { if (roll.held) stop(); else rush(); } });

  /* Lying still, before and after a roll. Drawn again only when something changed. */
  function rest(dice, down) {
    const c = canvas(), now = c && [c.clientWidth, c.clientHeight, down, JSON.stringify(dice)].join();
    if (roll || !c || (now === drawn && c.dataset.drawn)) return;
    drawn = now;
    c.dataset.drawn = 1;
    view.near = down === 3 ? 1 : down ? PART : 0;
    scene(c, dice, { near: view.near, open: [0, 1, 2].map((i) => +(i < down)), shown: [0, 1, 2].map((i) => (i < down ? 1 : undefined)) });
  }
  root.DICE = { press, letGo, stop, rest, paint: (list) => { colors = list; }, get rolling() { return !!roll; } };
})(window);
