/* Chance games: dice, a coin, the cups, Higher or Lower, and Ask the Sign. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, L, FX, ART, esc } = K, T = root.BOX.TOOLS, { SUITS, CUP } = root.BOXART;
  const next = { k: 'Space', c: 'go' };
  const start = (make) => (r) => { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = make(r); }); };
  let last = null;

  /* ---- Dice ---- */
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const face = (n) => PIPS[n].map((c) => `<circle cx="${26 + ((c - 1) % 3) * 24}" cy="${26 + Math.floor((c - 1) / 3) * 24}" r="8.5"/>`).join('');
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const throwDice = () => { K.H.start(1.2); FX.play('roll'); return { phase: 'roll', n: (K.run() && K.run().n || 0) + 1, dice: Array.from({ length: K.opts().dice }, d6) }; };
  T.dice = {
    name: 'Dice', line: 'One to six', tone: 'ynm', direct: true, opts: { dice: 2 }, limits: { dice: [1, 6] },
    start: throwDice, next: start(throwDice), rings: () => true,
    ends() { K.setRun({ phase: 'done' }); FX.play('good'); },
    does: { dice(r, o, by) { const n = Math.min(6, Math.max(1, o.dice + Number(by))); K.H.act(() => { K.H.S.timer = null; K.H.S.box.opts = { ...K.H.S.box.opts, dice: { dice: n } }; K.H.S.box.run = throwDice(); }); } },
    play: (r) => ({
      mid: `<div class="dice" style="--d:${r.dice.length}">${r.dice.map((d) => `<svg viewBox="0 0 100 100" role="img" aria-label="${d}"><rect x="4" y="4" width="92" height="92" rx="20"/><g class="pips">${face(d)}</g></svg>`).join('')}</div><div class="huge big total">${r.phase === 'done' ? r.dice.reduce((a, b) => a + b, 0) : '&nbsp;'}</div>`,
      ctl: K.bx('dice:-1', 'Fewer dice', { off: r.dice.length < 2 }) + K.bx('dice:1', 'More dice', { off: r.dice.length > 5 }) + K.H.btn('next', 'Roll', { ...next, off: r.phase !== 'done' }),
    }),
    mount() { last = null; },
    draw(el, r, p) {
      if (r.phase !== 'roll') return;
      const tick = Math.floor(p * 9), still = K.calmMotion.matches;
      el.querySelectorAll('.dice svg').forEach((s, i) => {
        if (!still) s.style.transform = tumble(Math.min(1, Math.max(0, p * 1.15 - (i % 3) * 0.05)), i % 2 ? -1 : 1);
        if (tick !== last) s.querySelector('.pips').innerHTML = face(tick >= 6 ? r.dice[i] : d6());
      });
      last = tick;
    },
  };

  /* Thrown onto the table from our side: two bounces, and still. */
  function tumble(q, side) {
    const arc = (from, to, high) => (q > from && q < to ? (4 * high * (q - from) * (to - q)) / (to - from) ** 2 : 0), rest = 1 - Math.min(1, q / 0.88);
    const high = q < 0.3 ? 1 - (q / 0.3) ** 2 : arc(0.3, 0.66, 0.6) + arc(0.66, 0.88, 0.2), hit = Math.max(0, 1 - Math.abs(q - 0.3) * 16, 0.6 - Math.abs(q - 0.66) * 12, 0.25 - Math.abs(q - 0.88) * 8), near = 1 + high * 0.3; // nearer to us is bigger
    return `translate(${(side * rest * -45).toFixed(1)}%, ${(rest ** 1.4 * 95 - high * 6).toFixed(1)}%) scale(${(near * (1 + hit * 0.14)).toFixed(3)}, ${(near * (1 - hit * 0.2)).toFixed(3)}) rotate(${(side * 540 * rest ** 1.5).toFixed(1)}deg)`;
  }

  /* ---- Coin ---- */
  const flip = (r = {}) => { K.H.start(1.7); FX.play('flip'); return { phase: 'flip', n: (r.n || 0) + 1, side: Math.random() < 0.5 ? 'Heads' : 'Tails', tally: r.tally || { Heads: 0, Tails: 0 } }; };
  const coin = (side) => `<circle cx="100" cy="100" r="92" fill="var(--gold)" stroke-width="7"/><circle cx="100" cy="100" r="72" fill="none" stroke-width="4"/>${side === 'Heads' ? '<path fill="var(--paper)" stroke-width="5" d="M100 44l16 36 39 4-29 26 8 39-34-20-34 20 8-39-29-26 39-4z"/>' : '<path fill="none" stroke-width="9" d="M52 82q16-15 32 0t32 0 32 0M52 106q16-15 32 0t32 0 32 0M52 130q16-15 32 0t32 0 32 0"/>'}`;
  T.coin = {
    name: 'Flip a Coin', line: 'Heads or tails', tone: 'ynm', direct: true, opts: {}, start: () => flip(), next: start(flip), rings: () => true,
    ends(r) { K.setRun({ phase: 'done', tally: { ...r.tally, [r.side]: r.tally[r.side] + 1 } }); FX.play('good'); },
    play: (r) => ({
      title: `Heads ${r.tally.Heads}, tails ${r.tally.Tails}`,
      mid: `<div class="flip"><svg viewBox="0 0 200 200" aria-hidden="true"><g stroke="var(--ink)" stroke-linejoin="round" stroke-linecap="round" id="coin">${coin(r.side)}</g></svg></div><div class="huge big words">${r.phase === 'done' ? r.side : '&nbsp;'}</div>`,
      ctl: K.H.btn('next', 'Flip again', { ...next, off: r.phase !== 'done' }),
    }),
    mount() { last = null; },
    draw(el, r, p) {
      if (r.phase !== 'flip' || K.calmMotion.matches) return;
      const turn = Math.min(1, p / 0.86) * 10, squash = Math.cos(turn * Math.PI), up = p < 0.86 ? 4 * 46 * (p / 0.86) * (1 - p / 0.86) : 4 * 6 * ((p - 0.86) / 0.14) * (1 - (p - 0.86) / 0.14), other = Math.round(turn) % 2 === 1;
      const g = el.querySelector('#coin');
      g.parentNode.style.transform = `translateY(${-up.toFixed(1)}%) scaleY(${Math.max(0.06, Math.abs(squash)).toFixed(3)})`;
      el.querySelector('.flip').style.setProperty('--up', (up / 46).toFixed(3));
      if (other !== last) { last = other; g.innerHTML = coin(other === (r.side === 'Heads') ? 'Tails' : 'Heads'); }
    },
  };

  /* ---- Find the ball ---- */
  const LOOK_SECS = 1.8, SHOW_SECS = 1.2;
  const hide = (level) => { K.H.start(LOOK_SECS); return { phase: 'look', level, ball: Math.floor(Math.random() * 3), moves: B.cupMoves(level), pick: null }; };
  const guess = (r, spot) => { if (r.phase === 'guess') K.H.act(() => { const win = B.follow(r.ball, r.moves) === spot; K.setRun({ phase: 'lift', pick: spot, win }); K.H.start(SHOW_SECS); FX.play('show'); }); };
  T.cups = {
    name: 'Find the Ball', line: 'Watch the cup', tone: 'ynm', direct: true, opts: {},
    start: () => hide(1), rings: (r) => r.phase === 'done',
    ends(r) {
      if (r.phase === 'look') { K.setRun({ phase: 'mix' }); K.H.start(r.moves.length * Math.max(0.24, 0.72 - r.level * 0.07)); } else if (r.phase === 'mix') K.setRun({ phase: 'guess' });
      else { K.setRun({ phase: 'done' }); FX.play(r.win ? 'good' : 'bad'); if (r.win) K.H.party(80); }
    },
    next(r) { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = hide(r.win ? r.level + 1 : 1); }); },
    key(k, r) { if (r.phase === 'guess' && ['1', '2', '3'].includes(k)) { guess(r, k - 1); return true; } return false; },
    does: { cup: (r, o, spot) => guess(r, Number(spot)) },
    play: (r) => ({
      title: `Level ${r.level}`,
      mid: `<div class="say">${{ look: 'Watch the ball', mix: 'Keep watching', guess: 'Where is it? Shout a number', lift: '…', done: r.win ? 'Found it!' : 'Not there!' }[r.phase]}</div><div class="cups"><div class="ball-dot"></div>${[0, 1, 2].map((i) => `<div class="cup"><svg viewBox="-3 0 126 140" aria-hidden="true"><g stroke="var(--ink)" stroke-width="6" stroke-linejoin="round">${CUP}</g></svg></div>`).join('')}</div>
        <div class="spots">${[0, 1, 2].map((i) => K.bx(`cup:${i}`, String(i + 1), { off: r.phase !== 'guess', c: r.pick === i ? 'go' : '' })).join('')}</div>`,
      ctl: r.phase === 'done' ? K.H.btn('next', r.win ? 'Next level' : 'Start over', next) : '',
    }),
    draw(el, r, p) {
      const cups = el.querySelectorAll('.cup'), dot = el.querySelector('.ball-dot'), f = r.phase === 'mix' ? p * r.moves.length : r.phase === 'look' ? 0 : r.moves.length;
      const k = Math.min(r.moves.length, Math.floor(f)), part = f - k, ease = part * part * (3 - 2 * part), done = r.moves.slice(0, k), now = r.moves[k];
      const lift = r.phase === 'look' ? Math.sin(Math.min(1, p * 1.15) * Math.PI) : r.phase === 'lift' ? Math.min(1, p * 1.6) : r.phase === 'done' ? 1 : 0;
      let ballAt = 0;
      cups.forEach((c, id) => {
        const spot = B.follow(id, done), to = now && part ? B.follow(spot, [now]) : spot, x = spot + (to - spot) * ease, moving = to !== spot;
        const hasBall = id === r.ball, up = hasBall || (r.pick !== null && spot === r.pick && r.phase !== 'look') ? lift : 0, arc = moving ? Math.sin(part * Math.PI) * (to > spot ? 17 : -15) : 0, near = 1 + arc / 130;
        c.style.transform = `translate(${(x * 100).toFixed(2)}%, ${(arc - up * 52).toFixed(1)}%) scale(${near.toFixed(3)})`;
        c.style.zIndex = moving && to > spot ? 3 : 2;
        if (hasBall) ballAt = x;
      });
      dot.style.left = `${((ballAt + 0.5) / 3) * 100}%`;
      dot.style.visibility = lift ? 'visible' : 'hidden';
    },
  };

  /* ---- Higher or lower ---- */
  const NAMES = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }, LONG = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' };
  const card = (c, cls = '') => `<div class="pcard ${cls} ${c && ['heart', 'diamond'].includes(c.suit) ? 'red' : ''}">${c ? `<b>${NAMES[c.rank] || c.rank}</b><svg viewBox="0 0 100 100" role="img" aria-label="${LONG[c.rank] || c.rank} of ${c.suit}s">${SUITS[c.suit]}</svg>` : '<svg class="back" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="14"/></svg>'}</div>`;
  const newDeck = (best = 0) => ({ phase: 'ask', deck: B.deck(), n: 0, streak: 0, best });
  const call = (r, up) => {
    if (r.phase !== 'ask') return;
    const now = r.deck[r.n].rank, then = r.deck[r.n + 1].rank, right = now === then || (then > now) === up;
    K.H.act(() => {
      const streak = right ? r.streak + 1 : 0, out = r.n + 2 >= r.deck.length;
      K.setRun({ phase: right && !out ? 'ask' : 'done', n: r.n + 1, streak, best: Math.max(r.best, streak), said: now === then ? 'Same card! That counts.' : right ? 'Right!' : 'Wrong!', right, over: r.streak });
      FX.play('card'); setTimeout(() => FX.play(right ? 'good' : 'bad'), 200);
      if (streak && streak % 5 === 0) K.H.party(90);
    });
  };
  T.cards = {
    name: 'Higher or Lower', line: 'Guess the next card', tone: 'ynm', direct: true, opts: {}, start: () => newDeck(), rings: () => true,
    next(r) { if (r.phase === 'done') K.H.act(() => { K.H.S.box.run = newDeck(r.best); FX.play('show'); }); },
    key(k, r) { if (k !== 'arrowup' && k !== 'arrowdown' && k !== 'arrowleft' && k !== 'arrowright') return false; call(r, k === 'arrowup' || k === 'arrowright'); return true; },
    does: { up: (r) => call(r, true), down: (r) => call(r, false) },
    play: (r) => ({
      title: `Best run: ${r.best}`,
      mid: `<div class="table">${r.n ? card(r.deck[r.n - 1], 'old') : '<div></div>'}${card(r.deck[r.n], 'now')}${card(null, 'old')}</div><div class="say">${r.phase === 'done' ? (r.right ? 'You beat the whole deck!' : `${r.said}${r.over ? ` You got ${r.over} in a row.` : ''}`) : r.said ? `${r.said} ${r.streak} in a row.` : 'Will the next card be higher or lower? Aces are low.'}</div>`,
      ctl: r.phase === 'done' ? K.H.btn('next', 'New deck', next) : K.bx('down', 'Lower', { k: '↓', c: 'no' }) + K.bx('up', 'Higher', { k: '↑', c: 'yes' }),
    }),
  };

  /* ---- Ask the sign ---- */
  const answer = (r = {}) => {
    const all = root.ANSWERS, i = Math.floor(Math.random() * all.length);
    K.H.start(1.6); FX.play('roll');
    return { phase: 'think', n: (r.n || 0) + 1, i: i === r.i ? (i + 1) % all.length : i };
  };
  T.ask = {
    name: 'Ask the Sign', line: 'It’s never wrong', tone: 'ynm', direct: true, opts: {},
    start: () => ({ phase: 'ready', n: 0 }), rings: () => true,
    next(r) { if (r.phase !== 'think') K.H.act(() => { K.H.S.box.run = answer(r); }); },
    ends(r) { K.setRun({ phase: 'done' }); FX.play({ yes: 'good', no: 'bad', maybe: 'show' }[root.ANSWERS[r.i][1]]); },
    play: (r) => ({
      mid: r.phase === 'ready' ? `<div class="lead solo">${ART.picture('ask')}</div><div class="wordbox"><div class="word fit">Ask it out loud</div></div><div class="say">Everyone has to hear the question.</div>`
        : `<div class="wordbox tall"><div class="word fit">${r.phase === 'think' ? 'Hmm<i class="dots"><i>.</i><i>.</i><i>.</i></i>' : esc(root.ANSWERS[r.i][0])}</div></div>`,
      ctl: K.H.btn('next', r.phase === 'ready' ? 'Get the answer' : 'Ask another', { ...next, off: r.phase === 'think' }),
    }),
  };
})(window);
