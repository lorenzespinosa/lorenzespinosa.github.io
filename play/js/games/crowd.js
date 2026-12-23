/* Everyone at once, on 3, 2, 1: Quiz Night with fingers, Most Likely To with pointing. */
(function (root) {
  'use strict';
  const { GAMES, GAMELOGIC: G, CONTENT_MORE } = root, { esc } = root.LOGIC;
  const POINTS = 10;
  const ctlNext = (g, more) => GAMES.H.btn('next', GAMES.last(g) ? 'See the scores' : more, { k: 'Space', c: 'go' });

  /* ---- Quiz Night: think, count, fingers up, answer ---- */
  function ask(g, o) {
    g.word = G.deal(GAMES.H.draw('quiz'));
    g.phase = 'play';
    GAMES.H.start(o.secs);
    root.FX.play('show');
  }
  const answers = (g) => {
    const shown = g.phase === 'pick';
    return `<ol class="answers ${shown ? 'shown' : ''}">${g.word.a.map((x, i) => `<li class="${shown && i === g.word.right ? 'right' : ''}"><b>${i + 1}</b><span class="abox"><span class="fit even">${esc(x)}</span></span></li>`).join('')}</ol>`;
  };
  GAMES.add('quiz', {
    info: {
      name: 'Quiz Night', line: 'Four answers. Everyone’s fingers up at once.',
      rules: ['A question comes up with four answers. Whisper with your team.', 'On 3, 2, 1, one hand per team goes up with 1, 2, 3 or 4 fingers.', 'The right answer lights up. Everyone who had it gets 10 points.'],
      solo: { 0: 'A question comes up with four answers. Think, don’t talk.', 1: 'On 3, 2, 1, everyone puts up 1, 2, 3 or 4 fingers.' },
    },
    words: CONTENT_MORE.QUIZ, parse: CONTENT_MORE.question,
    own: { hint: 'question | right answer | wrong | wrong | wrong', example: 'Where did we meet? | Cebu | Manila | Paris | Tokyo', format: 'Each line needs a question, the right answer and three wrong ones, with | between them. The game mixes the order.' },
    setup: { rounds: 'Questions', max: 30, secs: [10, 15, 20, 30], secsName: 'Time to think' },
    opts: ({ place, kids }) => ({ rounds: 10, secs: 15, packs: kids && place === 'home' ? ['easy'] : ['easy', 'hard', 'world'] }),
    describe: (o) => `${o.rounds} questions`,
    fresh: (o) => ({ turn: 0, total: o.rounds, phase: 'ready', had: [] }),
    picking: (g) => (g.phase === 'pick' ? GAMES.H.S.teams.map((_, i) => i) : null),
    marked: (g) => g.had,
    tune: (g) => (g.phase === 'count' || g.phase === 'up' ? null : 'think'),
    next(g, o) {
      const { act } = GAMES.H;
      if (g.phase === 'ready') act(() => ask(g, o));
      else if (g.phase === 'play') act(GAMES.countdown);
      else if (g.phase === 'up') act(() => { g.phase = 'pick'; root.FX.play('win'); });
      else if (g.phase === 'pick') act(() => GAMES.again({ word: null, had: [] }, () => ask(GAMES.H.S.g, o)));
    },
    pick(g, i) { if (g.phase === 'pick') GAMES.toggle(i, POINTS); },
    timeUp(g) {
      if (g.phase === 'play') return GAMES.countdown();
      g.phase = 'up';
      root.FX.play('on');
      GAMES.H.later(() => root.FX.say('fingers'), 200);
    },
    play(g) {
      const { btn, lead, clock, solo } = GAMES.H, title = `Question ${g.turn + 1} of ${g.total}`;
      if (g.phase === 'ready') return { title, mid: `${lead('quiz', 'Hands ready')}<div class="wordbox"><div class="word fit">Answer with your fingers</div></div><div class="say">${solo() ? 'Everyone answers' : 'One hand per team'}, on 3, 2, 1. No changing your mind!</div>`, ctl: btn('next', 'First question', { k: 'Space', c: 'go' }) };
      const side = { play: clock, count: GAMES.H.clock, up: () => '<div class="three now">Fingers up!</div>', pick: () => `<div class="three now">It’s number ${g.word.right + 1}!</div>` }[g.phase]();
      return {
        title, mid: `<div class="qbox"><div class="question fit">${esc(g.word.w)}</div></div>${answers(g)}<div class="under">${side}</div>`,
        ctl: { play: () => btn('next', 'Count down now', { k: 'Space', c: 'go' }), count: () => '<span class="say">Pick 1, 2, 3 or 4 fingers.</span>', up: () => btn('next', 'Show the answer', { k: 'Space', c: 'go' }), pick: () => GAMES.tapThem('Who had it?') + ctlNext(g, 'Next question') }[g.phase](),
      };
    },
  });

  /* ---- Most Likely To: read, count, point ---- */
  function prompt(g) {
    g.word = GAMES.H.draw('likely');
    g.phase = 'play';
    root.FX.play('show');
  }
  GAMES.add('likely', {
    info: {
      name: 'Most Likely To', line: 'On three, everybody points at somebody.',
      rules: ['Read it out: “Who is most likely to miss their flight?”', 'On 3, 2, 1, everyone points at one person. No waiting!', 'The most fingers wins 10 points for their team. A tie? Both get them.'],
      solo: { 2: 'Whoever gets the most fingers wins 10 points. A tie? Both get them.' },
    },
    words: CONTENT_MORE.LIKELY,
    own: { hint: 'endings for “Who is most likely to…”', example: 'burn the rice\ncall Mom first', format: 'Keep it kind. The best ones make the winner laugh too.' },
    setup: { rounds: 'Rounds', max: 20 },
    opts: ({ place }) => ({ rounds: 8, packs: place === 'work' ? ['work'] : ['home'] }),
    describe: (o) => `${o.rounds} rounds`,
    fresh: (o) => ({ turn: 0, total: o.rounds, phase: 'ready', had: [] }),
    picking: (g) => (g.phase === 'pick' ? GAMES.H.S.teams.map((_, i) => i) : null),
    marked: (g) => g.had,
    tune: (g) => (g.phase === 'count' ? null : 'lounge'),
    next(g) {
      const { act } = GAMES.H;
      if (g.phase === 'ready') act(() => prompt(g));
      else if (g.phase === 'play') act(GAMES.countdown);
      else if (g.phase === 'pick') act(() => GAMES.again({ word: null, had: [] }, () => prompt(GAMES.H.S.g)));
    },
    no(g) { if (g.phase === 'play') GAMES.H.act(() => prompt(g)); },
    pick(g, i) { if (g.phase === 'pick') GAMES.toggle(i, POINTS); },
    timeUp(g) { g.phase = 'pick'; root.FX.play('on'); GAMES.H.later(() => root.FX.say('point'), 100); },
    play(g) {
      const { btn, lead, word, solo } = GAMES.H, title = `Round ${g.turn + 1} of ${g.total}`;
      if (g.phase === 'ready') return { title, mid: `${lead('likely', 'Pointing fingers ready')}<div class="wordbox"><div class="word fit">Who is most likely to…?</div></div><div class="say">Think fast, point on 3, 2, 1, and be kind.</div>`, ctl: btn('next', 'Show the first one', { k: 'Space', c: 'go' }) };
      const now = { play: '<div class="say">Don’t say it. Just pick somebody.</div>', count: GAMES.counting(), pick: '<div class="three now">Point!</div>' }[g.phase];
      return {
        title, mid: `<div class="say">Who is most likely to</div>${word(`${g.word}?`)}<div class="under">${now}</div>`,
        ctl: { play: () => btn('no', 'Another one', { k: '←' }) + btn('next', '3, 2, 1, point!', { k: 'Space', c: 'go' }), count: () => '', pick: () => GAMES.tapThem(solo() ? 'Who got the most fingers?' : 'Which team has the most fingers?') + ctlNext(g, 'Next one') }[g.phase](),
      };
    },
  });
})(window);
