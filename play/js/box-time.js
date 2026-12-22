/* Timers and clocks: countdown, calm, speech, exam, stopwatch, clock and days until. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, FX, ART, esc } = K, T = root.BOX.TOOLS, { digits, show } = K;
  const next = { k: 'Space', c: 'go' };
  const MIN = 60, CHIME = 'chime';
  const mins = (n) => `${n} min`;
  const hold = () => K.H.btn('next', K.H.held ? 'Carry on' : 'Stop the clock', { k: 'Space' });
  /* Space stops and starts a running timer; when it is over, it starts a new one. */
  const nextOr = (make) => (r) => { if (r.phase === 'up' || r.phase === 'over') K.H.act(() => { K.H.S.box.run = make(); }); else K.H.pause(); };
  const face = (id = 'face') => `<div class="digits" id="${id}"></div>`;
  const clockText = (d, h24, secs = false) => {
    const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'), s = secs ? `:${String(d.getSeconds()).padStart(2, '0')}` : '';
    return h24 ? `${h}:${m}${s}` : `${h % 12 || 12}:${m}${s}`;
  };
  const ampm = (d, h24) => (h24 ? '' : d.getHours() < 12 ? ' am' : ' pm');
  const longPick = (list) => list.map((n) => [n, n === 60 ? '1 hour' : n > 60 ? `${n / 60} hours` : mins(n)]);
  const own = (label) => K.field(label, `<div class="pair">${K.step('m', 'Minutes', 1, (x) => `${x}<small> min</small>`)}${K.step('s', 'Seconds', 5, (x) => `${x}<small> sec</small>`)}</div>`);
  const quick = (list) => `<div class="chips">${list.map((m) => K.bx(`quick:${m}`, m === 60 ? '1 hour' : mins(m), { c: 'chip-btn' })).join('')}</div>`;
  const quickDoes = { quick(r, o, m) { K.H.change(() => { const box = K.H.S.box; box.opts = { ...box.opts, [box.tool]: { ...box.opts[box.tool], m: Number(m), s: 0 } }; }); } };
  const noTime = (o) => (o.m * MIN + o.s < 1 ? 'Set at least one second' : '');

  /* ---- Countdown ---- */
  const count = () => { const o = K.opts(); K.H.start(o.m * MIN + o.s); FX.play('on'); return { phase: 'run', look: o.look }; };
  const FUSE = 'M196 120C250 40 330 40 400 96s150 60 214 4 150-70 210-8';
  const popper = `<svg class="fuse" viewBox="0 -12 900 210" aria-hidden="true"><g stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round"><path id="cord" fill="none" stroke-width="22" pathLength="100" d="${FUSE}"/><path id="cord2" fill="none" stroke="var(--paper)" stroke-width="10" pathLength="100" d="${FUSE}"/><g stroke-width="8"><rect x="14" y="58" width="180" height="128" rx="22" fill="#ff7267"/><path fill="none" stroke="var(--gold)" stroke-width="20" stroke-linecap="butt" d="M66 62v120M142 62v120"/><rect x="14" y="58" width="180" height="128" rx="22" fill="none"/></g><path id="spark" fill="var(--gold)" stroke-width="7" d="M0-38 10-12 36-14 16 4 26 30 0 16-26 30-16 4-36-14-10-12z"/></g></svg>`;
  T.countdown = {
    name: 'Countdown', line: 'Or a burning fuse', tone: 'bring', opts: { m: 5, s: 0, look: 'numbers' }, limits: { m: [0, 180], s: [0, 55] },
    about: 'For quizzes, breaks, cooking and “be back in five”.', timed: true, ticks: true, inPlace: true, does: quickDoes, check: noTime,
    setup: () => `${K.field('How long?', quick([1, 3, 5, 10, 15, 30, 60]))}${own('Or set it exactly')}${K.field('Look', K.chips('look', [['numbers', 'Big numbers'], ['fuse', 'Burning fuse']]))}`,
    start: count, next: nextOr(count), rings: (r) => r.phase === 'up',
    ends() { K.setRun({ phase: 'up' }); FX.play('buzz'); K.H.party(160); },
    bulbs: (r, t) => (t ? t.left / t.dur : 0),
    play: (r) => (r.phase === 'up' ? { mid: `<div class="huge big words">${r.look === 'fuse' ? 'Boom!' : 'Time’s up!'}</div>`, ctl: K.H.btn('next', 'Start it again', next) }
      : { mid: `${r.look === 'fuse' ? popper : ''}${face()}`, ctl: hold() }),
    draw(el, r, p, left) {
      if (r.phase !== 'run') return;
      show(el.querySelector('#face'), digits(B.time(left)));
      el.querySelector('#face').classList.toggle('hot', left <= 10000);
      const cord = el.querySelector('#cord');
      if (!cord) return;
      const keep = 100 * (1 - p), at = cord.getPointAtLength(cord.getTotalLength() * (1 - p)), wild = K.calmMotion.matches ? 1 : 0.9 + Math.random() * 0.35;
      [cord, el.querySelector('#cord2')].forEach((c) => c.setAttribute('stroke-dasharray', `${keep} 200`));
      el.querySelector('#spark').setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) scale(${wild.toFixed(2)})`);
    },
  };

  /* ---- Calm: no numbers, no ticking, no flashing ---- */
  const CALM = {
    jar: ['Jar of water', `<g stroke="var(--ink)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path fill="var(--paper)" d="M120 66h160v26q46 18 46 70v184q0 44-44 44H118q-44 0-44-44V162q0-52 46-70z"/><g clip-path="url(#jar)"><g id="water"><path fill="#62b6ff" stroke="none" d="M-160 0q30-16 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0V420H-160z"/></g></g><path fill="none" d="M120 66h160v26q46 18 46 70v184q0 44-44 44H118q-44 0-44-44V162q0-52 46-70z"/><rect x="106" y="24" width="188" height="44" rx="12" fill="var(--gold)"/></g><clipPath id="jar"><path d="M120 66h160v26q46 18 46 70v184q0 44-44 44H118q-44 0-44-44V162q0-52 46-70z"/></clipPath>`],
    candle: ['Candle', `<g stroke="var(--ink)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><clipPath id="dish"><path d="M-50-200h500v560H-50z"/></clipPath><g clip-path="url(#dish)"><g id="wax"><path d="M200 60V30"/><path id="flame" fill="var(--gold)" d="M200-46q34 40 28 62-6 22-28 22t-28-22q-6-22 28-62z"/><path fill="var(--paper)" d="M142 78q0-20 20-20h76q20 0 20 20v360H142z"/><path fill="none" d="M166 62v34q0 12 12 12t12-12V62"/></g></g><path fill="#ff7267" d="M84 352h232l-26 42H110z"/></g>`],
    sunset: ['Sunset', `<g stroke="var(--ink)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><clipPath id="view"><rect x="-150" y="-30" width="700" height="420" rx="34"/></clipPath><g clip-path="url(#view)"><rect id="sky" x="-150" y="-30" width="700" height="420" stroke="none" fill="#8fd0ff"/><circle id="sun" cx="200" cy="0" r="58" fill="var(--gold)"/><path fill="#2f63b8" d="M-200 270q25-12 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0v140H-200z"/><path fill="none" stroke="#fff8f1" stroke-width="6" d="M-80 318h90M70 340h70M230 316h90M370 346h110M160 368h60"/></g><rect x="-150" y="-30" width="700" height="420" rx="34" fill="none"/></g>`],
  };
  const settle = () => { const o = K.opts(); K.H.start(o.m * MIN + o.s); return { phase: 'run', look: o.look }; };
  const mix = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(' ')})`;
  T.calm = {
    name: 'Calm Timer', line: 'No numbers, no ticks', tone: 'bring', opts: { m: 5, s: 0, look: 'jar' }, limits: { m: [0, 180], s: [0, 55] },
    about: 'For quiet work, story time or anyone who finds a ticking clock stressful. It ends with one soft chime.', timed: true, inPlace: true, does: quickDoes, check: noTime,
    setup: () => `${K.field('How long?', quick([1, 3, 5, 10, 15, 30, 60]))}${own('Or set it exactly')}${K.field('What to watch', K.chips('look', Object.entries(CALM).map(([k, x]) => [k, x[0]])))}`,
    start: settle, next: nextOr(settle), calm: true,
    ends() { K.setRun({ phase: 'up' }); FX.play(CHIME); },
    bulbs: (r, t) => (t ? t.left / t.dur : 0),
    play: (r) => (r.phase === 'up' ? { title: 'Calm timer', mid: '<div class="wordbox"><div class="word fit">All done</div></div>', ctl: K.H.btn('next', 'Start it again', next) }
      : { title: 'Calm timer', mid: `<svg class="scene ${r.look}" viewBox="${r.look === 'sunset' ? '-156 -36 712 432' : '0 -50 400 450'}" role="img" aria-label="${CALM[r.look][0]}">${CALM[r.look][1]}</svg>`, ctl: hold() }),
    draw(el, r, p) {
      if (r.phase !== 'run') return;
      const t = K.calmMotion.matches || K.H.held ? 0 : performance.now() / 1000, get = (id) => el.querySelector(id);
      if (r.look === 'jar') get('#water').setAttribute('transform', `translate(${(((t * 12) % 120)).toFixed(1)} ${(130 + 262 * p).toFixed(1)})`);
      if (r.look === 'candle') { get('#wax').setAttribute('transform', `translate(0 ${(262 * p).toFixed(1)})`); get('#flame').setAttribute('transform', `rotate(${(Math.sin(t * 1.7) * 3).toFixed(1)} 200 38)`); }
      if (r.look === 'sunset') { get('#sun').setAttribute('cy', (56 + 282 * p).toFixed(1)); get('#sky').setAttribute('fill', p < 0.6 ? mix([143, 208, 255], [255, 166, 118], p / 0.6) : mix([255, 166, 118], [70, 40, 92], (p - 0.6) / 0.4)); }
    },
  };

  /* ---- Speech: green, amber, red, with a word for each ---- */
  const SAY = { green: 'Keep going', amber: 'Start wrapping up', red: 'Finish now' };
  const talk = () => { K.H.start(K.opts().total * MIN); FX.play('show'); return { phase: 'run' }; };
  const lamps = '<svg class="lamps3" viewBox="78 10 144 280" aria-hidden="true"><rect x="84" y="18" width="132" height="264" rx="38" fill="var(--ink)"/><circle class="red" cx="150" cy="68" r="34"/><circle class="amber" cx="150" cy="150" r="34"/><circle class="green" cx="150" cy="232" r="34"/></svg>';
  T.speech = {
    name: 'Speech Timer', line: 'Green, amber, red', tone: 'bring', opts: { total: 5, amber: 60, red: 30 },
    about: 'For toasts, demos and presentations. The whole screen changes color, and it says what to do.', timed: true, inPlace: true,
    setup: () => `${K.field('How long is the talk?', K.chips('total', longPick([1, 2, 3, 5, 10, 15, 20, 30, 45, 60])))}
      ${K.field('Turn amber with', K.chips('amber', [[30, '30 sec left'], [60, '1 min left'], [120, '2 min left'], [300, '5 min left']]))}${K.field('Turn red with', K.chips('red', [[10, '10 sec left'], [30, '30 sec left'], [60, '1 min left'], [120, '2 min left']]))}`,
    check: (o) => (o.amber <= o.red ? 'Amber has to come before red' : o.amber >= o.total * MIN ? 'The talk is too short for that amber light' : ''),
    start: talk,
    next(r) { if (r.phase === 'over') K.H.act(() => { K.setRun({ phase: 'up', late: Date.now() - r.since }); }); else nextOr(talk)(r); },
    ends() { K.setRun({ phase: 'over', since: Date.now() }); FX.play(CHIME); },
    bulbs: (r, t) => (t ? t.left / t.dur : 0),
    play: (r) => (r.phase === 'up' ? { title: 'Speech timer', mid: `<div class="wordbox"><div class="word fit">Big hand!</div></div><div class="say">${r.late < 1000 ? 'Right on time.' : `${B.time(r.late)} over time.`}</div>`, ctl: K.H.btn('next', 'Next speaker', next) }
      : { title: 'Speech timer', mid: `<div class="talk">${lamps}<div>${face()}<div class="huge big words" id="cue"></div></div></div>`, ctl: r.phase === 'over' ? K.H.btn('next', 'They’re done', next) : hold() + K.bx('finish', 'They’re done') }),
    does: { finish() { K.H.act(() => { K.H.S.timer = null; K.setRun({ phase: 'up', late: 0 }); }); } },
    draw(el, r, p, left) {
      if (r.phase === 'up') return;
      const o = K.opts(), over = r.phase === 'over', now = over ? 'red' : B.light(left, o.amber, o.red);
      if (document.body.dataset.light && document.body.dataset.light !== now) FX.play(CHIME);
      document.body.dataset.light = now;
      show(el.querySelector('#face'), digits(over ? `+${B.time(Math.floor((Date.now() - r.since) / 1000) * 1000)}` : B.time(left)));
      show(el.querySelector('#cue'), over ? 'Over time' : SAY[now]);
    },
  };

  /* ---- Exam: plain, quiet and readable from the back of a hall ---- */
  const sit = () => {
    const o = K.opts(), reading = o.read > 0;
    K.H.start((reading ? o.read : o.write) * MIN);
    return { phase: reading ? 'read' : 'write', began: Date.now() };
  };
  T.exam = {
    name: 'Exam Timer', line: 'Plain and quiet', tone: 'exam', opts: { title: '', note: '', read: 0, write: 60, h24: false }, timed: true, inPlace: true,
    about: 'Black on white, no sound until the end. If the page closes, the time left is kept.',
    setup: (o) => `<div class="field"><b><label for="etitle">Exam name</label></b><input type="text" id="etitle" data-box="title" maxlength="60" value="${esc(o.title)}" placeholder="Biology, paper 1"></div>
      <div class="field"><b><label for="enote">Second line</label></b><input type="text" id="enote" data-box="note" maxlength="60" value="${esc(o.note)}" placeholder="Room 4. Phones off, please."></div>
      ${K.field('Reading time first', K.chips('read', [[0, 'None'], [5, '5 min'], [10, '10 min'], [15, '15 min']]))}
      ${K.field('Writing time', `<div class="pair">${K.step('write', 'Minutes', 5, (x) => `${x}<small> min</small>`)}${K.chips('write', [[30, '30'], [60, '60'], [90, '90'], [120, '120']])}</div>`)}`,
    limits: { write: [5, 300] }, start: sit, next: nextOr(sit),
    ends(r) {
      FX.play(CHIME);
      if (r.phase === 'read') { K.setRun({ phase: 'write' }); K.H.start(K.opts().write * MIN); } else K.setRun({ phase: 'up', ended: Date.now() });
    },
    bulbs: (r, t) => (t ? t.left / t.dur : 0),
    does: { h24() { K.H.change(() => { const b = K.H.S.box; b.opts = { ...b.opts, exam: { ...b.opts.exam, h24: !K.opts().h24 } }; }); } },
    play: (r, o) => ({
      title: esc(o.title) || 'Exam',
      mid: `${o.note ? `<div class="say">${esc(o.note)}</div>` : ''}<div class="say phase">${{ read: 'Reading time. No writing yet.', write: 'Time left', up: 'Pens down, please.' }[r.phase]}</div>${r.phase === 'up' ? '<div class="digits">0:00</div>' : face()}
        <dl class="times"><div><dt>Started</dt><dd id="began"></dd></div><div><dt>Time now</dt><dd id="now"></dd></div><div><dt>${r.phase === 'up' ? 'Ended' : r.phase === 'read' ? 'Writing starts' : 'Ends'}</dt><dd id="ends"></dd></div></dl>`,
      ctl: (r.phase === 'up' ? K.H.btn('next', 'Start it again', next) : hold()) + K.bx('h24', o.h24 ? '12-hour clock' : '24-hour clock'),
    }),
    draw(el, r, p, left) {
      const { h24 } = K.opts(), at = (ms) => { const d = new Date(ms); return digits(clockText(d, h24)) + ampm(d, h24); }, put = (id, v) => show(el.querySelector(id), v);
      if (r.phase !== 'up') put('#face', digits(B.time(left)));
      put('#began', at(r.began)); put('#now', at(Date.now())); put('#ends', at(r.phase === 'up' ? r.ended : Date.now() + left));
    },
  };

  /* ---- Stopwatch ---- */
  const spent = (r) => r.before + (r.from ? Date.now() - r.from : 0);
  const toggle = (r) => { K.H.act(() => { K.setRun(r.from ? { before: spent(r), from: null, phase: 'still' } : { from: Date.now(), phase: 'run' }); FX.play(r.from ? 'show' : 'on'); }); };
  const lap = (r) => { if (r.from) K.H.act(() => { K.setRun({ laps: [...r.laps, spent(r)].slice(-99) }); FX.play('click'); }); };
  T.stopwatch = {
    name: 'Stopwatch', line: 'With laps', tone: 'bring', direct: true, opts: {},
    start: () => ({ phase: 'still', before: 0, from: null, laps: [] }), next: toggle, pause(r) { toggle(r); return true; },
    key(k, r) { if (k === 'l') { lap(r); return true; } if (k === 'r' && !r.from) { T.stopwatch.does.reset(); return true; } return false; },
    does: { lap, reset() { K.H.act(() => { K.H.S.box.run = T.stopwatch.start(); }); } },
    bulbs: (r) => (r.from || r.before ? 1 - (spent(r) % 60000) / 60000 : null),
    play: (r) => ({
      mid: `${face()}${r.laps.length ? '<div class="laps laps-head"><div><b>Lap</b><span>Lap time</span><span>Total time</span></div></div>' : ''}<ol class="laps">${r.laps.map((t, i) => ({ i, t, own: t - (r.laps[i - 1] || 0) })).slice(-5).reverse().map((x) => `<li><b>Lap ${x.i + 1}</b><span>${B.lap(x.own)}</span><span>${B.lap(x.t)}</span></li>`).join('')}</ol>`,
      ctl: (r.from ? K.bx('lap', 'Lap', { k: 'L' }) : r.before ? K.bx('reset', 'Back to zero', { k: 'R' }) : '') + K.H.btn('next', r.from ? 'Stop' : r.before ? 'Carry on' : 'Start', next),
    }),
    draw: (el, r) => show(el.querySelector('#face'), digits(B.lap(spent(r)))),
  };

  /* ---- Clock. The bulbs are the seconds. ---- */
  const hand = (id, len, w, color = 'var(--ink)') => `<path id="${id}" stroke="${color}" stroke-width="${w}" d="M100 ${100 + (id === 'hs' ? 16 : 0)}V${100 - len}"/>`;
  T.clock = {
    name: 'Clock', line: 'Bulbs are seconds', tone: 'bring', direct: true, opts: { h24: false }, start: () => ({ phase: 'on' }),
    does: { h24() { K.H.change(() => { K.H.S.box.opts = { ...K.H.S.box.opts, clock: { h24: !K.opts().h24 } }; }); } },
    bulbs: () => 1 - (Date.now() % 60000) / 60000,
    play: (r, o) => ({
      title: '<span id="date"></span>',
      mid: `<div class="clock2"><svg viewBox="0 0 200 200" aria-hidden="true"><g stroke="var(--ink)" stroke-linecap="round"><circle cx="100" cy="100" r="95" fill="var(--gold)" stroke-width="5"/><circle cx="100" cy="100" r="80" fill="var(--paper)" stroke-width="5"/>${Array.from({ length: 12 }, (_, i) => `<path stroke-width="${i % 3 ? 4 : 8}" transform="rotate(${i * 30} 100 100)" d="M100 28v${i % 3 ? 5 : 9}"/>`).join('')}${hand('hh', 40, 10)}${hand('hm', 60, 7)}${hand('hs', 64, 3.5, '#d3203f')}<circle cx="100" cy="100" r="6" fill="var(--ink)" stroke="none"/></g></svg>${face()}</div>`,
      ctl: K.bx('h24', o.h24 ? '12-hour clock' : '24-hour clock'),
    }),
    draw(el) {
      const d = new Date(), { h24 } = K.opts(), s = d.getSeconds(), m = d.getMinutes() + s / 60, turn = (id, a) => el.querySelector(id).setAttribute('transform', `rotate(${a.toFixed(1)} 100 100)`);
      turn('#hs', s * 6); turn('#hm', m * 6); turn('#hh', ((d.getHours() % 12) + m / 60) * 30);
      show(el.querySelector('#face'), digits(clockText(d, h24)) + (h24 ? '' : `<small>${ampm(d, h24)}</small>`));
      show(el.querySelector('#date'), d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }));
    },
  };

  /* ---- Days until ---- */
  const chosen = (o) => {
    if (o.day === 'own') return { name: o.what.trim() || 'the big day', days: B.daysTo(new Date(), o.date), date: new Date(`${o.date}T12:00`) };
    const all = B.holidays(new Date());
    return all.find((h) => h.id === o.day) || all[0];
  };
  T.days = {
    name: 'Days Until', line: 'Holidays or your date', tone: 'bring', go: 'Show it', opts: { day: 'next', what: '', date: '' },
    about: 'Leave it up in the kitchen or the office. It changes by itself at midnight.',
    setup: (o) => `${K.field('Which day?', K.chips('day', [['next', 'The next holiday'], ...B.holidays(new Date()).map((h) => [h.id, h.name]), ['own', 'Your own date']]))}
      ${o.day === 'own' ? `<div class="field"><b><label for="dwhat">What’s happening?</label></b><input type="text" id="dwhat" data-box="what" maxlength="40" value="${esc(o.what)}" placeholder="Maya’s wedding"></div><div class="field"><b><label for="dwhen">When?</label></b><input type="date" id="dwhen" data-box="date" value="${esc(o.date)}"></div>` : ''}`,
    check: (o) => (o.day !== 'own' ? '' : B.daysTo(new Date(), o.date) === null ? 'Pick a date first' : B.daysTo(new Date(), o.date) < 0 ? 'That date has already passed' : ''),
    start(o) { if (chosen(o).days === 0) { FX.play('win'); K.H.party(160); } return { phase: 'on' }; }, rings: () => true,
    play: () => ({ title: '<span id="date"></span>', mid: '<div class="until" id="until"></div>' }),
    draw(el) {
      const c = chosen(K.opts()), days = c.days;
      show(el.querySelector('#date'), c.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }));
      show(el.querySelector('#until'), days < 0 ? `<div class="huge big count">${-days}</div><div class="say">${days === -1 ? 'day' : 'days'} since ${esc(c.name)}</div>` : days ? `<div class="huge big count">${days}</div><div class="say">${days === 1 ? 'day' : 'days'} until ${esc(c.name)}</div>` : `<div class="huge big words">It’s today!</div><div class="say">${esc(c.name)}</div>`);
    },
  };
})(window);
