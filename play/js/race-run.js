/* How racers move: strides, hops, lean, what they kick up, and a camera that runs with them. */
(function (root) {
  'use strict';
  const { RACERS, posed } = root.BOXART, calm = root.matchMedia('(prefers-reduced-motion: reduce)');

  /* rate: strides a second. beats: landings in one stride. hop: how high, as a share of its height. lean: nose down at full speed. charge: extra when it surges. kicks: what flies up. */
  const GAIT = {
    duck: { rate: 3.1, beats: 2, hop: 0.09, lean: 5, charge: 9 }, turtle: { rate: 2.5, beats: 2, hop: 0.07, lean: 2, charge: 6 },
    snail: { rate: 2.7, beats: 1, hop: 0.03, lean: 0, charge: 4 }, fish: { rate: 1.5, beats: 1, hop: 0.26, arc: 15, lean: 0, charge: 0 },
    car: { rate: 3, beats: 2, hop: 0.035, lean: 0, charge: -9 }, rocket: { rate: 4, beats: 2, hop: 0.03, lean: 0, charge: -7 },
    boat: { rate: 1.3, beats: 1, hop: 0.09, arc: 8, lean: -3, charge: -7 }, gift: { rate: 1.9, beats: 1, hop: 0.12, arc: 6, lean: -2, charge: -7 },
    pumpkin: { rate: 1.7, beats: 2, hop: 0.13, rolls: 1 }, egg: { rate: 1.6, beats: 2, hop: 0.12, rolls: 1 }, clover: { rate: 1.7, beats: 3, hop: 0.12, rolls: 1 },
    heart: { rate: 2.6, beats: 1, hop: 0.12, lean: 4, charge: 8 },
  };
  const KICKS = { water: { color: '#fff8f1', up: 260, fall: 900, life: 0.5, size: 0.05 }, grass: { color: '#fff8f1', up: 60, fall: -40, life: 0.5, size: 0.085, puff: true }, road: { color: '#fff8f1', up: 40, fall: -60, life: 0.45, size: 0.08, puff: true } };
  const MOST = 260, POSED = 26, POSED_SLOW = 12, SLOW = 0.019, LAG = 0.09, REACT = 0.14, LAUNCH = 0.22, CROUCH = 0.16; // POSED: how many racers get a new pose in one frame, and how many when frames take longer than SLOW seconds
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), odd = (i, k = 1) => (Math.sin(i * 127.1 * k + 311.7) * 43758.5453) % 1, own = (i, k) => Math.abs(odd(i, k)); // own: a number from 0 to 1 that stays with one racer
  const easeOut = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;

  /* The moving parts of one racer, found once. */
  const joints = (box, kind) => [...box.querySelectorAll('[data-part]')].map((g) => ({ g, name: g.dataset.part, at: (RACERS[kind].pivots || {})[g.dataset.part] || [0, 0] }));
  function strike(parts, kind, t, wind = 1) {
    const pose = RACERS[kind].pose ? RACERS[kind].pose(t) : {}, beat = Math.PI * 2 * ((t - 0.25) * GAIT[kind].beats - LAG);
    const extra = { hat: [0, -Math.max(0, Math.sin(beat)) * 3.5 * wind, -5 * wind + Math.sin(beat - 0.6) * 7 * wind], back: [0, 0, -8 * wind + Math.sin(beat * 1.5) * 9 * wind] };
    for (const { g, name, at } of parts) { const how = pose[name] || extra[name]; if (how) g.setAttribute('transform', posed(how, at)); }
  }

  /* A team of runners. els: one element each, whose first child holds the picture. whole: the element moves in one piece, with its place from spot(i), which halves the work for a crowd. */
  function team(els, kind, was, whole) {
    const n = els.length, g = GAIT[kind], rigs = els.map((e) => joints(e, kind)), bodies = whole ? els : els.map((e) => e.firstElementChild);
    const stride = was && was.stride.length === n ? was.stride : els.map((_, i) => own(i)), push = was && was.push.length === n ? was.push : els.map(() => 1);
    let tick = 0, usual = 1 / 60;
    /* speed 0..1.5: standing to sprinting. ready 0..1: how deep they crouch. effort(i): 1 is the pack's pace. late(i): seconds it waits after GO. landed(i): a foot came down. */
    function step(dt, { speed, ready = 0, effort, height, since = 9, late, landed, spot }) {
      tick++;
      if (dt) usual += (dt - usual) * 0.06;
      const each = Math.max(1, Math.ceil(n / (usual > SLOW ? POSED_SLOW : POSED))); // a slow computer keeps the race smooth and moves the feet less often
      for (let i = 0; i < n; i++) {
        const gone = clamp((since - own(i, 3) * REACT - (late ? late(i) : 0)) / LAUNCH, 0, 1), crouch = ready ? ready : 1 - easeOut(gone), going = ready ? 0 : speed * easeOut(gone);
        push[i] += (effort(i) - push[i]) * Math.min(1, dt * 5);
        const hard = clamp(push[i] - 1, -0.7, 1), before = Math.floor((stride[i] - 0.25) * g.beats);
        stride[i] += dt * g.rate * (0.88 + own(i, 2) * 0.24) * (going * (1 + hard * 0.35) + ready * 0.25);
        const t = stride[i] % 1, air = Math.abs(Math.sin(Math.PI * g.beats * (t - 0.25))), land = going ? Math.max(0, 1 - air * 2.6) : 0;
        if (landed && going > 0.4 && Math.floor((stride[i] - 0.25) * g.beats) !== before) landed(i, 1 + Math.max(0, hard));
        const up = air * g.hop * height * Math.min(1, going) * (1 + Math.max(0, hard) * 0.4), wide = 1 + 0.07 * land + 0.05 * Math.max(0, hard) * going - 0.02 * air * going + crouch * 0.08, tall = 1 - 0.12 * land + 0.03 * air * going - crouch * CROUCH;
        const squeeze = `scale(${wide.toFixed(3)},${tall.toFixed(3)})`, lift = `translate3d(${(-crouch * height * 0.16).toFixed(1)}px,${(-up).toFixed(1)}px,0)`;
        const turn = g.rolls ? stride[i] * 360 : (g.lean + g.charge * hard) * going + (g.arc ? -Math.cos(Math.PI * g.beats * (t - 0.25)) * g.arc * going : 0) - crouch * 5;
        const move = g.rolls ? `${lift} ${squeeze} rotate(${turn.toFixed(1)}deg)` : `${lift} rotate(${turn.toFixed(1)}deg) ${squeeze}`;
        bodies[i].style.transform = whole ? `${spot(i)} ${move}` : move;
        if (i % each === tick % each) strike(rigs[i], kind, t, going ? Math.min(1.2, going) : 0.2);
      }
    }
    return { step, stride, push };
  }

  /* Drops, dust and speed lines, on one small canvas behind the racers. */
  function spray(cv, track) {
    const c = cv.getContext('2d'), look = KICKS[track];
    let bits = [], lines = [], w = 0, h = 0;
    return {
      size(a, b) { w = cv.width = Math.round(a); h = cv.height = Math.round(b); },
      kick(x, y, size, hard) {
        for (let k = 0; k < 3 && bits.length < MOST; k++) bits.push({ x: x + (Math.random() - 0.5) * size * 0.3, y, vx: -(0.3 + Math.random() * 0.8) * size * 2.2, vy: -(0.3 + Math.random() * 0.7) * look.up * (size / 130) * hard, r: size * look.size * (0.5 + Math.random() * 0.8), age: 0 });
      },
      draw(dt, speed, rush) { // rush 0..1: how strongly the speed lines show
        c.clearRect(0, 0, w, h);
        c.fillStyle = look.color;
        bits = bits.filter((b) => (b.age += dt) < look.life);
        for (const b of bits) {
          const k = b.age / look.life;
          b.vy += look.fall * (h / 700) * dt;
          b.x += (b.vx - speed * w * 0.25) * dt;
          b.y += b.vy * dt;
          c.globalAlpha = look.puff ? 0.5 * (1 - k) : 0.9 * (1 - k * k);
          c.beginPath();
          c.arc(b.x, b.y, b.r * (look.puff ? 0.5 + k * 1.3 : 1 - k * 0.5), 0, 7);
          c.fill();
        }
        if (rush > 0 && lines.length < 14 && Math.random() < dt * 30) lines.push({ x: w * 1.05, y: Math.random() * h, len: w * (0.08 + Math.random() * 0.16), v: 1.3 + Math.random() * 0.7 });
        lines = lines.filter((l) => l.x + l.len > 0);
        c.globalAlpha = 0.34 * Math.max(0.3, rush);
        for (const l of lines) { l.x -= l.v * speed * w * dt; c.fillRect(l.x, l.y, l.len, Math.max(2, h * 0.006)); }
        c.globalAlpha = 1;
      },
    };
  }
  /* One racer on the spot: the winner's lap of honour. */
  function solo(el, kind) {
    const one = team([el], kind);
    let was = performance.now();
    return () => {
      const now = performance.now(), dt = Math.min(0.05, (now - was) / 1000);
      was = now;
      if (!calm.matches) one.step(dt, { speed: 0.8, effort: () => 1, height: el.clientHeight });
    };
  }
  root.RUN = { team, spray, solo, GAIT };
})(window);
