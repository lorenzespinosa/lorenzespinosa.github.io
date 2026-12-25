/* Gift Exchange: everybody opens one gift or takes somebody else's. The rules are in box-logic.js; this file shows them. */
(function (root) {
  'use strict';
  const K = root.BOX.kit, { B, L, FX, ART, esc } = K, G = B.gifts, T = root.BOX.TOOLS;
  const MOST = 40, SLIP = 350; // people, and ms: a double press counts once
  const next = { k: 'Space', c: 'go' };
  let moved = 0;

  /* Every step is also kept in box.exchange until everybody has a gift: a long exchange must survive Back, Space or a look at another tool. */
  const keep = (r) => { K.H.S.box.exchange = r.phase === 'done' ? null : r; return r; };
  const start = () => { const people = K.people(); return keep({ ...G.fresh(people.length), who: K.opts().draw ? L.shuffle(people) : people }); };
  function move(make, sound) {
    if (performance.now() - moved < SLIP) return;
    const after = make(K.run());
    if (after === K.run()) return;
    moved = performance.now();
    K.H.act(() => { K.H.S.box.run = keep(after); FX.play(after.phase === 'done' ? 'win' : sound); if (after.phase === 'done') K.H.party(200); });
  }
  const taken = (g, limit) => (!g.steals ? '' : limit ? `${g.steals}/${limit} steals` : g.steals === 1 ? '1 steal' : `${g.steals} steals`);

  function card(r, i, limit) {
    const p = r.who[i], k = G.giftOf(r, i), g = r.gifts[k], safe = g && G.isSafe(g, limit), free = G.canSteal(r, i, limit), now = r.phase !== 'done' && r.up === i;
    const under = g ? `<small ${r.phase === 'opened' && now ? 'id="giftname"' : ''}>${esc(g.name || `Gift ${k + 1}`)}</small>` : '';
    const state = !g || r.phase === 'done' ? '' : safe ? '<em>Safe</em>' : `<em>${taken(g, limit)}</em>`;
    const inside = `<b>${i + 1}</b><span class="${p.name.length > 14 ? 'long' : ''}">${esc(p.name)}${under}</span>${state}`;
    return `<li class="${[g || now ? 'in' : '', now ? 'now' : '', free ? 'free' : ''].join(' ')}" style="--c:${p.color}">${free ? `<button data-a="bx" data-v="steal:${i}" aria-label="Take it from number ${i + 1}, ${esc(p.name)}">${inside}</button>` : `<div>${inside}</div>`}</li>`;
  }

  T.gifts = {
    name: 'Gift Exchange', line: 'Open or steal', tone: 'bingo', people: 'Who brought a gift?', go: 'Start the exchange', opts: { limit: 3, last: true, draw: true },
    setup: () => `<div class="brief">${ART.picture('gifts')}<p>One gift each. Open a new one, or take somebody’s. Whoever loses a gift goes next.</p></div>
      ${K.field('When is a gift safe?', K.chips('limit', [[2, 'After 2 steals'], [3, 'After 3'], [0, 'Never']]), 'After that nobody can take it.')}
      ${K.field('Last swap for number 1?', K.chips('last', [[true, 'Yes'], [false, 'No']]))}
      ${K.field('Who goes first?', K.chips('draw', [[true, 'Draw the order'], [false, 'As on the list']]))}`,
    check: () => (K.people().length > MOST ? `Up to ${MOST} people can play` : ''),
    start, keeps: () => true, // U never throws the exchange away
    held: () => { const r = K.H.S.box.exchange; return r ? `Carry on: turn ${r.turn + 1} of ${r.n}` : ''; },
    carryOn: () => K.H.act(() => { K.H.S.view = 'tool'; K.H.S.box.run = K.H.S.box.exchange; }),
    rings: () => true, tune: () => (K.xmas() ? 'sleigh' : 'lobby'),
    next(r, o) {
      if (r.phase === 'turn') move(G.open, 'good');
      else if (r.phase !== 'done') move((s) => G.next(s, o.last), 'flip');
    },
    does: {
      steal: (r, o, i) => move((s) => G.steal(s, Number(i), o.limit), 'whoosh'),
      anew: () => K.H.act(() => { K.H.S.box.run = start(); }),
    },
    /* Naming a gift is optional, and shows on the board while the host types. */
    typed(r, el) {
      const name = el.value.trim().slice(0, 24), k = r.gifts.length - 1;
      K.setRun({ gifts: r.gifts.map((g, i) => (i === k ? { ...g, name } : g)) });
      keep(K.run());
      document.querySelector('#giftname').textContent = name || `Gift ${k + 1}`;
    },
    play(r, o) {
      const { cols, rows } = B.places(r.n), len = Math.max(...r.who.map((p) => p.name.length)), me = r.who[r.up], after = r.who[r.turn + 1], done = r.phase === 'done';
      const some = r.who.some((_, i) => G.canSteal(r, i, o.limit));
      const say = { turn: r.robbed ? `Number ${r.up + 1}, your gift is gone! Go again` : `Number ${r.up + 1}, your turn`, opened: `Number ${r.up + 1} opened a gift`, last: 'Number 1, one last swap?', done: '' }[r.phase];
      const hint = { turn: some ? 'Open a new gift, or tap a name to steal' : 'Open a new gift', opened: '', last: some ? 'Tap a name to swap, or keep yours' : 'Every other gift is safe', done: '' }[r.phase];
      const big = `<div class="word jersey" style="--c:${me.color}">${esc(me.name)}</div>`, line = `<div class="say">${say}</div>`;
      return {
        title: done ? 'Everybody has a gift' : r.phase === 'last' ? 'The last swap' : `Turn ${r.turn + 1} of ${r.n}`,
        mid: `${done ? '' : `<div class="turn-now" role="status" style="--len:${Math.max(6, me.name.length)}">${r.phase === 'opened' ? big + line : line + big}</div>`}
          <ol class="places swap" style="--cols:${cols};--rows:${rows};--len:${Math.max(8, Math.min(14, len))}">${r.who.map((_, i) => card(r, i, o.limit)).join('')}</ol>`,
        ctl: done ? K.bx('anew', 'Start a new exchange')
          : r.phase === 'opened' ? `<input class="giftname" id="giftin" data-box="gift" maxlength="24" autocomplete="off" aria-label="What is it?" placeholder="What is it? (optional)" value="${esc(r.gifts[r.gifts.length - 1].name)}">${K.H.btn('next', after ? `Next: ${esc(after.name)}` : 'That’s everybody', next)}`
            : `<span class="say hint-line">${hint}</span>${K.H.btn('next', r.phase === 'last' ? 'Keep it' : 'Open a gift', next)}`,
      };
    },
  };
})(window);
