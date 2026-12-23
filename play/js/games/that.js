/* This or That: walk to a side, the smaller side sits down. For the whole room, so no score bar and no points. */
(function (root) {
  'use strict';
  const { GAMES, CONTENT_MORE } = root, { esc } = root.LOGIC;
  function pair(g, o) {
    Object.assign(g, { word: GAMES.H.draw('that'), phase: 'play', side: null, lucky: false });
    GAMES.H.start(o.secs);
    root.FX.play('show');
  }
  const stays = (g, side, lucky = false) => GAMES.H.act(() => { GAMES.H.S.timer = null; Object.assign(g, { side, lucky, phase: 'done' }); root.FX.play('good'); });
  const freeze = (g) => { GAMES.H.S.timer = null; g.phase = 'judge'; root.FX.play('buzz'); GAMES.H.later(() => root.FX.say('freeze'), 500); };

  GAMES.add('that', {
    info: {
      name: 'This or That', line: 'Pick a side. The smaller side sits down.',
      rules: ['Everybody stands up. The screen shows two things.', 'Walk to the left or the right before the lights go out.', 'Count both sides. The smaller side sits down. Last one standing wins!'],
      solo: {},
    },
    noBar: true, words: CONTENT_MORE.THAT, parse: CONTENT_MORE.pair,
    own: { hint: 'left / right', example: 'Lola’s adobo / Tita’s adobo\nCebu / Bohol', format: 'Two choices per line, with a / and a space on each side of it.' },
    setup: { secs: [8, 12, 20], secsName: 'Time to walk' },
    opts: ({ place }) => ({ secs: 12, packs: place === 'work' ? ['work'] : ['easy'] }),
    describe: () => 'Until one is left',
    fresh: () => ({ turn: 0, phase: 'ready', side: null, lucky: false, won: false }),
    tune: (g) => (g.phase === 'play' ? 'chase' : g.phase === 'judge' ? null : 'lounge'),
    next(g, o) {
      const { act } = GAMES.H;
      if (g.phase === 'ready') act(() => pair(g, o));
      else if (g.phase === 'play') act(() => freeze(g));
      else if (g.phase === 'judge') stays(g, Math.random() < 0.5 ? 'a' : 'b', true);
      else act(() => { g.turn++; pair(g, o); });
    },
    no(g) { if (g.phase === 'judge') stays(g, 'a'); },
    yes(g) { if (g.phase === 'judge') stays(g, 'b'); },
    timeUp: freeze,
    actions: { lastone: () => { const { S, act, finish } = GAMES.H; if (S.g && S.g.type === 'that') act(() => { S.g.won = true; finish(); }); } },
    play(g) {
      const { btn, lead, clock } = GAMES.H, title = `Choice ${g.turn + 1}`;
      if (g.phase === 'ready') return { title: 'This or That', mid: `${lead('that', 'For the whole room')}<div class="wordbox"><div class="word fit">Everybody up!</div></div><div class="say">Clear some space on the left and on the right.</div>`, ctl: btn('next', 'Show the first choice', { k: 'Space', c: 'go' }) };
      const side = (k, arrow) => `<div class="side ${k} ${g.side === k ? 'stays' : g.side ? 'sits' : ''}"><i aria-hidden="true">${arrow}</i><div class="wordbox"><div class="word fit">${esc(g.word[k])}</div></div></div>`;
      const sit = g.side === 'a' ? 'right' : 'left';
      const now = { play: clock(), judge: '<div class="say">Freeze! Count both sides.</div>', done: `<div class="say">${g.lucky ? `A tie, so the sign picks the ${sit === 'left' ? 'right' : 'left'}. ` : ''}Everyone on the ${sit}, sit down.</div>` }[g.phase];
      return {
        title, mid: `<div class="sides">${side('a', '←')}<em>or</em>${side('b', '→')}</div><div class="under">${now}</div>`,
        ctl: { play: () => btn('next', 'Freeze now', { k: 'Space' }), judge: () => btn('no', 'Left stays', { k: '←', c: 'left' }) + btn('next', 'Same size: the sign picks', { k: 'Space' }) + btn('yes', 'Right stays', { k: '→', c: 'right' }), done: () => btn('undo', 'Undo', { k: 'U' }) + btn('lastone', 'We have a winner!', { c: 'yes' }) + btn('next', 'Next choice', { k: 'Space', c: 'go' }) }[g.phase](),
      };
    },
    quiet: (g) => !g.won,
    results(g) {
      const { btn, sys } = GAMES.H;
      return `<div class="play"><div class="top"><h1>After This or That</h1>${sys()}</div>
        <div class="mid"><div class="wordbox"><div class="word fit">${g.won ? 'Last one standing!' : 'That’s all!'}</div></div><div class="say">${g.won ? 'Take a bow. Everybody else, make some noise!' : 'You can all sit down again.'}</div></div>
        <div class="ctl">${btn('undo', 'Undo', { k: 'U' })}${btn('next', 'Back to games', { k: 'Space', c: 'go' })}</div></div>`;
    },
  });
})(window);
