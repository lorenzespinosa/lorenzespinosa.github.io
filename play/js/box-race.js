/* The race: up to 100 ducks, snails, rockets and friends. The clock moves them, so the race lasts exactly as long as you set. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, L, FX, ART, esc } = K, { RACERS, racer } = root.BOXART, LOOKS = root.BOXLOOKS, RUN = root.RUN;
  const LANES = 8, COAST_SECS = 1.05, WAVE = 0.045, COAST = 0.07, LAMPS = 3, LAMP_SECS = 0.65, HURRY = 1.08; // more racers than LANES run as one crowd
  const SHOWN = 24, LEADERS = 3, SETTLE = 60, MARKS = [[0, 'Start'], [0.25, 'A quarter'], [0.5, 'Halfway'], [0.75, 'Nearly there']], TILE = 240, KERB = 160, FREEZE = 0.08, PASS_MS = 1500, TOP = 150, STEP = 0.15; // TILE: px before the ground repeats
  const LENGTHS = [[10, '10 sec'], [20, '20 sec'], [30, '30 sec'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [600, '10 min']];
  let memo = {}, parts = null, lap = null, lastLead = 0, lastPass = 0, kept = null; // kept: the race before a redraw, so a redraw moves nobody
  const course = (r) => { if (memo.seed !== r.seed || memo.n !== r.field.length) memo = { seed: r.seed, n: r.field.length, ...B.race(r.field.length, L.rng(r.seed)) }; return memo; };
  const go = (out = []) => {
    K.H.S.box.run = { out };
    const o = K.opts(), field = dressed(K.still(), o), secs = o.secs;
    K.H.S.box.opts = { ...K.H.S.box.opts, race: o }; // the same looks next time, also after a reload
    K.H.start(LAMPS * LAMP_SECS);
    return { phase: 'ready', secs, out, field, seed: 1 + Math.floor(Math.random() * 2 ** 31), kind: o.kind };
  };
  /* A look belongs to a place on the list, so it stays the same from race to race until somebody shuffles. */
  function dressed(people, o) {
    if (!o.dress) return people;
    const looks = LOOKS.deal(B.MAX_NAMES, o.seed, K.xmas());
    return people.map((p, i) => ({ ...p, look: looks[p.id === undefined ? i : p.id] }));
  }
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); }; // new looks every day, the same after a reload
  const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
  const wear = (o) => K.H.change(() => { K.H.S.box.opts = { ...K.H.S.box.opts, race: o }; });
  const word = (o) => RACERS[o.kind].name.toLowerCase();

  function lead(r, now) {
    if (now - lastLead < 400) return;
    lastLead = now;
    const crowd = r.field.length > LANES, front = parts.front, top = r.field.map((p, i) => [p, parts.at[i]]).sort((a, b) => b[1] - a[1]).slice(0, crowd ? LEADERS : 1);
    parts.front = top[0][0].id === undefined ? top[0][0].name : top[0][0].id;
    if (front !== undefined && front !== parts.front && now - lastPass > PASS_MS) { lastPass = now; FX.play('pass'); }
    K.show(document.querySelector('#tooltitle'), (crowd ? '<span>In front</span>' : '') + top.map(([p], i) => `<span class="lead-chip" style="--c:${p.color}">${crowd ? `<b>${i + 1}</b>${LOOKS.racer(r.kind, p)}` : 'In front: '}<span>${esc(p.name)}</span></span>`).join(''));
  }

  root.BOX.TOOLS.race = {
    name: 'Duck Race', line: '2 to 100 racers', people: 'Who’s racing?', go: 'Start the race',
    tone: (o, xmas) => ({ water: xmas ? 'bring' : 'bingo', grass: xmas ? 'bingo' : 'bring', road: 'song' }[RACERS[o.kind].track]),
    timed: true, get ticks() { const r = K.run(); return !!r && r.phase === 'go'; }, opts: { kind: 'duck', secs: 20, dress: true, seed: today() },
    /* Everybody in what they will wear, with a button for new looks. */
    lineup(people, o) {
      const more = people.length - SHOWN;
      return `<div class="row lineup-top"><b>${o.dress ? 'Random looks' : 'Plain racers'}</b>${o.dress ? K.bx('shuffle', 'Shuffle', { c: 'shuffle' }) : ''}${K.bx('dress', o.dress ? 'Plain' : 'Dress them up', { c: 'chip-btn' })}</div>
      <div class="cast ${people.length <= 6 ? 'few' : people.length <= 12 ? 'dozen' : ''}">${dressed(people, o).slice(0, SHOWN).map((p) => `<div style="--c:${p.color}">${LOOKS.racer(o.kind, p)}<span>${esc(p.name)}</span></div>`).join('')}${more > 0 ? `<div class="more">and ${more} more</div>` : ''}</div>`;
    },
    setup: (o) => `${K.field('What’s racing?', `<div class="racers">${Object.entries(RACERS).map(([k, x]) => `<button class="chip" data-a="bx" data-v='set:kind:"${k}"' aria-pressed="${o.kind === k}">${racer(k, '#ffd84a')}${x.name}</button>`).join('')}</div>`)}
      ${K.field('How long?', K.chips('secs', LENGTHS), 'The bulbs count it down, so a long race is also a timer.')}`,
    start: () => go(),
    ends(r) {
      if (r.phase === 'ready') { K.setRun({ phase: 'go' }); FX.play('go'); K.H.start(r.secs); return; }
      if (r.phase === 'go') { K.setRun({ phase: 'finish' }); if (RACERS[r.kind].track === 'water') FX.play('splash'); FX.play('win'); FX.play('cheer'); K.H.start(COAST_SECS); return; }
      const c = course(r);
      K.setRun({ phase: 'done', winner: r.field[c.order[0]], places: c.order.slice(1, 3).map((i) => r.field[i]) });
      K.H.party(160);
    },
    next(r) { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = go(r.out); }); },
    does: {
      shuffle: (r, o) => wear({ ...o, dress: true, seed: newSeed() }),
      dress: (r, o) => wear({ ...o, dress: !o.dress }),
      without(r) { // the winner sits out the next one
        if (r.phase === 'done' && r.field.length > 2) K.H.act(() => { K.H.S.box.run = go([...r.out, r.winner.id]); });
      },
    },
    rings: (r) => r.phase === 'done',
    bulbs: (r, t) => (r.phase === 'ready' ? 1 : r.phase === 'go' && t ? t.left / t.dur : null),
    tune: (r) => ({ ready: null, go: 'chase', finish: null }[r.phase]),
    play(r, o) {
      if (r.phase === 'done') {
        const worn = LOOKS.describe(r.kind, r.winner.look), rest = r.places.map((p, i) => `<span style="--c:${p.color}">${i + 2}. ${esc(p.name)}</span>`).join('');
        return {
          mid: `<div class="lead solo">${LOOKS.racer(r.kind, r.winner)}</div>${K.jersey(r.winner)}<div class="say">wins the race${worn ? ` ${worn}` : ''}!</div><div class="rest">${rest}</div>`,
          ctl: K.awardButton() + (r.field.length > 2 ? K.bx('without', 'Race again without the winner') : '') + K.H.btn('next', 'Race again', { k: 'Space', c: 'go' }),
        };
      }
      const n = r.field.length, crowd = n > LANES, track = RACERS[r.kind].track, rolls = RACERS[r.kind].rolls;
      const one = (p, i) => { // a number is worn, a name hangs below. Neither rolls along with a pumpkin.
        const no = String(p.id + 1), tag = !crowd ? '' : p.name === no ? `<i class="tag no">${no}</i>` : `<i class="tag">${esc(p.name)}</i>`;
        return `<div class="racer ${rolls ? 'rolls' : ''}" style="--i:${i}"><div>${LOOKS.racer(r.kind, p)}</div>${tag}</div>`;
      };
      const scenery = `${crowd ? '' : r.field.map(() => '<div class="lane"></div>').join('')}<div class="ground"></div><div class="kerb"></div><div class="kerb low"></div>${MARKS.map(([, label]) => `<div class="mark"><span>${label}</span></div>`).join('')}<div class="line"><span>Finish</span><i class="tape"></i><i class="tape low"></i></div><canvas class="spray" aria-hidden="true"></canvas>`;
      return {
        title: { ready: 'On your marks', finish: 'Across the line!' }[r.phase] || 'And they’re off!',
        mid: `<div class="track ${track} ${crowd ? 'crowd' : ''}" style="--n:${n}" role="img" aria-label="${n} ${word(o)} racing">${crowd ? '' : `<div class="docks">${r.field.map((p) => `<div style="--c:${p.color}"><span>${esc(p.name)}</span></div>`).join('')}</div>`}
          <div class="course ${crowd && !rolls && !K.calmMotion.matches ? 'whole' : ''}">${scenery}${again(r) ? '' : r.field.map(one).join('')}</div></div>${r.phase === 'ready' ? `<div class="gantry" aria-hidden="true">${'<i></i>'.repeat(LAMPS)}</div>` : '<div class="shoutout" aria-hidden="true"></div>'}`,
        ctl: '',
      };
    },
    mount(el, r) {
      const box = el.querySelector('.course'), hero = el.querySelector('.lead.solo');
      lap = hero && r.phase === 'done' ? RUN.solo(hero, r.kind) : null;
      if (!box) { parts = null; return; }
      if (r.phase === 'ready') FX.ready('chase'); // so the music can hit on GO, also after a reload
      const old = again(r), n = r.field.length, crowd = n > LANES;
      const els = old || [...box.querySelectorAll('.racer')], whole = crowd && !RACERS[r.kind].rolls && !K.calmMotion.matches, ratio = r.field[0].look ? 128 / 138 : 1.23, line = box.querySelector('.line');
      const same = kept && kept.seed === r.seed && kept.n === n ? kept : null;
      const before = same && { ys: same.parts.ys, h: same.parts.h }; // only the numbers, so the old screen can be forgotten
      const place = () => {
        const h = box.clientHeight, w = box.clientWidth;
        const size = crowd ? B.crowdSize(n, w, h) : (() => { const tall = Math.min((h / n) * 0.94, h * 0.42), wide = Math.min(tall * ratio, w * 0.3); return { w: wide, h: wide / ratio }; })();
        const start = crowd ? B.grid(n, size, w, h) : els.map(() => ({ back: 0 }));
        const ys = !crowd ? els.map((_, i) => (h / n) * (i + 0.55) - size.h / 2) : parts.ys || before ? (parts.ys || before.ys).map((y) => Math.min(h - size.h, (y * h) / (parts.h || before.h))) : start.map((g) => g.y);
        Object.assign(parts, { w, h, size, start, ys, run: w - size.w, settled: parts.settled || !!before || r.phase === 'ready' });
        box.style.setProperty('--size', `${size.h}px`);
        els.forEach((d) => { d.style.width = `${size.w}px`; });
        parts.spray.size(w, h);
        parts.end = null;
      };
      const team = RUN.team(els, r.kind, same && same.team, whole);
      parts = { els, whole, spots: [], at: [], zs: [], crowd, place, team, spray: RUN.spray(box.querySelector('.spray'), RACERS[r.kind].track), line, tape: line.querySelector('.tape'), ground: box.querySelector('.ground'), kerbs: [...box.querySelectorAll('.kerb')], marks: [...box.querySelectorAll('.mark')], was: performance.now() };
      lastLead = 0;
      place();
      if (old) { old.forEach((d) => d.classList.remove('won')); box.append(...old); } // after place(), so they are styled once and not twice
      kept = { seed: r.seed, n, team, parts, calm: K.calmMotion.matches };
    },
    draw(el, r, p) {
      if (lap) lap();
      if (!parts || !el) return;
      const box = el.querySelector('.course');
      if (box.clientWidth !== parts.w || box.clientHeight !== parts.h) parts.place();
      const now = performance.now(), stopped = K.H.S.timer && !K.H.S.timer.end, dt = stopped ? 0 : Math.min(0.05, (now - parts.was) / 1000); // no running on the spot while the clock stands still
      parts.was = now;
      if (r.phase === 'ready') lamps(el, Math.floor(p * LAMPS) + 1);
      if (K.calmMotion.matches) drawCalm(el, r, p, dt); else drawRun(el, r, p, dt);
      if (r.phase === 'go') lead(r, now);
    },
  };

  function lamps(el, on) {
    if (parts.lamps === on || on > LAMPS) return;
    if (parts.lamps !== undefined || on === 1) FX.play('beep');
    parts.lamps = on;
    el.querySelectorAll('.gantry i').forEach((x, i) => x.classList.toggle('on', i < on));
  }
  /* The same racers again after a redraw. Drawing a hundred of them anew would freeze the picture right at GO. */
  const again = (r) => (kept && kept.seed === r.seed && kept.n === r.field.length && kept.calm === K.calmMotion.matches ? kept.parts.els : null);
  /* The moment of winning: the lane lights up and the winner grows. */
  function crownWinner(win, k) {
    const d = parts.els[win], lane = document.querySelectorAll('.lane')[win];
    d.classList.add('won');
    if (lane) lane.classList.add('won');
    const grow = `scale(${(1 + (parts.crowd ? 0.9 : 0.25) * k).toFixed(3)})`, { w, h } = parts.size;
    if (parts.whole && !K.calmMotion.matches) parts.spots[win] += ` translate(${w * 0.35}px,${h * -0.28}px) ${grow} translate(${w * -0.35}px,${h * 0.28}px)`; // it grows from the same point as in a small race
    else d.style.transform += ` ${grow}`;
    d.style.zIndex = TOP;
  }
  const slide = (el, x) => { el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; };
  function put(xs) {
    parts.els.forEach((d, i) => {
      const spot = `translate3d(${xs[i].toFixed(1)}px,${parts.ys[i].toFixed(1)}px,0)`;
      if (parts.whole) parts.spots[i] = spot;
      if (!parts.whole || K.calmMotion.matches) d.style.transform = spot; // reduced motion can be switched on in the middle of a race
      if (!parts.crowd) return;
      const z = Math.max(1, Math.min(TOP - 1, Math.round((parts.h - parts.ys[i]) / (parts.size.h * STEP)))); // a hat never covers the name above it
      if (parts.zs[i] !== z) { parts.zs[i] = z; d.style.zIndex = z; } // written only when it changes: a new order makes the browser draw the whole crowd again
    });
  }
  /* Where everybody is across the screen, in px, and where the finish line is by the course itself. */
  function across(ats, p, dt) {
    const { to, xs } = B.pack(ats, parts.start, p, parts.run);
    if (parts.crowd) {
      if (!parts.settled) for (let i = 0; i < SETTLE; i++) B.dodge(xs, parts.ys, parts.size, parts.h, 1 / 60); // after a reload in the middle of a race
      parts.settled = true;
      if (p > 0) B.dodge(xs, parts.ys, parts.size, parts.h, dt);
    }
    return { xs, to };
  }

  /* The camera runs along: the ground rushes by, and the signs and the finish line arrive with it. */
  function drawRun(el, r, p, dt) {
    const c = course(r), ready = r.phase === 'ready', over = r.phase === 'finish', secs = r.secs || K.opts().secs, t = ready ? 0 : over ? secs : p * secs, nose = parts.size.w * 0.9;
    const q = ready ? 0 : over ? 1 : p, ats = c.runs.map((x) => B.at(x, q)), { xs, to } = across(ats, q, dt), last = !ready && t >= B.lastStretch(secs);
    if (parts.end === null) { const done = c.runs.map((x) => B.at(x, 1)); parts.end = B.pack(done, parts.start, 1, parts.run).to(1) + nose; parts.off = Math.max(...B.pack(done.map(() => 0), parts.start, 0, parts.run).xs) + nose; }
    const pace = (B.ground(t, secs) - B.ground(t - 0.02, secs)) / 0.02, sprint = (B.ground(secs, secs) - B.ground(secs - 0.02, secs)) / 0.02;
    const after = over ? Math.max(0, p * COAST_SECS - FREEZE) : 0, frozen = over && after === 0, brake = (sprint * (after - (after * after) / (2 * COAST_SECS))) * parts.w; // a blink of stillness at the line, then they run on
    const gone = B.ground(t, secs) * parts.w, ahead = (at) => (B.ground(at * secs, secs) * parts.w - gone), speed = over ? sprint * (1 - after / COAST_SECS) : pace;
    const win = c.order[0];
    if (over) { xs[win] += Math.min(1, after / 0.45) * Math.min(parts.size.w * 0.7, Math.max(0, parts.w - parts.size.w - xs[win])); }
    parts.at = ats;
    put(xs);
    if (over) crownWinner(win, Math.min(1, after / 0.25));
    parts.team.step(frozen ? 0 : dt, {
      spot: (i) => parts.spots[i],
      speed: ready ? 0 : Math.min(1.45, speed / 0.9), ready: ready ? 0.35 + 0.65 * p : 0, since: ready || over ? 9 : t, height: parts.size.h, late: (i) => (parts.start[i].back / parts.size.w) * WAVE, effort: (i) => (ready || over ? 1 : B.effort(c.runs[i], p)),
      landed: (i, hard) => { if (Math.random() < 14 / parts.els.length) parts.spray.kick(xs[i] + parts.size.w * 0.32, parts.ys[i] + parts.size.h * 0.95, parts.size.h, hard); },
    });
    parts.spray.draw(dt, speed, last && !over ? 1 : 0);
    slide(parts.line, parts.end + ahead(1) - brake);
    if (over && !parts.cut) { parts.cut = true; parts.line.style.setProperty('--cut', `${(((parts.ys[c.order[0]] + parts.size.h * 0.6) / parts.h) * 100).toFixed(1)}%`); }
    parts.marks.forEach((m, i) => slide(m, (i ? parts.w * 0.6 : parts.off) + ahead(MARKS[i][0]) - brake));
    slide(parts.ground, -((gone + brake) % TILE));
    parts.kerbs.forEach((k) => slide(k, -((gone + brake) % KERB)));
    cues(el, r, t, secs);
  }
  /* GO!, the last stretch, and the sounds that belong to them. */
  function cues(el, r, t, secs) {
    const from = B.lastStretch(secs), over = r.phase === 'finish', last = r.phase !== 'ready' && t >= from;
    if (last && parts.last === false) { FX.play('lastlap'); FX.play('cheer'); }
    if (parts.last !== last) { parts.last = last; FX.tempo(last && !over ? HURRY : 1); el.querySelector('.track').classList.toggle('last', last && !over); }
    const say = r.phase !== 'go' ? '' : t < 0.8 ? 'Go!' : last && t < from + 1.1 ? 'Last stretch!' : '';
    K.show(el.querySelector('.shoutout'), say && `<b class="${t < 0.8 ? 'go' : 'late'}">${say}</b>`);
  }
  /* Reduced motion: a still camera, still pictures, and everybody simply moves along. */
  function drawCalm(el, r, p, dt) {
    const c = course(r), over = r.phase === 'finish', q = r.phase === 'ready' ? 0 : over ? 1 : p, ats = c.runs.map((x) => B.at(x, q) + (over ? COAST * p * x.end : 0)), nose = parts.size.w * 0.9;
    const { xs, to } = parts.crowd ? across(ats, q, dt) : { xs: ats.map((a) => a * (parts.run - parts.line.offsetWidth * 2.2)), to: (a) => a * (parts.run - parts.line.offsetWidth * 2.2) };
    parts.at = ats;
    put(xs);
    slide(parts.line, to(1) + nose);
    parts.marks.forEach((m, i) => slide(m, to(MARKS[i][0]) + nose));
    if (over) crownWinner(c.order[0], 1);
    const secs = r.secs || K.opts().secs;
    cues(el, r, q * secs, secs);
  }
})(window);
