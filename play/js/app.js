/* Oh, It's On! One state object, one render, saved to this device after every move. */
(function () {
  'use strict';
  const L = window.LOGIC, C = window.CONTENT, FX = window.FX, ART = window.ART, BOX = window.BOX, esc = L.esc;
  const $ = (s) => document.querySelector(s);
  const KEY = 'oh-its-on:v1';

  const COLORS = [['Red', '#ff7468'], ['Blue', '#62b6ff'], ['Yellow', '#ffd84a'], ['Green', '#5fe08c'], ['Purple', '#c09bff'], ['Orange', '#ffa64d']];
  const INFO = {
    song: {
      name: 'Song Association', line: 'See a word. Sing a song that has it.',
      rules: ['A word fills the screen and the lights start going out.', 'Sing a line with that word, or its translation, before they are all dark.', 'Miss it and the next team gets 5 seconds to steal. No repeating songs!'],
    },
    bingo: {
      name: 'Bingo', line: 'Real cards, a loud caller, no arguments.',
      rules: ['Print cards first. Every card has its own number.', 'The screen calls the numbers and keeps track of them.', 'Someone shouts Bingo? Type in their card number to check it.'],
    },
    bring: {
      name: 'Bring It!', line: 'First team to bring it to the host scores.',
      rules: ['One runner per team stands at the start line.', 'The screen names something to find. Go!', 'First to put it in the host’s hands wins. Swap runners every round.'],
    },
    ynm: {
      name: 'Yes, No, Maybe', line: 'One guesser. Backs to the screen.',
      rules: ['One player turns their back to the TV. Everyone else sees the word.', 'They ask questions. Their team may only answer yes, no or maybe.', 'Guess as many words as you can before the lights go out.'],
    },
  };
  const POINTS = { song: 10, steal: 5, bring: 10, ynm: 10 };
  const STEAL_SECS = 5, SKIPS = 3, REVEAL_MS = 350;

  /* ================= State ================= */
  const defaultOpts = (place, xmas, kids = false) => {
    const plus = xmas ? ['xmas'] : [];
    return {
      song: { rounds: 3, secs: kids ? 15 : 10, steal: true, packs: ['easy', ...plus] },
      ynm: { rounds: 1, secs: 90, packs: [...(place === 'work' ? ['work'] : kids ? ['easy'] : ['easy', 'hard']), ...plus] },
      bring: { rounds: 8, secs: 60, packs: [place, ...plus] },
      bingo: { ...BINGO.DEFAULTS },
    };
  };
  const fresh = () => {
    const xmas = new Date().getMonth() === 11;
    return {
      view: 'title', place: 'home', xmas, mute: false, music: true,
      teams: COLORS.slice(0, 2).map(([n, c]) => ({ name: n + ' Team', color: c, score: 0 })),
      night: { people: 10, minutes: 60, move: true, kids: false }, lineup: [],
      opts: defaultOpts('home', xmas), custom: { song: '', bring: '', ynm: '' }, only: { song: false, bring: false, ynm: false },
      used: { song: [], bring: [], ynm: [] }, cur: null, g: null, before: [], timer: null, box: BOX.fresh(),
    };
  };
  const tidy = (s) => ({ ...s, opts: { ...s.opts, bingo: { ...BINGO.DEFAULTS, ...s.opts.bingo } } }); // saves from before bought bingo cards
  let S = load() || fresh();
  let past = [];
  try { past = JSON.parse(sessionStorage.getItem(KEY + ':undo')) || []; } catch { /* start with no history */ }
  const ui = { modal: null, paused: false, held: false, resumeOnClose: false, shout: 0, check: null };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return s && Array.isArray(s.teams) && s.teams.length > 1 ? tidy({ ...fresh(), ...s }) : null;
    } catch { return null; }
  }
  function save() {
    sync();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: the game still runs */ }
  }
  const keepUndo = () => { try { sessionStorage.setItem(KEY + ':undo', JSON.stringify(past.slice(-12))); } catch { /* undo still works until a refresh */ } };
  /* act = one host move. It can be undone. */
  /* The host's lines belong to a moment. When the moment passes, the line stops. */
  let lineTimer = 0;
  const hush = () => { clearTimeout(lineTimer); FX.hush(); };
  const later = (fn, ms) => { clearTimeout(lineTimer); lineTimer = setTimeout(fn, ms); };
  function act(fn) {
    hush();
    sync();
    past.push(JSON.stringify(S));
    if (past.length > 80) past.shift();
    fn();
    save();
    keepUndo();
    render();
  }
  const change = (fn) => { fn(); save(); render(); };
  function undo() {
    if (!past.length) return toast('Nothing to undo');
    clearTimeout(shoutTimer);
    hush();
    BINGO.forget();
    const { mute, music } = S;
    const old = tidy({ ...fresh(), ...JSON.parse(past[past.length - 1]) });
    if (BOX_VIEWS.includes(S.view) && !BOX.canUndo(old)) return toast('Nothing to undo here');
    past.pop();
    S = BOX_VIEWS.includes(S.view) ? BOX.keep(old) : old;
    Object.assign(S, { mute, music });
    ui.paused = false;
    ui.held = !!S.timer;
    if (S.timer) S.timer.end = null;
    if (S.view === 'shout') S.view = 'rules';
    save();
    keepUndo();
    render();
    toast(ui.held ? 'Undone. The clock is stopped.' : 'Undone');
  }

  /* ================= Clock ================= */
  const now = () => Date.now();
  const start = (secs) => { S.timer = { dur: secs * 1000, left: secs * 1000, end: now() + secs * 1000 }; ui.held = false; };
  const sync = () => { if (S.timer && S.timer.end) S.timer.left = Math.max(0, S.timer.end - now()); };
  const hold = () => { sync(); if (S.timer) S.timer.end = null; };
  const resume = () => { if (S.timer) S.timer.end = now() + S.timer.left; ui.held = false; };
  const running = () => !!(S.timer && S.timer.end);
  const timeIsUp = () => S.view === 'game' && /judge$/.test(S.g.phase);
  let lastSec = null, lastSave = 0;
  function pulse() {
    const inBox = S.view === 'tool';
    if (!S.timer) { FX.clock(inBox ? BOX.bulbs(null) : timeIsUp() ? 0 : null); lastSec = null; return; } // time's up: every bulb stays dark
    sync();
    const t = S.timer, sec = Math.ceil(t.left / 1000);
    FX.clock(inBox ? BOX.bulbs(t) : t.left / t.dur, sec <= 3 && !(inBox && !BOX.TOOLS[S.box.tool].ticks));
    const el = $('#secs');
    if (el) {
      if (el.textContent !== String(sec)) el.textContent = sec;
      el.classList.toggle('hot', sec <= 3);
    }
    if (!running()) return;
    if (sec !== lastSec) {
      if (inBox) { if (lastSec !== null && sec > 0) BOX.second(sec); }
      else if (lastSec !== null && sec > 0 && S.g && S.g.type !== 'bingo') {
        if (sec <= 3 || S.g.phase === 'count') FX.play('tock');
        else if (S.g.type === 'song' || sec <= 10) FX.play('tick');
      }
      lastSec = sec;
    }
    if (now() - lastSave > 1000) { lastSave = now(); save(); }
    if (t.left <= 0) { S.timer = null; lastSec = null; timeUp(); }
  }
  setInterval(pulse, 60);

  /* ================= Words ================= */
  const mine = (game) => (S.custom[game] || '').split('\n').map((x) => x.trim()).filter(Boolean);
  function pool(game) {
    const own = mine(game).map((w) => (game === 'ynm' ? { w, cat: 'Your word' } : w));
    if (S.only[game] && own.length) return own;
    const src = { song: C.SONG, bring: C.BRING, ynm: C.YNM }[game];
    const all = [...S.opts[game].packs.flatMap((p) => src[p].words), ...own];
    const seen = new Set();
    return all.filter((x) => { const k = (x.w || x).toLowerCase(); return !seen.has(k) && seen.add(k); });
  }
  function draw(game) {
    const { item, reset } = L.pick(pool(game), S.used[game], (x) => x.w || x);
    const k = item.w || item;
    S.used[game] = reset ? [k] : [...S.used[game], k].slice(-600);
    return item;
  }

  /* ================= Game flow ================= */
  const order = (n) => n % S.teams.length;
  const award = (i, pts) => { S.teams[i].score += pts; };
  const party = (n) => FX.confetti(S.teams.map((t) => t.color).concat('#fff8f1'), n);

  function openGame(game, idx = null) {
    act(() => {
      if (idx !== null) Object.assign(S.opts[game], S.lineup[idx].opts);
      S.cur = { game, idx };
      S.view = 'rules';
      S.g = null;
      S.timer = null;
    });
  }
  let shoutTimer = 0;
  function shout() {
    clearTimeout(shoutTimer);
    if (S.view !== 'shout') { S.view = 'shout'; ui.shout = 0; FX.play('oh'); shoutTimer = setTimeout(shout, 1700); }
    else if (ui.shout === 0) { ui.shout = 1; FX.play('on'); FX.say('ohitson'); party(90); shoutTimer = setTimeout(shout, 1500); }
    else return begin();
    render();
  }
  function begin() {
    const { game } = S.cur, o = S.opts[game];
    act(() => {
      S.view = 'game';
      S.before = S.teams.map((t) => t.score);
      S.timer = null;
      if (game === 'song') S.g = { type: 'song', turn: 0, total: o.rounds * S.teams.length, phase: 'ready' };
      if (game === 'ynm') S.g = { type: 'ynm', turn: 0, total: o.rounds * S.teams.length, phase: 'ready', got: [], skips: SKIPS };
      if (game === 'bring') S.g = { type: 'bring', turn: 0, total: o.rounds, phase: 'ready' };
      if (game === 'bingo') S.g = BINGO.fresh();
    });
  }
  function finish() {
    S.timer = null;
    if (S.cur.idx !== null && S.lineup[S.cur.idx]) S.lineup[S.cur.idx].done = true;
    S.view = 'results';
    FX.play('win');
    party(120);
  }
  function nextTurn(reset) {
    if (S.g.turn + 1 >= S.g.total) return finish();
    S.g = { ...S.g, turn: S.g.turn + 1, phase: 'ready', ...reset };
  }

  const BOX_VIEWS = BOX.VIEWS;
  /* The three host moves. Each game decides what they mean right now. */
  function next() {
    const g = S.g;
    if (BOX_VIEWS.includes(S.view)) return BOX.next();
    if (S.view === 'title') return change(() => { S.view = 'setup'; });
    if (S.view === 'setup') return change(() => { cleanTeams(); S.view = 'hub'; });
    if (S.view === 'builder') return useLineup();
    if (S.view === 'hub') { const i = upNext(); return i < 0 ? (S.lineup.length ? act(crown) : null) : openGame(S.lineup[i].game, i); }
    if (S.view === 'rules') return ready() && shout();
    if (S.view === 'shout') return shout();
    if (S.view === 'results') return change(() => { S.view = 'hub'; S.g = null; S.cur = null; });
    if (S.view === 'winner') return change(() => { S.view = 'hub'; });
    if (S.view !== 'game') return;
    if (g.type === 'song') {
      if (g.phase === 'ready') act(() => { g.word = draw('song'); g.phase = 'play'; start(S.opts.song.secs); FX.play('show'); });
      else if (g.phase === 'done') act(() => nextTurn({ word: null, result: null }));
    } else if (g.type === 'ynm') {
      if (g.phase === 'ready') act(() => { g.word = draw('ynm'); g.phase = 'play'; start(S.opts.ynm.secs); FX.play('show'); });
      else if (g.phase === 'done') act(() => nextTurn({ word: null, got: [], skips: SKIPS }));
    } else if (g.type === 'bring') {
      if (g.phase === 'ready') act(() => { g.phase = 'count'; g.item = null; g.winner = null; start(3); FX.play('tock'); });
      else if (g.phase === 'done') act(() => nextTurn({ item: null, winner: null }));
    } else if (g.type === 'bingo') BINGO.call();
  }
  function yes() {
    const g = S.g;
    if (S.view !== 'game') return;
    if (g.type === 'song' && ['play', 'judge', 'steal', 'stealjudge'].includes(g.phase)) {
      const steal = g.phase.startsWith('steal');
      act(() => {
        const i = order(g.turn + (steal ? 1 : 0)), pts = steal ? POINTS.steal : POINTS.song;
        award(i, pts);
        S.timer = null; g.phase = 'done'; g.result = { i, pts, steal };
        FX.play('good'); party(60);
      });
    } else if (g.type === 'ynm' && ['play', 'judge'].includes(g.phase)) {
      act(() => {
        award(order(g.turn), POINTS.ynm);
        g.got = [...g.got, g.word.w];
        FX.play('good'); party(40);
        if (g.phase === 'play') g.word = draw('ynm'); else g.phase = 'done';
      });
    }
  }
  function no() {
    const g = S.g;
    if (S.view !== 'game') return;
    if (g.type === 'song') {
      if (['play', 'judge'].includes(g.phase)) act(() => {
        FX.play('bad');
        if (S.opts.song.steal) { g.phase = 'steal'; start(STEAL_SECS); } else { S.timer = null; g.phase = 'done'; g.result = null; }
      });
      else if (['steal', 'stealjudge'].includes(g.phase)) act(() => { FX.play('bad'); S.timer = null; g.phase = 'done'; g.result = null; });
    } else if (g.type === 'ynm') {
      if (g.phase === 'play') {
        if (!g.skips) return toast('No skips left');
        act(() => { g.skips--; g.word = draw('ynm'); FX.play('show'); });
      } else if (g.phase === 'judge') act(() => { g.phase = 'done'; });
    } else if (g.type === 'bring' && ['play', 'judge'].includes(g.phase)) act(() => { FX.play('bad'); S.timer = null; g.phase = 'done'; g.winner = null; });
  }
  function brought(i) {
    const g = S.g;
    if (S.view !== 'game' || g.type !== 'bring' || !['play', 'judge'].includes(g.phase) || !S.teams[i]) return;
    act(() => { award(i, POINTS.bring); S.timer = null; g.phase = 'done'; g.winner = i; FX.play('good'); party(70); });
  }
  function timeUp() {
    if (S.view === 'tool') return BOX.timeUp();
    const g = S.g;
    if (!g) return;
    if (g.type === 'bingo') return BINGO.call();
    if (g.type === 'bring' && g.phase === 'count') {
      g.item = draw('bring');
      g.phase = 'play';
      start(S.opts.bring.secs);
      FX.play('on');
      later(() => FX.bringMe(g.item), 350);
    } else {
      g.phase = g.phase === 'steal' ? 'stealjudge' : 'judge';
      FX.play('buzz');
      if (g.type !== 'song') later(() => FX.say('timeup'), 700);
    }
    save();
    render();
  }

  /* ---- Night, lineup, winner ---- */
  const upNext = () => S.lineup.findIndex((x) => !x.done);
  const plan = () => L.buildNight({ ...S.night, move: S.night.move, teams: S.teams.length, kids: S.night.kids && S.place === 'home' });
  function useLineup() {
    act(() => {
      S.opts = { ...defaultOpts(S.place, S.xmas, S.night.kids && S.place === 'home'), bingo: S.opts.bingo };
      S.lineup = plan().lineup.map((x) => ({ ...x, done: false }));
      S.view = 'hub';
    });
  }
  const crown = () => { S.view = 'winner'; FX.play('win'); later(() => FX.say('winner'), 900); party(260); };
  function newNight() {
    act(() => { S.teams.forEach((t) => { t.score = 0; }); S.lineup = []; S.g = null; S.cur = null; S.timer = null; S.view = 'setup'; });
  }
  function cleanTeams() {
    S.teams.forEach((t, i) => { t.name = t.name.trim().slice(0, 24) || `Team ${i + 1}`; });
  }
  const setPacks = () => { const d = defaultOpts(S.place, S.xmas, S.night.kids && S.place === 'home'); for (const g of ['song', 'ynm', 'bring']) S.opts[g].packs = d[g].packs; };
  const ready = () => {
    const g = S.cur.game;
    if (g === 'bingo') return BINGO.ready();
    if (pool(g).length) return true;
    toast('Pick at least one word pack');
    return false;
  };

  /* ================= Drawing ================= */
  const ICON = {
    undo: '<path d="M8 5 3.5 9.5 8 14M4 9.5h9.5a6 6 0 0 1 0 12H9"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    sound: '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5zM16.5 9a4.4 4.4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5zM17 9.5l5 5M22 9.5l-5 5"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', nomusic: '<path d="M9 18V6l10-2v12M3 3l18 18"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', exit: '<path d="M6 6l12 12M18 6 6 18"/>', help: '<path d="M8.8 9a3.3 3.3 0 1 1 4.6 3c-1 .5-1.4 1.1-1.4 2.2M12 18.4v.1"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  };
  const icon = (a, i, label) => `<button class="icon" data-a="${a}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[i]}</svg></button>`;
  const btn = (a, label, { k = '', c = '', v = '', style = '', off = false } = {}) => `<button class="btn ${c}" data-a="${a}" data-v="${esc(v)}" style="${style}" ${off ? 'disabled' : ''}>${k ? `<kbd>${k}</kbd>` : ''}${label}</button>`;
  const chip = (a, v, label, on) => `<button class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${label}</button>`;
  const stepper = (a, val, label) => `<div class="step" role="group" aria-label="${label}"><button data-a="${a}" data-v="-1" aria-label="Fewer">−</button><output>${val}</output><button data-a="${a}" data-v="1" aria-label="More">+</button></div>`;
  const pick = (a, v, art, name, line, on) => `<button class="pick" data-a="${a}" data-v="${v}" aria-pressed="${on}">${ART.picture(art)}<span><b>${name}</b>${line}</span></button>`;
  const sys = (game) => `<div class="icons">${game ? icon('undo', 'undo', 'Undo (U)') + icon('pause', 'pause', 'Pause (P)') : ''}${icon('mute', S.mute ? 'mute' : 'sound', S.mute ? 'Sound on (M)' : 'Mute (M)')}${icon('music', S.music ? 'music' : 'nomusic', S.music ? 'Music off (T)' : 'Music on (T)')}${icon('full', 'full', 'Full screen (F)')}${icon('help', 'help', 'Keys (?)')}${game ? icon('exit', 'exit', 'End this game') : ''}</div>`;
  const team = (i) => S.teams[order(i)];
  const who = (t) => `<span class="who" style="--c:${t.color}">${esc(t.name)}</span>`;

  const HAT = '<svg class="hat" viewBox="0 0 120 100" aria-hidden="true"><path d="M14 78C20 34 46 6 78 10c22 3 34 26 30 46-8-14-18-18-26-16 8 10 14 24 16 40z" fill="#fff8f1" stroke="#2a0b1c" stroke-width="6" stroke-linejoin="round"/><path d="M20 76C26 38 48 14 76 17c17 2 26 18 26 32-10-13-22-15-32-11 11 9 19 24 22 38z" fill="#e02347"/><rect x="6" y="68" width="100" height="24" rx="12" fill="#fff8f1" stroke="#2a0b1c" stroke-width="6"/><circle cx="106" cy="58" r="12" fill="#fff8f1" stroke="#2a0b1c" stroke-width="6"/></svg>';
  BOX.connect({
    get S() { return S; }, get held() { return ui.held; },
    act, change, save, start, toast, party, btn, chip, icon, who, pause: () => pause(), render: () => render(), sys: () => sys(false).replace(/^<div class="icons">|<\/div>$/g, ''),
  });

  BINGO.connect({
    get S() { return S; }, act, change, save, start, toast, party, btn, chip, render: () => render(), modal: (m) => openModal(m),
    checked: (c) => { ui.check = c; renderModal(); },
    closeAfter: (fn) => { ui.resumeOnClose = false; act(fn); closeModal(); },
  });

  /* ================= Views ================= */
  const V = {
    title: () => `<div class="title"><div class="in"><h1 class="logo" aria-label="Oh, It's On!">${ART.sign()}${S.xmas ? HAT : ''}</h1>
        <p>Party games for one big screen. No phones, no signup, just volume.</p>
        <div class="row">${btn('next', 'Let’s play', { k: 'Space', c: 'go' })}${S.teams.some((t) => t.score) ? btn('hub', 'Back to our game') : ''}${btn('box', 'Party Box')}</div></div>
      <div class="lights">${L.GAMES.map((g) => ART.picture(g, S.xmas)).join('')}</div><a class="credit" href="https://lorenzespinosa.com/">Made by Lorenz</a></div>`,

    setup: () => `<div class="page"><div class="top"><h1>Who’s playing?</h1>${sys()}</div>
      <div class="two">
        <div class="sheet party"><h2>The party</h2>
          <div class="pickers">${pick('place', 'home', 'home', 'Home', 'Family and friends', S.place === 'home')}${pick('place', 'work', 'work', 'Work', 'Office-safe words and finds', S.place === 'work')}</div>
          <h2>Look</h2>
          <div class="pickers">${pick('xmas', '', 'everyday', 'Everyday', 'Good all year', !S.xmas)}${pick('xmas', '1', 'christmas', 'Christmas', 'Snow, colored lights, holiday words', S.xmas)}</div>
        </div>
        <div class="sheet roster"><h2>Teams</h2>
          ${S.teams.map((t, i) => `<div class="team" style="--c:${t.color}"><button class="swatch" style="background:${t.color}" data-a="color" data-v="${i}" aria-label="Change color of team ${i + 1}" title="Change color"></button><input type="text" id="team${i}" data-team="${i}" maxlength="24" value="${esc(t.name)}" aria-label="Team ${i + 1} name"><button class="del" data-a="delteam" data-v="${i}" aria-label="Remove ${esc(t.name)}" ${S.teams.length < 3 ? 'disabled' : ''}>×</button></div>`).join('')}
          ${S.teams.length < 6 ? `<div>${btn('addteam', '+ Add a team', { c: 'flat' })}</div>` : '<span class="hint">Six teams is the most that fits on the scoreboard.</span>'}
        </div>
      </div>
      <div class="ctl">${btn('builder', 'Plan the night for me')}${btn('next', 'Pick a game', { k: 'Space', c: 'go' })}</div></div>`,

    builder: () => {
      const p = plan(), n = S.night;
      return `<div class="page"><div class="top"><h1>Game Night Builder</h1><div class="icons">${icon('back', 'back', 'Back')}</div></div>
      <div class="two">
        <div class="sheet ask"><h2>Tell me about the room</h2>
          <div class="field"><b>How many people?</b>${stepper('people', n.people, 'People')}</div>
          <div class="field"><b>How much time?</b><div class="chips">${[20, 30, 45, 60, 90, 120].map((m) => chip('minutes', m, m < 60 ? `${m} min` : m === 60 ? '1 hour' : m === 90 ? '1½ hours' : '2 hours', n.minutes === m)).join('')}</div></div>
          <div class="field"><b>Room to run around?</b><div class="chips">${chip('move', '1', 'Yes', n.move)}${chip('move', '', 'Not really', !n.move)}</div></div>
          ${S.place === 'home' ? `<div class="field"><b>Little kids playing?</b><div class="chips">${chip('kids', '1', 'Yes', n.kids)}${chip('kids', '', 'No', !n.kids)}</div></div>` : ''}
        </div>
        <div class="sheet plan"><h2>Your lineup: about ${p.total} minutes</h2>
          ${p.lineup.map((x) => `<div class="slot" data-game="${x.game}">${ART.picture(x.game, S.xmas)}<div><h3>${INFO[x.game].name}</h3><p>${x.why}.</p></div><b>${x.mins} min<small>${describe(x)}</small></b></div>`).join('')}
        </div>
      </div>
      <div class="ctl">${p.lineup.some((x) => x.game === 'bingo') ? btn('print', 'Print bingo cards') : ''}${btn('next', 'Use this lineup', { k: 'Space', c: 'go' })}</div></div>`;
    },

    hub: () => {
      const up = upNext(), done = S.lineup.length && up < 0;
      return `<div class="hub" style="display:grid;height:100%"><div class="top"><h1>Oh, It’s On!</h1>
        <div class="row">${done ? btn('crown', 'Crown the winner', { k: 'Space', c: 'go' }) : up >= 0 ? btn('next', `Next: ${INFO[S.lineup[up].game].name}`, { k: 'Space', c: 'go' }) : btn('builder', 'Plan the night for me')}
        ${!done && S.teams.some((t) => t.score) ? btn('crown', 'Crown the winner') : ''}${btn('setup', 'Teams')}${sys()}</div></div>
        <div class="tiles">${L.GAMES.map((g, i) => {
          const slots = S.lineup.filter((x) => x.game === g), isNext = up >= 0 && S.lineup[up].game === g;
          const tag = isNext ? '<span class="tag next">Up next</span>' : slots.length && slots.every((x) => x.done) ? '<span class="tag done">Played</span>' : '';
          return `<button class="tile" data-game="${g}" data-a="open" data-v="${g}"><div class="tile-copy"><div class="tile-key"><kbd>${i + 1}</kbd>${tag}</div><h2>${INFO[g].name}</h2><p>${INFO[g].line}</p></div>${ART.picture(g, S.xmas)}</button>`;
        }).join('')}</div>
        <button class="boxbar" data-a="box"><kbd>5</kbd><b>Party Box</b><span>Races, wheels, dice and timers</span><i>${['race', 'wheel', 'dice', 'countdown'].map((x) => ART.picture(x)).join('')}</i></button></div>`;
    },

    rules: () => {
      const g = S.cur.game, o = S.opts[g];
      return `<div class="page rules"><div class="top"><h1>${INFO[g].name}</h1><div class="icons">${icon('hub', 'back', 'Back to games')}</div></div>
      <div class="two"><ol class="steps">${(g === 'bingo' ? BINGO.rules() : INFO[g].rules).map((r, i) => `<li><b>${i + 1}</b><span>${r}</span></li>`).join('')}</ol>
      <div class="sheet ${g === 'bingo' ? 'bset' : ''}"><h2>Set it up</h2>${options(g, o)}</div></div>
      <div class="ctl">${btn('next', 'Start', { k: 'Space', c: 'go' })}</div></div>`;
    },

    shout: () => (ui.shout ? `<div class="shout" data-a="next"><div class="logo its" role="img" aria-label="It’s On!">${ART.sign()}${S.xmas ? HAT : ''}</div></div>`
      : '<div class="shout" data-a="next"><div class="big oh">Oh…</div><p>Everybody, get ready to shout</p></div>'),

    game: () => PLAY[S.g.type](),

    results: () => {
      const r = L.rank(S.teams), left = upNext() >= 0;
      return `<div class="play"><div class="top"><h1>After ${INFO[S.cur.game].name}</h1>${sys()}</div>
      <ol class="ranks" style="--last:${r.length - 1}">${r.map((t, i) => { const was = S.before[t.i] || 0, d = t.score - was; return `<li class="${t.place === 1 ? 'first' : ''}" style="--c:${t.color};--i:${i}"><b>${t.place}</b><span>${esc(t.name)}</span>${d ? `<em>${d > 0 ? '+' : ''}${d}</em>` : ''}<strong data-from="${was}" data-i="${i}">${t.score}</strong></li>`; }).join('')}</ol>
      <div class="ctl">${btn('undo', 'Undo', { k: 'U' })}${btn('next', left || !S.lineup.length ? 'Keep going' : 'Back to games', { k: 'Space', c: 'go' })}</div></div>`;
    },

    ...BOX.views,

    winner: () => {
      const r = L.rank(S.teams), top = r.filter((t) => t.place === 1), rest = r.filter((t) => t.place > 1);
      return `<div class="winner">${ART.picture('trophy', S.xmas)}
        <p class="say">${top.length > 1 ? `It’s a tie on ${top[0].score} points!` : `Tonight’s champions, with ${top[0].score} points`}</p>
        <div class="wordbox"><div class="word fit">${top.map((t) => esc(t.name)).join(' & ')}</div></div>
        <div class="rest">${rest.map((t) => `<span style="--c:${t.color}">${esc(t.name)} ${t.score}</span>`).join('')}</div>
        <div class="row">${btn('confetti', 'More confetti')}${btn('next', 'Keep playing', { k: 'Space', c: 'go' })}${btn('ask', 'Start a new night', { v: 'new' })}</div></div>`;
    },
  };

  const describe = ({ game, opts: o }) => ({
    song: () => `${o.rounds} ${o.rounds === 1 ? 'turn' : 'turns'} each`, ynm: () => `${o.rounds} ${o.rounds === 1 ? 'turn' : 'turns'} each`,
    bring: () => `${o.rounds} rounds`, bingo: () => L.RULES[L.ruleOf({ ...S.opts.bingo, ...o })].label,
  }[game]());

  function options(g, o) {
    if (g === 'bingo') return BINGO.options();
    const packs = Object.entries({ song: C.SONG, ynm: C.YNM, bring: C.BRING }[g]);
    const own = mine(g).length;
    return `
      <div class="pair"><div class="field"><b>${g === 'bring' ? 'Rounds' : 'Turns per team'}</b>${stepper('rounds', o.rounds, 'Rounds')}</div>
      ${g === 'song' ? `<div class="field"><b>Allow steals?</b><div class="chips">${chip('steal', '1', 'Yes', o.steal)}${chip('steal', '', 'No', !o.steal)}</div></div>` : ''}</div>
      <div class="field"><b>Time limit</b><div class="chips">${{ song: [5, 10, 15, 20], ynm: [60, 90, 120], bring: [30, 60, 90] }[g].map((n) => chip('secs', n, `${n} sec`, o.secs === n)).join('')}</div></div>
      <div class="field"><b>Words</b><div class="chips">${packs.map(([k, p]) => chip('pack', k, p.label, o.packs.includes(k))).join('')}</div></div>
      <div class="row" style="justify-content:flex-start">${btn('words', own ? `Your words (${own})` : 'Add your own words', { c: 'flat' })}</div>`;
  }

  const clockEl = () => (S.timer ? `<div class="secs" id="secs">${Math.ceil(S.timer.left / 1000)}</div>` : '');
  const heldEl = () => (ui.held && S.timer ? '<div class="held">Clock stopped. Press P to start it again.</div>' : '');
  const frame = (title, mid, ctl) => `<div class="play"><div class="top"><h1>${title}</h1>${sys(true)}</div><div class="mid">${mid}</div><div class="ctl">${ctl}</div></div>`;
  const word = (w) => `<div class="wordbox"><div class="word fit">${esc(w)}</div></div>`;
  const upNow = (t) => `<div class="wordbox"><div class="word fit jersey" style="--c:${t.color}">${esc(t.name)}</div></div>`;
  const lead = (g, text) => `<div class="lead">${ART.picture(g, S.xmas)}<span class="say">${text}</span></div>`;

  const PLAY = {
    song() {
      const g = S.g, me = team(g.turn), thief = team(g.turn + 1), n = S.teams.length;
      const title = `Turn ${Math.floor(g.turn / n) + 1} of ${g.total / n}`;
      if (g.phase === 'ready') return frame(title, `${lead('song', 'You’re up,')}${upNow(me)}<div class="say">Sing a song with the next word in it. You have ${S.opts.song.secs} seconds.</div>`, btn('next', 'Show the word', { k: 'Space', c: 'go' }));
      if (g.phase === 'done') {
        const r = g.result;
        return frame(title, r ? `<div class="huge big pts">+${r.pts}</div>${who(S.teams[r.i])}<div class="say">${r.steal ? 'What a steal!' : 'Nailed it.'} The word was “${esc(g.word)}”.</div>` : `<div class="huge big words">No points</div><div class="say">Nobody got “${esc(g.word)}”.</div>`, btn('undo', 'Undo', { k: 'U' }) + btn('next', g.turn + 1 >= g.total ? 'See the scores' : 'Next team', { k: 'Space', c: 'go' }));
      }
      const steal = g.phase.startsWith('steal'), judge = g.phase.endsWith('judge');
      return frame(title, `<div class="row">${steal ? '<span class="say">Steal it,</span>' : ''}${who(steal ? thief : me)}</div>${word(g.word)}${judge ? '<div class="say">Time’s up! Did they sing it?</div>' : clockEl()}${heldEl()}`,
        btn('no', steal || !S.opts.song.steal ? 'No points' : 'Missed it', { k: '←', c: 'no' }) + btn('yes', 'They sang it', { k: '→', c: 'yes' }));
    },
    ynm() {
      const g = S.g, me = team(g.turn), n = S.teams.length, title = `Turn ${Math.floor(g.turn / n) + 1} of ${g.total / n}`;
      if (g.phase === 'ready') return frame(title, `${lead('ynm', 'You’re up,')}${upNow(me)}<div class="say">Pick a guesser and turn their back to the screen. Everyone else can look.</div>`, btn('next', 'Backs are turned', { k: 'Space', c: 'go' }));
      if (g.phase === 'done') return frame(title, `<div class="huge big ${g.got.length ? '' : 'words'}">${g.got.length ? `<span class="pts">+${g.got.length * POINTS.ynm}</span>` : 'No points'}</div>${who(me)}<div class="say">${g.got.length ? `${g.got.length} ${g.got.length === 1 ? 'word' : 'words'} guessed. You can turn around now.` : 'Tough words. You can turn around now.'}</div><div class="got">${g.got.map((w) => `<span>${esc(w)}</span>`).join('')}</div>`, btn('undo', 'Undo', { k: 'U' }) + btn('next', g.turn + 1 >= g.total ? 'See the scores' : 'Next team', { k: 'Space', c: 'go' }));
      const judge = g.phase === 'judge';
      return frame(title, `<div class="row">${who(me)}<span class="say">${g.word.cat === 'Your word' ? '' : `Say the clue: ${esc(g.word.cat)}`}</span></div>${word(g.word.w)}${judge ? '<div class="say">Time’s up! Did they get this last one?</div>' : clockEl()}${heldEl()}`,
        (judge ? btn('no', 'No', { k: '←', c: 'no' }) : btn('no', `Skip (${g.skips} left)`, { k: '←', c: 'no', off: !g.skips })) + btn('yes', 'Got it', { k: '→', c: 'yes' }));
    },
    bring() {
      const g = S.g, title = `Round ${g.turn + 1} of ${g.total}`;
      if (g.phase === 'ready') return frame(title, `<div class="lead solo">${ART.picture('bring', S.xmas)}</div><div class="wordbox"><div class="word fit">Runners ready?</div></div><div class="say">One runner per team. New runner every round.</div>`, btn('next', 'Count us down', { k: 'Space', c: 'go' }));
      if (g.phase === 'count') return frame(title, `<div class="huge big count" id="secs">${Math.ceil(S.timer ? S.timer.left / 1000 : 0)}</div>${heldEl()}`, '');
      if (g.phase === 'done') return frame(title, g.winner !== null ? `<div class="huge big pts">+${POINTS.bring}</div>${who(S.teams[g.winner])}<div class="say">brought ${esc(g.item)}</div>` : `<div class="huge big words">No points</div><div class="say">Nobody found ${esc(g.item)}.</div>`, btn('undo', 'Undo', { k: 'U' }) + btn('next', g.turn + 1 >= g.total ? 'See the scores' : 'Next round', { k: 'Space', c: 'go' }));
      return frame(title, `<div class="say">Bring me</div>${word(g.item)}${g.phase === 'judge' ? '<div class="say">Time’s up! Did anyone make it?</div>' : clockEl()}${heldEl()}`,
        btn('no', 'Nobody', { k: '←', c: 'no' }) + '<span class="say">Who brought it? Tap their score or press their number.</span>');
    },
    bingo() { const p = BINGO.play(); return frame(p.title, p.mid + heldEl(), p.ctl); },
  };

  const MODAL = {
    help: () => `<h2>Host keys</h2><div class="keys">${[['Space', 'Next, start or call a number'], ['→', 'Correct'], ['←', 'Missed, skip or nobody'], ['1 to 6', 'Pick a game, a cup, or the team that brought it'], ['U', 'Undo the last move'], ['P', 'Pause and hide the screen'], ['S', 'Fix the scores'], ['M', 'Sound on or off'], ['T', 'Background music on or off'], ['B, R, A', 'Bingo: check a card, repeat the number, auto-call'], ['F', 'Full screen'], ['Esc', 'Go back in the Party Box'], ['?', 'Show these keys']].map(([k, d]) => `<kbd>${k}</kbd><span>${d}</span>`).join('')}</div><p class="hint">The host’s voice is made with AI. The music and sounds are made with code.</p><div class="row">${btn('close', 'Got it', { c: 'go' })}</div>`,
    scores: () => `<h2>Fix the scores</h2>${S.teams.map((t, i) => `<div class="adj" style="--c:${t.color}"><span>${esc(t.name)}</span><div class="step"><button data-a="adj" data-v="${i},-5" aria-label="Take 5 from ${esc(t.name)}">−</button><output>${t.score}</output><button data-a="adj" data-v="${i},5" aria-label="Give 5 to ${esc(t.name)}">+</button></div></div>`).join('')}<div class="row">${btn('close', 'Done', { c: 'go' })}</div>`,
    words: () => { const g = S.cur.game; return `<h2>Your own words</h2><p>One per line, in any language: ${{ song: 'words to sing', ynm: 'names, places and inside jokes to guess', bring: 'things to find, such as “Grandpa’s glasses”' }[g]}.</p><textarea id="mywords" aria-label="Your own words, one per line" placeholder="${{ song: 'corazón&#10;tahanan&#10;summer', ynm: 'Uncle Ben&#10;our old car&#10;Boracay', bring: 'Grandpa’s glasses&#10;the TV remote' }[g]}">${esc(S.custom[g])}</textarea><div class="chips">${chip('only', '', 'Mix with the built-in words', !S.only[g])}${chip('only', '1', 'Use only my words', S.only[g])}</div><p class="hint">Saved on this computer only.</p><div class="row">${btn('close', 'Save', { c: 'go' })}</div>`; },
    print: () => `<h2>Print bingo cards</h2><p>Each card has its own number. Card 12 is always the same card, so you can keep these and use them again.</p>
      <div class="two"><div class="field"><b><label for="pcount">How many cards?</label></b><input type="number" id="pcount" min="1" max="200" value="${Math.min(200, S.night.people)}"></div><div class="field"><b><label for="pfrom">Start at card number</label></b><input type="number" id="pfrom" min="1" max="${L.MAX_CARD}" value="1"></div></div>
      <div class="field"><b>Size</b><div class="chips">${chip('psize', '4', '4 per page', ui.psize !== 2)}${chip('psize', '2', '2 per page, large print', ui.psize === 2)}</div></div>
      <div class="row">${btn('close', 'Cancel')}${btn('doprint', 'Print', { c: 'go' })}</div>`,
    check: () => BINGO.modal(ui.check),
    end: () => `<h2>End this game?</h2><p>Points so far are kept, and you’ll see the scores.</p><div class="row">${btn('close', 'Keep playing')}${btn('finish', 'End it', { c: 'go' })}</div>`,
    new: () => `<h2>Start a new night?</h2><p>Scores go back to zero. Your teams and your own words stay.</p><div class="row">${btn('close', 'Not yet')}${btn('newnight', 'Start fresh', { c: 'go' })}</div>`,
  };

  /* ================= Render ================= */
  let lastKey = '', lastView = '';
  /* The backdrop behind the words: plain color, or the big rings for the moments between words. */
  function setTheStage(g) {
    const rings = BOX.rings() || ['shout', 'results', 'winner'].includes(S.view) || (S.view === 'game' && ['ready', 'count', 'done'].includes(g.phase));
    const champs = S.view === 'winner' ? L.rank(S.teams).filter((t) => t.place === 1) : [];
    const c = champs.length === 1 ? champs[0].color : '';
    $('#set').className = rings ? 'rings' : '';
    $('#frame').style.cssText = c ? `--f:${c};--f2:color-mix(in srgb, ${c} 70%, #fff8f1);--f3:color-mix(in srgb, ${c} 82%, #2a0b1c);--say:var(--ink)` : '';
  }
  /* Scores count up as each team is revealed, last place first. */
  function countUp() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cells = [...document.querySelectorAll('.ranks strong')].map((el) => ({ el, from: +el.dataset.from, to: +el.textContent, wait: (S.teams.length - 1 - el.dataset.i) * REVEAL_MS + 250 }));
    const t0 = performance.now();
    cells.forEach((c) => { c.el.textContent = c.from; });
    (function step(t) {
      const live = cells.filter((c) => c.el.isConnected && c.from !== c.to);
      live.forEach((c) => { c.el.textContent = Math.round(c.from + (c.to - c.from) * Math.min(1, Math.max(0, (t - t0 - c.wait) / 600))); });
      if (live.some((c) => +c.el.textContent !== c.to)) requestAnimationFrame(step);
    })(t0);
  }
  /* Which music fits the screen. Nobody can sing over a tune, so Song Association has none, and timers stay quiet. */
  function tune() {
    const g = S.g;
    if (S.view === 'shout' || ui.paused) return null;
    if (S.view === 'tool') return BOX.tune();
    if (S.view === 'game') return { song: null, bingo: 'lounge', ynm: 'think', bring: g.phase === 'play' ? 'chase' : g.phase === 'count' ? null : 'think' }[g.type];
    return S.xmas ? 'sleigh' : 'lobby';
  }
  function render() {
    const g = S.g, inGame = S.view === 'game';
    document.documentElement.dataset.xmas = S.xmas ? '1' : '';
    document.body.dataset.game = ['rules', 'shout', 'game', 'results'].includes(S.view) && S.cur ? S.cur.game : ['toolset', 'tool'].includes(S.view) ? BOX.tone() : '';
    FX.setMuted(S.mute);
    FX.setMusic(S.music);
    FX.music(tune());
    FX.snow(S.xmas && ['title', 'shout', 'winner'].includes(S.view));
    const key = [S.view, ui.shout, g && g.phase, g && g.turn, g && g.n, g && g.word && (g.word.w || g.word), S.view === 'tool' || S.view === 'toolset' ? BOX.screenKey() : ''].join('|');
    const stage = $('#stage'), frame = $('#frame'), hadFocus = document.activeElement && frame.contains(document.activeElement) && document.activeElement.dataset.a ? [document.activeElement.dataset.a, document.activeElement.dataset.v] : null;
    const scroll = key === lastKey ? [...stage.querySelectorAll('.sheet')].map((s) => s.scrollTop) : [];
    const newView = S.view !== lastView;
    const word = () => (stage.querySelector('.word') || {}).textContent, wordWas = word();
    stage.className = key !== lastKey ? (newView ? 'enter new-view' : 'enter') : '';
    if (newView && lastView && !['shout', 'game', 'tool', 'results', 'winner'].includes(S.view)) FX.play('whoosh');
    lastView = S.view;
    lastKey = key;
    setTheStage(g);
    stage.innerHTML = V[S.view]();
    if (inGame && stage.className && wordWas && word() === wordWas) stage.classList.add('same-word'); // a word that stays does not land again
    stage.querySelectorAll('.sheet').forEach((s, i) => { s.scrollTop = scroll[i] || 0; });
    let active = -1;
    if (inGame && g.phase !== 'done' && (g.type === 'song' || g.type === 'ynm')) active = order(g.turn + (g.type === 'song' && g.phase.startsWith('steal') ? 1 : 0));
    const bar = $('#bar');
    const picking = inGame && g.type === 'bring' && ['play', 'judge'].includes(g.phase);
    bar.className = `${active >= 0 ? 'turns' : ''} ${S.teams.length > 4 ? 'many' : ''}`;
    bar.innerHTML = ['hub', 'game'].includes(S.view) ? S.teams.map((t, i) => `<button class="score ${i === active ? 'up' : ''}" style="--c:${t.color}" ${picking ? `data-a="brought" data-v="${i}" title="${esc(t.name)} brought it (${i + 1})"` : 'data-a="scores" title="Fix the scores (S)"'}>${picking ? `<kbd>${i + 1}</kbd>` : ''}<span>${esc(t.name)}</span><b>${t.score}</b></button>`).join('') : '';
    MOTION.scores(S.teams);
    if (hadFocus) { const el = [...frame.querySelectorAll('[data-a]')].find((e) => e.dataset.a === hadFocus[0] && (e.dataset.v || '') === (hadFocus[1] || '')); if (el) el.focus({ preventScroll: true }); }
    if (S.view === 'results' && stage.className) countUp();
    fit();
    BOX.mount();
    renderModal();
    pulse();
  }
  let modalOpen = false;
  function renderModal() {
    const m = $('#modal');
    m.hidden = !(ui.modal || ui.paused);
    const won = ui.modal === 'check' && ui.check && ui.check.win && !ui.check.again;
    m.className = (won ? 'win' : ui.paused && !ui.modal ? 'solid' : '') + (ui.modal && !modalOpen ? ' modal-in' : '');
    modalOpen = !!ui.modal;
    document.body.classList.toggle('bingo-win', !!won);
    if (ui.modal) {
      m.innerHTML = `<div class="box ${ui.modal === 'check' ? 'wide' : ''}" role="dialog" aria-modal="true" tabindex="-1">${MODAL[ui.modal]()}</div>`;
      m.firstChild.setAttribute('aria-label', [...m.querySelectorAll(won ? 'h2, p' : 'h2')].map((e) => e.textContent).join(' '));
      const f = won ? m.querySelector('.box') : m.querySelector('#cardno, #mywords') || m.querySelector('.go') || m.querySelector('button');
      if (f && !m.contains(document.activeElement)) f.focus();
    } else if (ui.paused) m.innerHTML = `<div class="mid" role="dialog" aria-modal="true"><h2 class="huge words" style="color:var(--gold)">Paused</h2><p class="say">${S.view === 'tool' ? 'Nothing moves until you carry on.' : 'The word is hidden, so no thinking ahead.'}</p>${btn('pause', 'Carry on', { k: 'P', c: 'go' })}</div>`;
    else m.innerHTML = '';
  }
  /* Grow big words to fill their box without ever breaking one in half. */
  function longestWord(el) { // width the longest word needs, padding included
    el.style.maxWidth = 'none';
    el.style.width = 'min-content';
    const width = el.offsetWidth;
    el.style.maxWidth = el.style.width = '';
    return width;
  }
  function fit() {
    document.querySelectorAll('.fit').forEach((el) => {
      const box = el.parentElement;
      let lo = 14, hi = Math.min(box.clientHeight * 0.92, 420);
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = mid + 'px';
        if (longestWord(el) <= box.clientWidth && el.offsetWidth <= box.clientWidth && el.offsetHeight <= box.clientHeight) lo = mid; else hi = mid;
      }
      el.style.fontSize = Math.floor(lo) + 'px';
    });
  }
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
  }

  /* ================= Pausing and overlays ================= */
  function pause() {
    if (ui.modal) return;
    if (S.view === 'tool' && BOX.pauses()) return;
    if (BOX.stopsInPlace() && S.timer) { if (running()) { hold(); ui.held = true; } else resume(); save(); render(); return; }
    if (ui.paused) { ui.paused = false; resume(); }
    else if (ui.held) resume();
    else if (running()) { hold(); ui.paused = true; }
    else return;
    save();
    render();
  }
  function openModal(name) {
    if (!ui.modal) { ui.resumeOnClose = running(); hold(); }
    ui.modal = name;
    if (name === 'check') ui.check = null;
    renderModal();
  }
  function closeModal() {
    if (!ui.modal) return;
    const w = $('#mywords');
    if (w) S.custom[S.cur.game] = w.value;
    ui.modal = null;
    if (ui.resumeOnClose) resume();
    ui.resumeOnClose = false;
    save();
    render();
  }
  function printCards() {
    const clamp = (id, max) => Math.min(max, Math.max(1, Math.round(Number($(id).value) || 1)));
    const from = clamp('#pfrom', L.MAX_CARD), count = Math.min(clamp('#pcount', 200), L.MAX_CARD - from + 1), per = ui.psize === 2 ? 2 : 4;
    const card = (no) => `<div class="pc"><header><span>Oh, It’s On! Bingo</span><b>Card ${no}</b></header><div class="pg">${L.LETTERS.map((l) => `<b>${l}</b>`).join('')}${L.bingoCard(no).map((n) => (n ? `<span>${n}</span>` : '<span class="free">FREE</span>')).join('')}</div></div>`;
    let html = '';
    for (let i = 0; i < count; i += per) html += `<div class="paper ${per === 2 ? 'large' : ''}">${Array.from({ length: Math.min(per, count - i) }, (_, j) => card(from + i + j)).join('')}</div>`;
    $('#print').innerHTML = html;
    closeModal();
    window.print();
  }

  /* ================= Input ================= */
  const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const curOpts = () => S.opts[S.cur.game];
  const A = {
    box: BOX.menu, bx: BOX.command,
    next, yes, no, undo, pause, close: closeModal, ...BINGO.actions, doprint: printCards,
    help: () => openModal('help'), scores: () => openModal('scores'), words: () => openModal('words'), print: () => openModal('print'),
    exit: () => openModal('end'), ask: (v) => openModal(v),
    mute: () => change(() => { S.mute = !S.mute; }),
    full: () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast('Full screen isn’t available here')); },
    hub: () => change(() => { hush(); S.view = 'hub'; S.g = null; S.cur = null; S.timer = null; }),
    setup: () => change(() => { S.view = 'setup'; }),
    builder: () => change(() => { cleanTeams(); S.view = 'builder'; }),
    back: () => change(() => { S.view = 'hub'; }),
    open: (v) => { const i = S.lineup.findIndex((x) => !x.done && x.game === v); openGame(v, i >= 0 ? i : null); },
    crown: () => act(crown), confetti: () => { FX.play('win'); party(260); },
    finish: () => { ui.modal = null; ui.resumeOnClose = false; act(finish); },
    newnight: () => { ui.modal = null; ui.resumeOnClose = false; newNight(); },
    place: (v) => change(() => { S.place = v; setPacks(); }),
    xmas: (v) => change(() => { S.xmas = !!v; setPacks(); }),
    color: (v) => change(() => { const t = S.teams[v], all = COLORS.map((c) => c[1]); let k = all.indexOf(t.color); for (let i = 0; i < 6; i++) { k = (k + 1) % 6; if (!S.teams.some((x) => x !== t && x.color === all[k])) break; } if (!S.teams.some((x) => x !== t && x.color === all[k])) { const old = COLORS.find((c) => c[1] === t.color)[0] + ' Team'; if (t.name === old) t.name = COLORS[k][0] + ' Team'; t.color = all[k]; } }),
    addteam: () => change(() => { const [n, c] = COLORS.find(([, x]) => !S.teams.some((t) => t.color === x)); S.teams.push({ name: n + ' Team', color: c, score: 0 }); }),
    delteam: (v) => act(() => { S.teams.splice(v, 1); }),
    people: (v) => change(() => { S.night.people = Math.min(200, Math.max(2, S.night.people + v * (S.night.people >= 20 && !(S.night.people === 20 && v < 0) ? 5 : 1))); }),
    minutes: (v) => change(() => { S.night.minutes = +v; }),
    move: (v) => change(() => { S.night.move = !!v; }),
    kids: (v) => change(() => { S.night.kids = !!v; }),
    rounds: (v) => change(() => { const max = { song: 12, ynm: 5, bring: 20 }[S.cur.game]; curOpts().rounds = Math.min(max, Math.max(1, curOpts().rounds + +v)); }),
    secs: (v) => change(() => { curOpts().secs = +v; }),
    pack: (v) => change(() => { curOpts().packs = toggleIn(curOpts().packs, v); }),
    steal: (v) => change(() => { curOpts().steal = !!v; }),
    pattern: (v) => change(() => { S.opts.bingo.pattern = v; }),
    music: () => change(() => { S.music = !S.music; toast(S.music ? 'Music on' : 'Music off'); }),
    voice: (v) => change(() => { S.opts.bingo.voice = !!v; }),
    only: (v) => { S.custom[S.cur.game] = $('#mywords').value; S.only[S.cur.game] = !!v; renderModal(); },
    psize: (v) => { const keep = [$('#pcount').value, $('#pfrom').value]; ui.psize = +v; renderModal(); [$('#pcount').value, $('#pfrom').value] = keep; },
    adj: (v) => { const [i, d] = v.split(',').map(Number); act(() => { S.teams[i].score += d; }); },
    brought: (v) => brought(+v), bingowin: (v) => BINGO.award(+v, ui.check),
  };
  document.addEventListener('click', (e) => {
    FX.wake();
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (e.detail > 1 && el.matches('.score')) return; // the second half of a double-click lands on the redrawn tile
    if (e.detail) el.blur(); // after a mouse click, Space goes back to being the host key
    A[el.dataset.a](el.dataset.a === 'people' ? +el.dataset.v : el.dataset.v);
  });
  document.addEventListener('input', (e) => {
    const i = e.target.dataset.team;
    if (i !== undefined) { S.teams[i].name = e.target.value; save(); }
    if (e.target.dataset.box) BOX.input(e.target);
    if (e.target.dataset.bingo) BINGO.input(e.target);
  });
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    FX.wake();
    const t = e.target, typing = t.matches('input, textarea');
    if (e.key === 'Escape') { if (ui.modal) { e.preventDefault(); closeModal(); } else if (typing) t.blur(); else if (BOX_VIEWS.includes(S.view) && !ui.paused) BOX.key('escape'); return; }
    if (typing) {
      if (e.key === 'Enter' && t.id === 'cardno') { e.preventDefault(); BINGO.actions.docheck(); }
      else if (e.key === 'Enter' && (t.dataset.team !== undefined || (t.dataset.box && t.matches('input')))) t.blur();
      return;
    }
    const k = e.key.toLowerCase();
    if ((k === ' ' || k === 'enter') && t.matches('button, a')) return; // a focused button works as normal
    if (e.repeat) { if (k === ' ') e.preventDefault(); return; }
    if (k === 'm') return A.mute();
    if (k === 't') return A.music();
    if (k === 'f') return A.full();
    if (ui.modal === 'check' && ui.check && ui.check.win && !ui.check.again && S.teams[k - 1]) return BINGO.award(k - 1, ui.check);
    if (ui.modal === 'check' && ui.check && ui.check.ask && k === 'enter') { e.preventDefault(); return A.btrust(); }
    if (ui.modal) return;
    if (k === 'p') return pause();
    if (ui.paused) { if (k === ' ') e.preventDefault(); return; }
    const inGame = S.view === 'game', n = Number(k);
    if (BOX_VIEWS.includes(S.view) && BOX.key(k)) return e.preventDefault();
    if (inGame && S.g.type === 'bingo' && BINGO.key(k)) return e.preventDefault();
    if (k === ' ' || k === 'enter' || k === 'pagedown') { e.preventDefault(); next(); }
    else if (k === 'arrowright' && inGame) yes();
    else if (k === 'arrowleft' && inGame) no();
    else if (k === 'u') undo();
    else if (k === '?') openModal('help');
    else if (k === 's' && ['hub', 'game', 'tool'].includes(S.view)) openModal('scores');
    else if (n >= 1 && n <= 4 && S.view === 'hub') A.open(L.GAMES[n - 1]);
    else if (n === 5 && S.view === 'hub') BOX.menu();
    else if (n >= 1 && n <= 6 && inGame) brought(n - 1);
  });
  addEventListener('resize', fit);
  addEventListener('pagehide', save);
  if (document.fonts) { document.fonts.ready.then(fit); document.fonts.addEventListener('loadingdone', fit); } // big words fit again once the real letters arrive

  /* ================= Go ================= */
  FX.init();
  if (S.view === 'shout') S.view = 'rules';
  const asked = location.hash.slice(1); // index.html#race opens the duck race, once: a reload carries on where you were
  if (Object.hasOwn(BOX.TOOLS, asked)) {
    history.replaceState(null, '', location.href.split('#')[0]);
    if (S.timer || S.g) { hold(); past.push(JSON.stringify(S)); } // whatever was running can still be brought back with U
    BOX.open(asked);
  } else if (S.timer) { S.timer.end = null; if (BOX.stopsInPlace()) ui.held = true; else ui.paused = true; } // reloaded mid-turn: wait for the host
  render();
})();
