/* Pickers: the wheel, Last Light On, numbers, groups and Who Goes First. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, L, FX, ART, esc } = K, T = root.BOX.TOOLS;
  const SPIN_SECS = 5, LIGHT_SECS = 9, ROLL_SECS = 1.6, SECS_EACH = 0.45;
  const slow = (p) => 1 - (1 - p) ** 2.2; // fast start, slow stop, and nobody knows who until the very end
  const next = { k: 'Space', c: 'go' };
  const again = (make) => (r) => { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = make(r); }); };
  const without = (make) => (r) => { if (r.phase === 'done' && r.field.length > 2) K.H.act(() => { K.H.S.box.run = make({ ...r, out: [...r.out, r.winner.id] }); }); };
  let last = null;

  /* ---- The wheel ---- */
  const spin = (r = {}) => {
    const out = r.out || [];
    K.H.S.box.run = { out };
    const field = K.still(), i = Math.floor(Math.random() * field.length), from = (r.to || 0) % 360;
    K.H.start(SPIN_SECS);
    return { phase: 'spin', out, field, i, from, to: B.wheelStop(field.length, i, from) };
  };
  function wheelArt(field) {
    const n = field.length, half = Math.PI / n, at = (a, r) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
    const short = (s) => (s.length > 16 ? `${s.slice(0, 14).trim()}…` : s); // the full name is always beside the wheel
    const fill = (i) => (field[i].team === undefined && i === n - 1 && n % 6 === 1 ? K.PALETTE[3] : field[i].color);
    return `<svg class="wheel" viewBox="-106 -106 226 212" aria-hidden="true"><g id="spin">${field.map((p, i) => {
      const a = i * 2 * half, size = Math.min(15, 330 / n, 66 / (short(p.name).length * 0.6));
      return `<path fill="${fill(i)}" stroke="var(--ink)" stroke-width="${n > 40 ? 0.8 : 1.8}" d="M0 0L${at(a - half, 100)}A100 100 0 0 1 ${at(a + half, 100)}z"/><text transform="rotate(${(i * 360) / n})" x="86" y="${size * 0.36}" text-anchor="end" font-size="${size.toFixed(2)}">${esc(short(p.name))}</text>`;
    }).join('')}</g><circle r="100" fill="none" stroke="var(--ink)" stroke-width="5"/><circle r="13" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/><path fill="var(--gold)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" d="M88 0l28-13v26z" class="pin"/></svg>`;
  }
  T.wheel = {
    name: 'Name Wheel', line: 'Spin for a name', tone: 'bingo', people: 'Who’s on the wheel?', go: 'Spin the wheel', opts: {},
    setup: () => `<div class="poster-in">${ART.picture('wheel')}<p>Everyone gets the same size slice, so everyone has the same chance.</p><p>After a spin you can take the winner off and go again.</p></div>`,
    start: () => spin(),
    ends(r) { K.setRun({ phase: 'done', winner: r.field[r.i] }); FX.play('win'); K.H.party(130); },
    next: again(spin), does: { without: without(spin) },
    play: (r) => ({
      title: r.phase === 'done' ? 'The wheel has spoken' : 'Round and round',
      mid: `<div class="spinner">${wheelArt(r.field)}<div class="result">${r.phase === 'done' ? `<div class="say">It’s</div>${K.jersey(r.winner)}` : '<div class="say">Who will it be?</div><div class="wordbox"><div class="word jersey" id="under"></div></div>'}</div></div>`,
      ctl: r.phase === 'done' ? K.awardButton() + (r.field.length > 2 ? K.bx('without', 'Take them off and spin') : '') + K.H.btn('next', 'Spin again', next) : '',
    }),
    draw(el, r, p) {
      const angle = r.phase === 'done' ? r.to : K.calmMotion.matches ? r.from : r.from + (r.to - r.from) * slow(p), g = el.querySelector('#spin'), under = el.querySelector('#under');
      g.setAttribute('transform', `rotate(${angle.toFixed(2)})`);
      if (!under) return;
      const i = B.wheelAt(r.field.length, angle);
      if (i !== last) { if (last !== null) { FX.play('click'); root.MOTION.knock(el.querySelector('.pin'), -14); } last = i; under.textContent = r.field[i].name; under.style.setProperty('--c', r.field[i].color); }
    },
    mount() { last = null; },
  };

  /* ---- Last Light On: one bulb each, and they go out ---- */
  const dim = (r = {}) => {
    const out = r.out || [];
    K.H.S.box.run = { out };
    const field = K.still();
    K.H.start(Math.min(LIGHT_SECS, 3 + field.length * 0.6));
    return { phase: 'dim', out, field, order: L.shuffle(field.map((_, i) => i)) };
  };
  const bulb = '<svg viewBox="40 14 220 262" aria-hidden="true"><g stroke="var(--ink)" stroke-width="12" stroke-linejoin="round"><path class="glass" d="M150 22a92 92 0 0 1 56 165q-14 11-14 27h-84q0-16-14-27A92 92 0 0 1 150 22z"/><path fill="var(--paper)" d="M108 214h84v20q0 34-42 34t-42-34z"/></g></svg>';
  T.lights = {
    name: 'Last Light On', line: 'One bulb each', tone: 'bingo', people: 'Who gets a bulb?', go: 'Lights on', opts: {},
    setup: () => `<div class="poster-in">${ART.picture('lights')}<p>Everyone gets a light bulb. They go out one at a time, slower and slower.</p><p>The last one still lit is picked.</p></div>`,
    start: () => dim(),
    ends(r) { K.setRun({ phase: 'done', winner: r.field[r.order[r.order.length - 1]] }); FX.play('win'); K.H.party(130); },
    next: again(dim), does: { without: without(dim) }, rings: (r) => r.phase === 'done',
    play(r) {
      if (r.phase === 'done') return {
        mid: `<div class="lead solo">${ART.picture('lights')}</div>${K.jersey(r.winner)}<div class="say">is the last light on!</div>`,
        ctl: K.awardButton() + (r.field.length > 2 ? K.bx('without', 'Go again without them') : '') + K.H.btn('next', 'Go again', next),
      };
      const n = r.field.length, cols = Math.min(n, Math.max(2, Math.ceil(Math.sqrt(n * 1.9))));
      return { title: 'Last light on', mid: `<div class="lamps-grid" style="--cols:${cols};--rows:${Math.ceil(n / cols)}">${r.field.map((p) => `<div>${bulb}<span>${esc(p.name)}</span></div>`).join('')}</div>` };
    },
    mount(el, r) { last = 0; },
    draw(el, r, p) {
      if (r.phase !== 'dim') return;
      const cells = el.querySelectorAll('.lamps-grid > div'), times = B.lightsOut(r.field.length, 1), gone = times.filter((t) => t <= p + 1e-9 && t < 1).length;
      if (gone > last) FX.play('lamp');
      if (gone !== last || !last) { r.order.forEach((who, k) => cells[who].classList.toggle('out', k < gone)); last = gone; K.show(document.querySelector('#tooltitle'), `${r.field.length - gone} lights left`); }
    },
  };

  /* ---- Pick a number ---- */
  const roll = (r = {}) => {
    const o = K.opts(), used = r.used || [], n = B.number(o.from, o.to, used, o.once);
    if (n === null) return null;
    K.H.start(ROLL_SECS);
    return { phase: 'roll', value: n, used };
  };
  T.number = {
    name: 'Pick a Number', line: 'From any range', tone: 'bingo', go: 'Pick one', opts: { from: 1, to: 100, once: true },
    about: 'For raffles, tickets, turns and “guess what I’m thinking”.',
    setup: (o) => `<div class="pair"><div class="field"><b><label for="nfrom">From</label></b><input type="number" id="nfrom" data-box="from" value="${o.from}" min="0" max="999999"></div><div class="field"><b><label for="nto">To</label></b><input type="number" id="nto" data-box="to" value="${o.to}" min="0" max="999999"></div></div>
      ${K.field('Can a number come up twice?', K.chips('once', [[true, 'No repeats'], [false, 'Yes, any number']]))}`,
    check: (o) => ([o.from, o.to].some((n) => !Number.isInteger(n) || n < 0 || n > 999999) ? 'Use whole numbers from 0 to 999,999' : o.from === o.to ? 'Those two numbers are the same' : ''),
    start: () => roll(),
    ends(r) { K.setRun({ phase: 'done', used: [...r.used, r.value] }); FX.play('good'); K.H.party(50); },
    next(r) {
      if (r.phase !== 'done') return;
      const { from, to } = K.opts();
      if (K.opts().once && r.used.length > Math.abs(to - from)) return K.H.toast('That was the last number in the range');
      K.H.act(() => { K.H.S.box.run = roll(r); });
    },
    rings: () => true,
    play: (r, o) => ({
      title: `${Math.min(o.from, o.to).toLocaleString('en-US')} to ${Math.max(o.from, o.to).toLocaleString('en-US')}`,
      mid: `<div class="wordbox tall"><div class="word fit" id="rolling">${r.value}</div></div><div class="lasts">${(r.phase === 'done' ? r.used.slice(0, -1) : r.used).slice(-8).reverse().map((n) => `<span>${n}</span>`).join('')}</div>`,
      ctl: K.H.btn('next', 'Pick another', { ...next, off: r.phase !== 'done' }),
    }),
    mount() { last = null; },
    draw(el, r, p) {
      if (r.phase !== 'roll' || K.calmMotion.matches) return;
      const tick = Math.floor(p * 30), out = el.querySelector('#rolling'), text = String(r.value), size = text.length;
      if (tick === last) return;
      last = tick;
      const held = Math.max(0, Math.floor((p - 0.52) / (0.42 / size)) + (p > 0.52 ? 1 : 0)), was = Number(out.dataset.held || 0); // the reels stop one by one, from the left
      FX.play(held > was ? 'tock' : 'click');
      out.dataset.held = held;
      out.innerHTML = [...text].map((c, i) => (i < held || !/\d/.test(c) ? `<i class="reel${i >= was ? ' stop' : ''}">${c}</i>` : `<i class="reel spin">${Math.floor(Math.random() * 10)}</i>`)).join('');
    },
  };

  /* ---- Groups ---- */
  const deal = () => {
    const people = K.people(), n = Math.min(K.opts().groups, people.length);
    K.H.start(Math.min(12, Math.max(2, people.length * SECS_EACH)));
    return { phase: 'deal', total: people.length, groups: B.groups(people.map((p) => p.name), n) };
  };
  T.groups = {
    name: 'Make Groups', line: 'Fair teams, fast', tone: 'bingo', people: 'Who needs a group?', go: 'Make the groups', opts: { groups: 2 }, limits: { groups: [2, 12] },
    setup: () => `${K.field('How many groups?', K.step('groups', 'Groups'), 'Sizes never differ by more than one person.')}<div class="poster-in">${ART.picture('groups')}</div>`,
    start: deal,
    ends() { K.setRun({ phase: 'done' }); FX.play('win'); K.H.party(90); },
    next(r) { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = deal(); }); },
    play(r) {
      const n = r.groups.length, teams = K.H.S.teams, named = K.H.S.mode === 'teams' && K.H.S.box.src !== 'teams' && n === teams.length; // a group is never named after one player
      const cols = n <= 4 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols), most = Math.max(...r.groups.map((g) => g.length));
      return {
        title: r.phase === 'done' ? 'Find your group' : 'Making groups',
        mid: `<div class="group-grid" style="--cols:${cols};--rows:${rows};--most:${most}">${r.groups.map((g, i) => `<section style="--c:${named ? teams[i].color : K.PALETTE[i % 6]}"><h2>${named ? esc(teams[i].name) : `Group ${i + 1}`}</h2><ul>${g.map((name, j) => `<li data-n="${j * n + i}">${esc(name)}</li>`).join('')}</ul></section>`).join('')}</div>`,
        ctl: K.H.btn('next', 'Mix them again', { ...next, off: r.phase !== 'done' }),
      };
    },
    mount() { last = 0; },
    draw(el, r, p) {
      const shown = r.phase === 'done' ? r.total : Math.floor(p * (r.total + 0.5));
      if (shown === last) return;
      if (r.phase !== 'done') FX.play('click');
      last = shown;
      const deck = el.querySelector('.group-grid').getBoundingClientRect(); // names are dealt from the middle of the table
      el.querySelectorAll('.group-grid li:not(.in)').forEach((li) => {
        if (Number(li.dataset.n) >= shown) return;
        const to = li.getBoundingClientRect();
        if (r.phase !== 'done') { li.style.setProperty('--dx', `${deck.left + deck.width / 2 - to.left - to.width / 2}px`); li.style.setProperty('--dy', `${deck.top + deck.height / 2 - to.top - to.height / 2}px`); }
        li.classList.add('in');
      });
    },
  };

  /* ---- Who Goes First: everybody draws a number, then the list keeps track of the turns ---- */
  const ROLL_MS = 90, TWICE = 350; // ms: a double press moves on one turn, not two
  const drawOrder = () => {
    const order = L.shuffle(K.people());
    K.H.start(Math.min(18, Math.max(3, order.length * 1.5)));
    return { phase: 'draw', order, n: 0 };
  };
  let rolled = {}, moved = 0;
  T.order = {
    name: 'Who Goes First', line: 'A fair order', tone: 'bingo', people: 'Who’s in?', go: 'Draw the order', opts: {},
    setup: () => `<div class="poster-in">${ART.picture('order')}<p>Everybody gets a number, from first to last. Then the list stays up and shows whose turn it is.</p><p>Good for gifts, karaoke, games or anything with turns.</p></div>`,
    start: drawOrder, keeps: (r) => r.phase === 'turns', // U never throws a finished draw away
    ends() { K.setRun({ phase: 'turns', n: 0 }); FX.play('win'); K.H.party(130); },
    next(r) { if (r.phase === 'turns' && r.n < r.order.length && performance.now() - moved > TWICE) K.H.act(() => { moved = performance.now(); K.setRun({ n: r.n + 1 }); FX.play(r.n + 1 < r.order.length ? 'flip' : 'win'); }); },
    does: { redraw(r) { if (r.phase === 'turns') K.H.act(() => { K.H.S.box.run = drawOrder(); }); } },
    rings: () => true,
    tune: (r) => (r.phase === 'draw' ? 'think' : K.xmas() ? 'sleigh' : 'lobby'),
    play(r) {
      const { cols, rows } = B.places(r.order.length), len = Math.max(...r.order.map((p) => p.name.length)), turns = r.phase === 'turns', now = turns && r.order[r.n], after = r.order[r.n + 1], redraw = K.bx('redraw', 'Draw a new order');
      const mark = (i) => (!turns ? '' : !now || i > r.n ? 'in' : i < r.n ? 'in past' : 'in now');
      return {
        title: !turns ? 'Drawing the order' : now ? (r.n ? `Turn ${r.n + 1} of ${r.order.length}` : 'The order is set') : 'Everybody had a turn',
        mid: `${turns && !now ? '' : `<div class="turn-now" style="--len:${Math.max(6, len)}"><div class="say" id="placeno">${!turns ? 'Number 1' : r.n ? `Number ${r.n + 1}, your turn` : 'Number 1 goes first'}</div><div class="word jersey" id="rolling" style="--c:${(now || r.order[0]).color}">${now ? esc(now.name) : '?'}</div></div>`}
          <ol class="places" style="--cols:${cols};--rows:${rows};--len:${Math.max(6, Math.min(14, len))}">${r.order.map((p, i) => `<li class="${mark(i)}" style="--c:${p.color}"><b>${i + 1}</b><span class="${p.name.length > 14 ? 'long' : ''}">${esc(p.name)}</span></li>`).join('')}</ol>`,
        ctl: !turns ? '' : now ? (r.n ? '' : redraw) + K.H.btn('next', after ? `Next: ${esc(after.name)}` : 'That’s everybody', next) : redraw,
      };
    },
    mount() { rolled = {}; },
    draw(el, r, p, left) {
      if (r.phase !== 'draw') return;
      const { at, shown } = B.drawn(p, r.order.length), big = el.querySelector('#rolling'), landed = shown > at, tick = landed ? 'landed' : Math.floor(left / ROLL_MS);
      if (rolled.at === at && rolled.tick === tick) return;
      if (rolled.at !== at) el.querySelector('#placeno').textContent = `Number ${at + 1}`;
      el.querySelectorAll('.places li').forEach((li, i) => li.classList.toggle('in', i < shown));
      const rest = r.order.slice(at), pool = rest.filter((q) => q.name !== big.textContent), one = landed ? rest[0] : pool[Math.floor(Math.random() * pool.length)] || rest[0];
      const secret = !landed && K.calmMotion.matches;
      big.textContent = secret ? '?' : one.name;
      big.style.setProperty('--c', one.color);
      if (landed) { FX.play('lamp'); root.MOTION.knock(big, -3); } else if (!secret) FX.play('click');
      rolled = { at, tick };
    },
  };
})(window);
