/* Hot Potato: say one, pass it on. The lights go out at a moment nobody can know, so nothing here may give it away. */
(function (root) {
  'use strict';
  const { GAMES, GAMELOGIC: G, CONTENT_MORE } = root, { esc } = root.LOGIC;
  const POINTS = 10, WILDEST = 60; // seconds until the lights and the music are as wild as they get
  const LENGTHS = { short: 'Short', normal: 'Normal', long: 'Long' };
  const left = (g) => G.stillIn(g.hits, g.lives);

  function topic(g, o) {
    g.word = GAMES.H.draw('hot');
    g.phase = 'play';
    g.caught = null;
    GAMES.H.start(G.fuse(o.len));
    root.FX.play('show');
  }
  GAMES.add('hot', {
    info: {
      name: 'Hot Potato', line: 'Say one, pass it on, don’t get caught.',
      rules: ['Hold something soft: a sock, a pillow, a real potato.', 'A topic comes up. Say one thing that fits, then pass it on. No repeats!', 'The lights die without warning. Whoever holds it is caught. Last one in wins 10 points.'],
      solo: {},
    },
    words: CONTENT_MORE.HOT, own: { hint: 'topics with plenty of answers', example: 'things in Lola’s kitchen\npeople in our street' },
    setup: {
      extra: (o, { chip }) => `<div class="pair"><div class="field"><b>Out after</b><div class="chips">${[1, 2, 3].map((n) => chip('opt', `lives:${n}`, `${n} ${n === 1 ? 'time' : 'times'}`, o.lives === n)).join('')}</div></div>
        <div class="field"><b>Lights stay on</b><div class="chips">${Object.entries(LENGTHS).map(([k, v]) => chip('opt', `len:${k}`, v, o.len === k)).join('')}</div></div></div>`,
    },
    opts: ({ place }) => ({ lives: 2, len: 'normal', packs: place === 'work' ? ['work'] : ['home'] }),
    describe: (o) => `Out after ${o.lives}`,
    fresh: (o) => ({ turn: 0, phase: 'ready', lives: o.lives, hits: GAMES.H.S.teams.map(() => 0), caught: null, champ: null }),
    picking: (g) => (g.phase === 'judge' ? left(g) : null),
    out: (g) => g.hits.map((_, i) => i).filter((i) => !left(g).includes(i)),
    tune: (g) => (g.phase === 'play' ? 'chase' : g.phase === 'judge' ? null : 'think'),

    next(g, o) {
      const { act, finish } = GAMES.H;
      if (g.phase === 'ready') act(() => topic(g, o));
      else if (g.phase === 'done') act(() => { if (g.champ !== null) finish(); else { g.turn++; topic(g, o); } });
    },
    no(g) {
      const { act, draw } = GAMES.H;
      if (g.phase === 'play') act(() => { g.word = draw('hot'); root.FX.play('show'); }); // the lights go on as before
      else if (g.phase === 'judge') act(() => { g.phase = 'done'; });
    },
    pick(g, i) {
      const { act, award, party } = GAMES.H;
      if (g.phase !== 'judge' || !left(g).includes(i)) return;
      act(() => {
        g.hits = G.hit(g.hits, i);
        g.caught = i;
        g.phase = 'done';
        const still = left(g);
        if (still.length === 1) { g.champ = still[0]; award(g.champ, POINTS); root.FX.play('good'); party(90); } else root.FX.play('bad');
      });
    },
    timeUp(g) { g.phase = 'judge'; root.FX.play('buzz'); GAMES.H.later(() => root.FX.say('caught'), 500); },
    /* Wilder with every second that has passed. How many are left never matters here. */
    tick(g, t, live) {
      if (g.phase !== 'play') return false;
      const wild = Math.min(1, (t.dur - t.left) / 1000 / WILDEST);
      if (live) { root.FX.flicker(0.15 + wild * 0.4); root.FX.tempo(1 + Math.round(wild * 8) / 32); }
      return true;
    },

    play(g) {
      const { S, btn, who, word, lead } = GAMES.H, title = `Topic ${g.turn + 1}. ${left(g).length} still in`;
      if (g.phase === 'ready') return { title, mid: `${lead('hot', 'Everybody in a circle')}<div class="wordbox"><div class="word fit">Who has the potato?</div></div><div class="say">Say one thing that fits the topic, then pass it on. Don’t be holding it when the lights die.</div>`, ctl: btn('next', 'Show the topic', { k: 'Space', c: 'go' }) };
      if (g.phase === 'done') {
        const c = g.caught === null ? null : S.teams[g.caught], more = c && g.lives - g.hits[g.caught];
        if (g.champ !== null) return { title: 'Last one in', mid: `<div class="huge big pts">+${POINTS}</div>${who(S.teams[g.champ])}<div class="say">is the last one in! ${esc(c.name)} got caught.</div>`, ctl: btn('undo', 'Undo', { k: 'U' }) + btn('next', 'See the scores', { k: 'Space', c: 'go' }) };
        return { title, mid: c ? `<div class="huge big words">${more ? 'Caught!' : 'Out!'}</div>${who(c)}<div class="say">${more ? `can get caught ${more === 1 ? 'one more time' : `${more} more times`}.` : 'Give them a big hand.'}</div>` : '<div class="huge big words">Lucky!</div><div class="say">Nobody was caught this time.</div>', ctl: btn('undo', 'Undo', { k: 'U' }) + btn('next', 'Next topic', { k: 'Space', c: 'go' }) };
      }
      if (g.phase === 'judge') return { title, mid: '<div class="wordbox"><div class="word fit">Lights out!</div></div><div class="say big-ask">Freeze! Who’s holding it?</div>', ctl: GAMES.tapThem('Who got caught?') + btn('no', 'Nobody', { k: '←', c: 'no' }) };
      return { title, mid: `<div class="say">Name</div>${word(g.word)}<div class="say">Say one, pass it on!</div>`, ctl: btn('no', 'Another topic', { k: '←' }) };
    },
  });
})(window);
