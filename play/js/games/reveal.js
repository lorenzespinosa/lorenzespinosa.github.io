/* Slow Reveal: a picture opens tile by tile. It starts with the game's own drawings, and the host can add photos. */
(function (root) {
  'use strict';
  const { GAMES, GAMELOGIC: G, PHOTO, ART, ROSTER } = root, L = root.LOGIC, { esc } = L;
  const SIDE = 5, TILES = SIDE * SIDE, PHOTO_SIZE = 1000;
  const live = (g) => (GAMES.H.S.timer ? GAMES.H.S.timer.left / GAMES.H.S.timer.dur : g.phase === 'play' ? 1 : 0);

  function show(g, o) {
    Object.assign(g, { word: GAMES.H.draw('reveal'), order: L.shuffle(Array.from({ length: TILES }, (_, i) => i)), phase: 'play', winner: null, pts: 0 });
    GAMES.H.start(o.secs);
    root.FX.play('show');
  }
  const openNow = (g) => (g.phase === 'play' ? g.order.slice(0, G.openTiles(live(g), TILES)) : g.order);
  function picture(g) {
    const w = g.word, open = new Set(openNow(g)), photo = w.pic && PHOTO.has(w);
    const inside = photo ? `<img src="${PHOTO.src(w.pic)}" alt="" decoding="sync" draggable="false">` : w.art ? ART.picture(w.art) : '<span class="say">This photo is not on this computer any more.</span>';
    return `<div class="peekbox"><div class="peek ${photo ? 'photo' : ''}" style="--r:${photo ? w.r || 1 : 1}">${inside}<div class="tiles-over" style="--side:${SIDE}" aria-label="A hidden picture">${Array.from({ length: TILES }, (_, i) => `<i data-tile="${i}" class="${open.has(i) ? 'open' : ''}"></i>`).join('')}</div></div></div>`;
  }

  /* ---- Your own photos ---- */
  const photos = () => GAMES.H.S.snaps;
  async function addPhotos(files) {
    const { toast, change } = GAMES.H, wipes = PHOTO.wipes, room = ROSTER.SNAPS_MAX - photos().length, list = [...files];
    if (!room) return toast(`${ROSTER.SNAPS_MAX} photos is the most. Delete one first.`);
    const got = [];
    for (const f of list.slice(0, room)) { // one at a time: twenty phone photos at once would fill the memory
      const kept = await PHOTO.keep(f, PHOTO_SIZE);
      if (wipes !== PHOTO.wipes) return;
      if (kept) got.push({ pic: kept.id, r: kept.r, answer: '' });
    }
    const added = got.slice(0, ROSTER.SNAPS_MAX - photos().length), lost = list.length - added.length; // another batch may have come in meanwhile
    if (added.length) change(() => { GAMES.H.S.snaps = [...photos(), ...added]; }); // not a host move: it can finish in the middle of a game
    if (lost) toast(list.length > room || added.length < got.length ? `Only ${ROSTER.SNAPS_MAX} photos fit` : `${lost} ${lost === 1 ? 'file' : 'files'} could not be opened. Try JPG or PNG.`);
    const empty = [...document.querySelectorAll('[data-snap]')].find((x) => !x.value);
    if (empty) empty.focus();
  }
  function modal() {
    const { S, btn, chip } = GAMES.H, all = photos();
    return `<h2>Your own photos</h2><p>Add photos and write what each one shows. They stay on this computer.</p>
      <div class="snaps">${all.map((p, i) => `<div class="snap">${PHOTO.has(p) ? `<img src="${PHOTO.src(p.pic)}" alt="">` : '<span></span>'}<input type="text" data-snap="${i}" maxlength="40" value="${esc(p.answer)}" placeholder="What is it?" aria-label="What photo ${i + 1} shows" autocomplete="off"><button class="del" data-a="snapdel" data-v="${i}" aria-label="Delete photo ${i + 1}">×</button></div>`).join('')}</div>
      ${all.length < ROSTER.SNAPS_MAX ? `<div class="ways">${btn('snappick', '+ Add photos')}</div><p class="hint">Or drop them here. ${all.length} of ${ROSTER.SNAPS_MAX}.</p>` : ''}<input type="file" id="snapfiles" accept="image/*" multiple tabindex="-1" aria-hidden="true">
      <div class="chips">${chip('onlysnaps', '', 'Mix with the drawings', !S.only.reveal)}${chip('onlysnaps', '1', 'Use only my photos', S.only.reveal)}</div>
      <div class="row">${btn('close', 'Done', { c: 'go' })}</div>`;
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'snapfiles') addPhotos(e.target.files); });
  document.addEventListener('input', (e) => {
    const i = e.target.dataset && e.target.dataset.snap;
    if (i === undefined) return;
    GAMES.H.S.snaps = photos().map((p, k) => (k === +i ? { ...p, answer: e.target.value } : p));
    GAMES.H.save();
  });

  GAMES.add('reveal', {
    info: {
      name: 'Slow Reveal', line: 'A picture opens square by square.',
      rules: ['A picture is hidden behind 25 squares. They open one by one.', 'Know what it is? Shout it out!', 'Early is worth 20 points, late only 5. The host taps who got it first.'],
      solo: {},
    },
    words: ART.GUESS, setup: { rounds: 'Pictures', max: 20, secs: [30, 45, 60], secsName: 'Time per picture', packs: 'Drawings', ownButton: ['snaps', (n) => (n ? `Your photos (${n})` : 'Add your own photos')] },
    mine: () => photos().filter(PHOTO.has).map((p) => ({ w: p.pic, pic: p.pic, r: p.r, name: p.answer.trim() })),
    opts: () => ({ rounds: 8, secs: 45, packs: ['easy'] }),
    describe: (o) => `${o.rounds} pictures`,
    fresh: (o) => ({ turn: 0, total: o.rounds, phase: 'ready', winner: null, pts: 0 }),
    picking: (g) => (['play', 'judge'].includes(g.phase) ? GAMES.H.S.teams.map((_, i) => i) : null),
    tune: () => 'think',
    next(g, o) {
      const { act } = GAMES.H;
      if (g.phase === 'ready') act(() => show(g, o));
      else if (g.phase === 'done') act(() => GAMES.again({ word: null }, () => show(GAMES.H.S.g, o)));
    },
    pick(g, i) {
      const { act, award, party } = GAMES.H;
      if (!['play', 'judge'].includes(g.phase)) return;
      act(() => { g.pts = G.revealPoints(live(g)); award(i, g.pts); GAMES.H.S.timer = null; g.phase = 'done'; g.winner = i; root.FX.play('good'); party(70); });
    },
    no(g) {
      const { act, award } = GAMES.H;
      if (['play', 'judge'].includes(g.phase)) act(() => { GAMES.H.S.timer = null; g.phase = 'done'; g.winner = null; root.FX.play('bad'); });
      else if (g.phase === 'done' && g.winner !== null) act(() => { award(g.winner, -g.pts); g.winner = null; root.FX.play('bad'); }); // the picture showed they were wrong
    },
    timeUp(g) { g.phase = 'judge'; root.FX.play('buzz'); GAMES.H.later(() => root.FX.say('timeup'), 700); },
    tick(g) { // tiles open without drawing the screen again
      if (g.phase !== 'play') return false;
      const open = openNow(g), worth = document.getElementById('worth');
      open.forEach((i) => { const el = document.querySelector(`[data-tile="${i}"]:not(.open)`); if (el) { el.classList.add('open'); root.FX.play('flip'); } });
      if (worth) worth.textContent = G.revealPoints(live(g));
      return false;
    },
    actions: {
      snappick: () => document.getElementById('snapfiles').click(),
      snapdel: (v) => GAMES.H.change(() => { GAMES.H.S.snaps = photos().filter((_, i) => i !== +v); }),
      onlysnaps: (v) => GAMES.H.change(() => { GAMES.H.S.only.reveal = !!v; }),
    },
    modal, addPhotos,

    play(g) {
      const { S, btn, who, lead } = GAMES.H, title = `Picture ${g.turn + 1} of ${g.total}`;
      if (g.phase === 'ready') return { title, mid: `${lead('reveal', 'Eyes on the screen')}<div class="wordbox"><div class="word fit">What is it?</div></div><div class="say">Shout it out as soon as you know. Early is worth more!</div>`, ctl: btn('next', 'Show the first picture', { k: 'Space', c: 'go' }) };
      if (g.phase === 'done') {
        const name = g.word.name ? `It’s ${esc(g.word.name)}!` : 'There it is!';
        return {
          title, mid: `<div class="gallery">${picture(g)}<div class="tagline"><span class="answer">${name}</span>${g.winner === null ? '<b>No points</b>' : `<b class="worth">+${g.pts}</b>${who(S.teams[g.winner])}`}</div></div>`,
          ctl: (g.winner === null ? btn('undo', 'Undo', { k: 'U' }) : btn('no', 'They were wrong', { k: '←', c: 'no' })) + btn('next', GAMES.last(g) ? 'See the scores' : 'Next picture', { k: 'Space', c: 'go' }),
        };
      }
      return {
        title, mid: `<div class="gallery">${picture(g)}<div class="tagline">${g.phase === 'judge' ? '<b>Time’s up!</b>Did anyone get it?' : `Now worth<b class="worth" id="worth">${G.revealPoints(live(g))}</b>points`}</div></div>`,
        ctl: GAMES.tapThem('Who got it first?') + btn('no', 'Nobody', { k: '←', c: 'no' }),
      };
    },
  });
})(window);
