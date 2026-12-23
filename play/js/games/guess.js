/* One guesser with their back to the screen, against the clock: Yes, No, Maybe and Act It Out. */
(function (root) {
  'use strict';
  const { GAMES, CONTENT, CONTENT_MORE } = root, { esc } = root.LOGIC;
  const POINTS = 10, SKIPS = 3;

  function guessing(id, t) {
    const turn = (g) => g.turn % GAMES.H.S.teams.length;
    const clue = (w) => (w.cat && w.cat !== 'Your word' ? `Say the clue: ${esc(w.cat)}` : t.clue);
    GAMES.add(id, {
      info: t.info, words: t.words, own: t.own, setup: { max: 5, secs: t.secs },
      opts: ({ place, kids }) => ({ rounds: 1, secs: t.usual, packs: place === 'work' ? ['work'] : kids ? ['easy'] : ['easy', 'hard'] }),
      parse: (w) => ({ w, cat: 'Your word' }),
      describe: (o) => `${o.rounds} ${o.rounds === 1 ? 'turn' : 'turns'} each`,
      fresh: (o) => ({ turn: 0, total: o.rounds * GAMES.H.S.teams.length, phase: 'ready', got: [], skips: SKIPS }),
      active: (g) => (g.phase === 'done' ? -1 : turn(g)),
      tune: () => 'think',

      next(g, o) {
        const { act, start, draw, nextTurn } = GAMES.H;
        if (g.phase === 'ready') act(() => { g.word = draw(id); g.phase = 'play'; start(o.secs); root.FX.play('show'); });
        else if (g.phase === 'done') act(() => nextTurn({ word: null, got: [], skips: SKIPS }));
      },
      yes(g) {
        const { act, award, draw, party } = GAMES.H;
        if (!['play', 'judge'].includes(g.phase)) return;
        act(() => {
          award(turn(g), POINTS);
          g.got = [...g.got, g.word.w || g.word];
          root.FX.play('good'); party(40);
          if (g.phase === 'play') g.word = draw(id); else g.phase = 'done';
        });
      },
      no(g) {
        const { act, draw, toast } = GAMES.H;
        if (g.phase === 'judge') return act(() => { g.phase = 'done'; });
        if (g.phase !== 'play') return;
        if (!g.skips) return toast('No skips left');
        act(() => { g.skips--; g.word = draw(id); root.FX.play('show'); });
      },
      timeUp(g) { g.phase = 'judge'; root.FX.play('buzz'); GAMES.H.later(() => root.FX.say('timeup'), 700); },

      play(g) {
        const { S, btn, who, word, upNow, lead, clock, solo, words } = GAMES.H, me = S.teams[turn(g)], n = S.teams.length, title = `Turn ${Math.floor(g.turn / n) + 1} of ${g.total / n}`;
        if (g.phase === 'ready') return { title, mid: `${lead(id, 'You’re up,')}${upNow(me)}<div class="say">${solo() ? t.ready.solo : t.ready.team}</div>`, ctl: btn('next', 'Backs are turned', { k: 'Space', c: 'go' }) };
        if (g.phase === 'done') {
          const many = g.got.length;
          return {
            title, mid: `<div class="huge big ${many ? '' : 'words'}">${many ? `<span class="pts">+${many * POINTS}</span>` : 'No points'}</div>${who(me)}<div class="say">${many ? `${many} ${many === 1 ? 'word' : 'words'} guessed.` : 'Tough words.'} You can turn around now.</div><div class="got">${g.got.map((w) => `<span>${esc(w)}</span>`).join('')}</div>`,
            ctl: btn('undo', 'Undo', { k: 'U' }) + btn('next', GAMES.last(g) ? 'See the scores' : words().next, { k: 'Space', c: 'go' }),
          };
        }
        const judge = g.phase === 'judge';
        return {
          title, mid: `<div class="row">${who(me)}<span class="say">${clue(g.word)}</span></div>${word(g.word.w || g.word)}${judge ? '<div class="say">Time’s up! Did they get this last one?</div>' : clock()}`,
          ctl: (judge ? btn('no', 'No', { k: '←', c: 'no' }) : btn('no', `Skip (${g.skips} left)`, { k: '←', c: 'no', off: !g.skips })) + btn('yes', 'Got it', { k: '→', c: 'yes' }),
        };
      },
    });
  }

  guessing('ynm', {
    info: {
      name: 'Yes, No, Maybe', line: 'One guesser. Backs to the screen.',
      rules: ['One player turns their back to the TV. Everyone else sees the word.', 'They ask questions. Their team may only answer yes, no or maybe.', 'Guess as many words as you can before the lights go out.'],
      solo: { 0: 'The player who is up turns their back to the TV. Everyone else sees the word.', 1: 'They ask questions. Everyone else may only answer yes, no or maybe.' },
    },
    words: CONTENT.YNM, secs: [60, 90, 120], usual: 90, clue: '',
    own: { hint: 'names, places and inside jokes to guess', example: 'Uncle Ben\nour old car\nBoracay' },
    ready: { team: 'Pick a guesser and turn their back to the screen. Everyone else can look.', solo: 'Turn your back to the screen. Everyone else can look.' },
  });
  guessing('act', {
    info: {
      name: 'Act It Out', line: 'Show the word. Don’t say a thing.',
      rules: ['One player turns their back to the TV. Everyone else sees the word.', 'Their whole team acts it out at once. No talking, no sounds.', 'Guess as many words as you can before the lights go out.'],
      solo: { 0: 'The player who is up turns their back to the TV. Everyone else sees the word.', 1: 'Everyone else acts it out at once. No talking, no sounds.' },
    },
    words: CONTENT_MORE.ACT, secs: [45, 60, 90], usual: 60, clue: 'Act it out. No talking!',
    own: { hint: 'things to act out, such as “Dad parking the car”', example: 'Dad parking the car\nour dog at bath time' },
    ready: { team: 'Pick a guesser and turn their back to the screen. The rest of the team acts.', solo: 'Turn your back to the screen. Everyone else acts.' },
  });
})(window);
