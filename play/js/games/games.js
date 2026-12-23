/* The newer games. Each one lives in its own file and registers here; app.js asks the registry what a host move means.
   A game gives: info, opts, words, setup, fresh, next, yes, no, pick, timeUp, play, and optionally active, picking, out, marked, tick, tune, noBar, results. */
(function (root) {
  'use strict';
  const all = {};
  let H = null; // what app.js lends us: the state, undo, the clock, points and the button helpers
  const connect = (host) => { H = host; };
  const add = (id, def) => { all[id] = def; };
  const COUNT = 3; // seconds of 3, 2, 1

  /* 3, 2, 1, and then everybody answers at the same time. */
  const countdown = () => { H.S.g.phase = 'count'; H.start(COUNT); root.FX.play('tock'); };
  const counting = () => `<div class="three" id="secs">${Math.ceil(H.S.timer ? H.S.timer.left / 1000 : COUNT)}</div>`;
  /* The next round starts right away, unless that was the last one. */
  const again = (reset, begin) => { H.nextTurn(reset); if (H.S.view === 'game') begin(); };
  const last = (g) => g.turn + 1 >= g.total;
  /* Points for more than one: every tap gives them, a second tap takes them back. */
  function toggle(i, pts) {
    const g = H.S.g, had = g.had.includes(i);
    H.act(() => {
      H.award(i, had ? -pts : pts);
      g.had = had ? g.had.filter((x) => x !== i) : [...g.had, i];
      if (!had) root.FX.play('good');
    });
  }
  const tapThem = (what) => `<span class="say">${what} Tap their score${H.S.teams.length > root.BOARD.KEYED ? '' : ' or press their number'}.</span>`;

  root.GAMES = { all, add, connect, countdown, counting, again, last, toggle, tapThem, of: (id) => all[id], get H() { return H; } };
})(window);
