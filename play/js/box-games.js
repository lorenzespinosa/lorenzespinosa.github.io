/* Party games without points: Color Game, Red Light Green Light, Rock Paper Scissors, Memory Match, Don't Pop It and Stop at Ten. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, FX, ART } = K, T = root.BOX.TOOLS;
  const next = { k: 'Space', c: 'go' }, TWICE = 500; // a second press this soon is a slip
  const ran = () => { const t = K.H.S.timer; return t && t.end ? t.dur - Math.max(0, t.end - Date.now()) : 0; };
  const fresh = (make) => K.H.act(() => { K.H.S.timer = null; K.H.S.box.run = make(K.run() || {}); });
  const intro = (id, big, small) => `<div class="lead solo">${ART.picture(id)}</div><div class="wordbox"><div class="word fit">${big}</div></div><div class="say">${small}</div>`;
  const svg = (art, box = '0 0 300 300') => `<svg viewBox="${box}" aria-hidden="true"><g stroke="var(--ink)" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;

  /* ---- Color Game: three color dice slide off a shelf ---- */
  const COLORS = [['Green', '#35c768'], ['Purple', '#a35cf0'], ['Yellow', '#ffd84a'], ['Red', '#ee2f3c'], ['Blue', '#3a7bff'], ['Orange', '#ff8a1f']];
  const DROP_SECS = 3.4, STOPS = [0.66, 0.82, 1], HITS = [0.3, 0.6, 0.82], TIMES = ['', '', 'Two', 'Three'];
  const drop = (r) => { K.H.start(DROP_SECS); FX.play('roll'); return { phase: 'roll', n: (r.n || 0) + 1, dice: [0, 1, 2].map(() => Math.floor(Math.random() * 6)) }; };
  const said = (dice) => { const [[c, many], ...rest] = B.tally(dice), name = (x) => COLORS[x][0].toLowerCase(); return many === 3 ? `Three ${name(c)}!` : many === 2 ? `Two ${name(c)} and ${name(rest[0][0])}` : dice.map((x, i) => (i ? name(x) : COLORS[x][0])).join(', ').replace(/, (\w+)$/, ' and $1'); };
  /* Where a die is at moment q of its own fall, 0 to 1: off the shelf, three bounces, and still. */
  function fall(q, side) {
    const arc = (a, b, high) => (q > a && q < b ? (4 * high * (q - a) * (b - q)) / (b - a) ** 2 : 0), rest = 1 - Math.min(1, q);
    const down = q < HITS[0] ? (q / HITS[0]) ** 2 : 1, up = arc(HITS[0], HITS[1], 0.3) + arc(HITS[1], HITS[2], 0.13) + arc(HITS[2], 1, 0.04);
    return { x: side * rest ** 2 * -0.25, y: down - up, size: 0.57 + 0.43 * down, turn: rest ** 1.7 };
  }
  const SHELF = 0.96, FLOOR = 0.09; // from the top and from the bottom, in dice
  let heard = [0, 0, 0, 0]; // landings per die, and dice lying still
  T.color = {
    name: 'Color Game', line: 'Three color dice', tone: 'ynm', direct: true, opts: {}, rings: () => true,
    start: () => ({ phase: 'ready', n: 0, dice: [2, 3, 4] }),
    next(r) { if (r.phase !== 'roll') fresh(drop); },
    ends(r) { const three = B.tally(r.dice)[0][1] === 3; K.setRun({ phase: 'done' }); FX.play(three ? 'win' : 'good'); if (three) K.H.party(200); },
    play: (r) => ({
      mid: `<div class="drop"><div class="shelf"></div>${r.dice.map(() => `<div class="die">${COLORS.map(([, c]) => `<i style="--c:${c}"></i>`).join('')}</div>`).join('')}</div>
        <div class="colors">${COLORS.map(([name, c]) => `<div style="--c:${c}"><b></b><span>${name}</span></div>`).join('')}</div>
        <div class="say called" role="status">${{ ready: 'Everybody, pick a color!', roll: '&nbsp;', done: said(r.dice) }[r.phase]}</div>`,
      ctl: K.H.btn('next', r.phase === 'ready' ? 'Drop the dice' : 'Drop them again', { ...next, off: r.phase === 'roll' }),
    }),
    draw(el, r, p) {
      const still = K.calmMotion.matches, rolling = r.phase === 'roll', box = el.querySelector('.drop'), high = box.clientHeight, size = box.querySelector('.die').offsetWidth;
      const qs = STOPS.map((end, i) => (r.phase === 'ready' || (rolling && still) ? 0 : rolling ? Math.min(1, Math.max(0, (p - 0.05 - i * 0.025) / (end - 0.05 - i * 0.025))) : 1));
      if (p < 0.04) heard = [0, 0, 0, 0];
      box.querySelector('.shelf').style.transform = `scaleY(${r.phase === 'done' ? 0 : rolling && !still ? 1 - Math.min(1, p / 0.08) : 1})`; // it tips away under them
      box.querySelectorAll('.die').forEach((d, i) => {
        const at = fall(qs[i], i - 1), way = i % 2 ? -1 : 1, { sides, half } = B.cube(r.dice[i], at.turn * 886, way * at.turn * 364, way * at.turn * 390);
        const low = SHELF + at.y * (high / size - FLOOR - SHELF); // where its lowest corner touches
        d.style.transform = `translate(${(at.x * size).toFixed(1)}px,${((low - half * at.size - 0.5) * size).toFixed(1)}px) scale(${at.size.toFixed(3)})`;
        sides.forEach(({ front, m }, k) => { const st = d.children[k].style; st.visibility = front ? '' : 'hidden'; if (front) st.transform = `matrix(${m.slice(0, 4).map((v) => v.toFixed(4))},${(m[4] * size).toFixed(1)},${(m[5] * size).toFixed(1)})`; });
        if (!rolling || still) return;
        const hits = HITS.filter((h) => qs[i] >= h).length;
        if (hits > heard[i]) FX.play('clack', { rate: 0.6 + i * 0.08, level: 1 / hits });
        heard[i] = hits;
      });
      /* The board lights up as each die comes to rest. */
      el.querySelectorAll('.colors div').forEach((c, id) => {
        const many = r.dice.filter((x, i) => x === id && qs[i] === 1).length, text = many ? `×${many}` : '';
        if (c.dataset.n === String(many)) return;
        c.dataset.n = many;
        c.firstElementChild.textContent = text;
      });
      const lying = rolling ? qs.filter((q) => q === 1).length : 0;
      if (lying > heard[3]) FX.play('lamp');
      heard[3] = lying;
      el.querySelector('.colors').classList.toggle('over', r.phase === 'done');
    },
  };

  /* ---- Red Light, Green Light. The clock is a secret: the bulbs stay lit. ---- */
  const light = (on) => (r) => { K.H.start(on === 'green' ? B.wait(1.4, 5.5) : B.wait(2, 4.5)); FX.play(on === 'green' ? 'go' : 'buzz'); return { phase: on, n: (r.n || 0) + 1 }; };
  T.redlight = {
    name: 'Red Light, Green Light', line: 'Move, then freeze', tone: 'bring', direct: true, opts: {},
    start: () => ({ phase: 'ready', n: 0 }), rings: () => true, bulbs: () => 1, tune: (r) => (r.phase === 'green' ? 'chase' : null),
    next(r) { if (r.phase === 'ready') fresh(light('green')); else if (r.phase === 'done') fresh(() => ({ phase: 'ready', n: 0 })); else if (r.n > 1 || ran() > TWICE) { fresh(() => ({ phase: 'done', n: r.n })); FX.play('win'); K.H.party(160); } },
    ends(r) { K.setRun(light(r.phase === 'green' ? 'red' : 'green')(r)); },
    play: (r) => ({
      title: 'Red Light, Green Light',
      mid: r.phase === 'ready' ? intro('redlight', 'Line up!', 'Start at the back. First one to the screen wins.')
        : `<div class="wordbox tall"><div class="word fit">${{ green: 'Go!', red: 'Freeze!', done: 'We have a winner!' }[r.phase]}</div></div><div class="say">${{ green: 'Move while it’s green.', red: 'Moved? Back to the start.', done: 'Everybody else, have another go.' }[r.phase]}</div>`,
      ctl: K.H.btn('next', { ready: 'Start', done: 'Play again' }[r.phase] || 'Somebody made it', next),
    }),
    draw(el, r) { if (r.phase === 'green' || r.phase === 'red') document.body.dataset.light = r.phase; },
  };

  /* ---- Rock Paper Scissors: everybody against the sign ---- */
  const SIGNS = [
    ['Rock', '<path fill="#b9a7b4" d="M62 214 34 150l34-78 78-34 84 26 38 74-22 84-66 34H98z"/><path fill="none" d="M68 72l48 40 30-74M116 112l74 14 40-62M190 126l56 96M190 126l-46 60-82 28M116 112l28 74"/>'],
    ['Paper', '<path fill="var(--paper)" d="M66 30h118l54 54v186H66z"/><path fill="#62b6ff" d="M184 30v54h54z"/><path fill="none" d="M98 120h108M98 158h108M98 196h72"/>'],
    ['Scissors', '<path fill="var(--paper)" d="M84 22q-22 22-6 52l94 122 26-20zM216 22q22 22 6 52l-94 122-26-20z"/><path fill="none" stroke="var(--ink)" stroke-width="44" d="M92 194a30 30 0 1 0 .1 0zM208 194a30 30 0 1 0 .1 0z"/><path fill="none" stroke="#ff7267" stroke-width="26" d="M92 194a30 30 0 1 0 .1 0zM208 194a30 30 0 1 0 .1 0z"/><circle cx="150" cy="136" r="9" fill="var(--gold)"/>'],
  ];
  const BEATS = 4, shoot = (r) => { K.H.start(BEATS * 0.6); return { phase: 'count', n: (r.n || 0) + 1, sign: Math.floor(Math.random() * 3) }; };
  const word = (i) => SIGNS[(i + 3) % 3][0];
  let beat = -1;
  T.rps = {
    name: 'Rock Paper Scissors', line: 'All against the sign', tone: 'bingo', direct: true, opts: {},
    start: () => ({ phase: 'ready', n: 0 }), rings: () => true,
    next(r) { if (r.phase !== 'count') fresh(shoot); },
    ends() { K.setRun({ phase: 'done' }); FX.play('good'); },
    play: (r) => ({
      title: r.n ? `Round ${r.n}` : 'Rock Paper Scissors',
      mid: r.phase === 'ready' ? intro('rps', 'Everybody, stand up', 'Show your hand on “Shoot!” Beat the sign or sit down. Last one standing wins.')
        : r.phase === 'count' ? '<div class="sign3" id="beat"></div>'
          : `<div class="sign3 shot">${svg(SIGNS[r.sign][1])}<b>${word(r.sign)}!</b></div><div class="fates"><span class="win">${word(r.sign + 1)} wins</span><span>${word(r.sign)} stays in</span><span class="lose">${word(r.sign - 1)} sits down</span></div>`,
      ctl: r.phase === 'count' ? '' : K.H.btn('next', r.phase === 'ready' ? 'Start' : 'Next round', next),
    }),
    draw(el, r, p) {
      if (r.phase !== 'count') return;
      const now = Math.min(BEATS - 1, Math.floor(p * BEATS));
      const sign = el.querySelector('#beat');
      if (now !== beat) FX.play(now === 3 ? 'go' : 'tock');
      if (now === beat && sign.firstChild) return;
      beat = now;
      sign.innerHTML = now === 3 ? '<b>Shoot!</b>' : `${svg(SIGNS[now][1])}<b>${word(now)}…</b>`;
    },
  };

  /* ---- Memory Match ---- */
  const PAIRS = 9, PEEK_SECS = 2, TYPING_MS = 700, SHOWN = ['race', 'color', 'balloon', 'dice', 'coin', 'cups', 'ask', 'speech', 'days', 'countdown', 'song', 'bingo', 'home', 'christmas', 'everyday', 'work', 'trophy'];
  const lay = () => ({ phase: 'pick', n: 0, cards: B.deal(SHOWN, PAIRS), open: [], found: [], turns: 0, last: null });
  const close = () => { K.H.S.timer = null; K.setRun({ phase: 'pick', open: [], last: null }); };
  function turnOver(r, i) {
    if (r.phase === 'peek') return K.H.act(close);
    if (r.phase !== 'pick' || !(i in r.cards) || r.open.includes(i) || r.found.includes(i)) return;
    K.H.act(() => {
      const open = [...r.open, i], pair = open.length === 2, match = pair && r.cards[open[0]] === r.cards[i], found = match ? [...r.found, ...open] : r.found, all = found.length === r.cards.length;
      K.setRun({ phase: all ? 'done' : pair && !match ? 'peek' : 'pick', open: match ? [] : open, found, turns: r.turns + (pair ? 1 : 0), last: i, said: match ? 'A pair! Go again.' : '' });
      FX.play(all ? 'win' : match ? 'good' : 'card');
      if (all) K.H.party(200); else if (pair && !match) K.H.start(PEEK_SECS);
    });
  }
  let typed = 0;
  T.pairs = {
    name: 'Memory Match', line: 'Find the pairs', tone: 'bingo', direct: true, opts: {},
    start: lay, mount() { clearTimeout(typed); typed = 0; }, does: { turn: (r, o, i) => turnOver(r, Number(i)) },
    next(r) { if (r.phase === 'done') fresh(lay); else if (r.phase === 'peek') K.H.act(close); },
    ends() { close(); FX.play('card'); },
    key(k, r) { // 2 to 9 turn at once, a 1 waits a moment for its second digit
      if (!/^\d$/.test(k)) return false;
      const ten = typed;
      clearTimeout(typed);
      typed = 0;
      if (ten) { turnOver(r, 9 + Number(k)); return true; }
      if (k === '1') typed = setTimeout(() => { typed = 0; if (K.H.S.view === 'tool' && K.H.S.box.tool === 'pairs' && document.querySelector('#modal').hidden) turnOver(K.run(), 0); }, TYPING_MS);
      else if (k !== '0') turnOver(r, Number(k) - 1);
      return true;
    },
    play: (r) => ({
      title: r.phase === 'done' ? 'Every pair found' : `${r.found.length / 2} of ${PAIRS} pairs`,
      mid: r.phase === 'done' ? `<div class="huge big">${r.turns}</div><div class="say called">turns to find them all. Can you do it in fewer?</div>`
        : `<div class="pairs">${r.cards.map((c, i) => { const up = r.open.includes(i) || r.found.includes(i); return `<button data-a="bx" data-v="turn:${i}" class="${r.found.includes(i) ? 'got' : up ? 'up' : ''} ${r.last === i ? 'new' : ''}" aria-label="${i + 1}${up ? `, ${c}` : ''}">${up ? ART.picture(c) : i + 1}</button>`; }).join('')}</div><div class="say" role="status">${r.phase === 'peek' ? 'No pair. Remember them!' : r.said || 'Call out two numbers.'}</div>`,
      ctl: r.phase === 'done' ? K.H.btn('next', 'New cards', next) : '',
    }),
  };

  /* ---- Don't Pop It ---- */
  const SKINS = ['#ff7267', '#62b6ff', '#ffd84a', '#5fe08c', '#c09bff'], wide = (n) => (0.46 + 0.54 * Math.min(1, n / B.MOST) ** 0.75).toFixed(3);
  const blow = (r) => ({ phase: 'pump', n: 0, bursts: B.burstsAt(), skin: ((r.skin === undefined ? -1 : r.skin) + 1) % SKINS.length });
  let popped = 0; // after an undo the same balloon must not burst on the pump everybody just saw
  T.balloon = {
    name: 'Don’t Pop It', line: 'One pump each', tone: 'ynm', direct: true, opts: {}, start: () => blow({}), rings: () => true,
    next(r) {
      if (r.phase === 'pop') { popped = 0; return fresh(blow); }
      const n = r.n + 1, bursts = popped && popped === r.bursts ? n + Math.floor(Math.random() * 5) : r.bursts, pop = n >= bursts;
      popped = pop ? bursts : 0;
      K.H.act(() => { K.setRun({ n, bursts, phase: pop ? 'pop' : 'pump' }); });
      FX.play(pop ? 'popout' : 'whoosh', pop ? { rate: 0.7 } : { rate: 0.8 + n * 0.04 });
      if (pop) FX.play('oh');
    },
    play: (r) => ({
      title: `${r.n} ${r.n === 1 ? 'pump' : 'pumps'}`,
      mid: r.phase === 'pop' ? `<div class="burst" style="--c:${SKINS[r.skin]}">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg;--x:${(Math.cos(i * Math.PI / 6) * 46).toFixed(1)}vh;--y:${(Math.sin(i * Math.PI / 6) * 23).toFixed(1)}vh"></i>`).join('')}<div class="huge big words">Pop!</div></div><div class="say called">Whoever pumped last is out.</div>`
        : `<div class="balloon" style="--from:${wide(Math.max(0, r.n - 1))};--to:${wide(r.n)}">${svg(`<path fill="none" d="M150 268q-16 26 0 48t0 46"/><path fill="${SKINS[r.skin]}" d="M150 14c66 0 104 48 104 108 0 66-58 116-104 134C104 238 46 188 46 122 46 62 84 14 150 14z"/><path fill="${SKINS[r.skin]}" d="M150 250l22 26h-44z"/><path fill="none" stroke="#fff8f1" stroke-width="15" d="M86 104q6-34 36-48"/>`, '30 0 240 370')}</div><div class="say called">${r.n ? 'Pass it on. Who’s next?' : 'One pump each, then pass it on.'}</div>`,
      ctl: K.H.btn('next', r.phase === 'pop' ? 'New balloon' : 'Pump', next),
    }),
  };

  /* ---- Stop at Ten: the clock hides after three seconds ---- */
  const GOAL = 10000, SEEN = 3000, LONGEST = 20, CLOSE = 100;
  const secs = (ms) => (ms / 1000).toFixed(2), off = (ms) => Math.abs(ms - GOAL);
  const stopAt = (r, ms) => ({ phase: 'done', n: r.n, ms, best: r.best === undefined || off(ms) < off(r.best) ? ms : r.best });
  T.ten = {
    name: 'Stop at Ten', line: 'Feel ten seconds', tone: 'ynm', direct: true, opts: {}, bulbs: () => 1, tune: () => null,
    start: () => ({ phase: 'ready', n: 0 }), rings: (r) => r.phase !== 'run',
    next(r) {
      if (r.phase !== 'run') { fresh((x) => { K.H.start(LONGEST); FX.play('on'); return { ...x, phase: 'run', n: (x.n || 0) + 1 }; }); return; }
      const ms = Math.round(ran()), good = off(ms) < CLOSE;
      if (ms < TWICE) return;
      fresh((x) => stopAt(x, ms));
      FX.play(good ? 'win' : off(ms) < GOAL / 10 ? 'good' : 'bad');
      if (good) K.H.party(160);
    },
    ends(r) { K.setRun({ ...stopAt(r, LONGEST * 1000), best: r.best }); FX.play('bad'); },
    play: (r) => ({
      title: r.best === undefined ? 'Stop at Ten' : `Closest so far: ${secs(r.best)}`,
      mid: r.phase === 'ready' ? intro('ten', 'Count to ten', 'The clock hides after three seconds. Stop it at ten.')
        : `<div class="digits ten" id="ten">${r.phase === 'done' ? K.digits(secs(r.ms)) : ''}</div><div class="say called">${r.phase === 'run' ? 'Stop it at ten!' : off(r.ms) < 5 ? 'Exactly ten!' : `${secs(off(r.ms))} seconds too ${r.ms < GOAL ? 'early' : 'late'}`}</div>`,
      ctl: K.H.btn('next', { ready: 'Start the clock', run: 'Stop!', done: 'Next player' }[r.phase], next),
    }),
    draw(el, r, p, left) {
      if (r.phase !== 'run') return;
      const ms = LONGEST * 1000 - left;
      K.show(el.querySelector('#ten'), ms < SEEN ? K.digits(secs(ms).slice(0, -1)) : '<i>?</i>');
    },
  };
})(window);
