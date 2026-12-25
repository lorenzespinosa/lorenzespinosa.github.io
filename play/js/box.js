/* The Party Box: races, pickers, chance games and timers. This file holds what they share; each tool lives in box-*.js. */
(function (root) {
  'use strict';
  const L = root.LOGIC, B = root.BOXLOGIC, ART = root.ART, FX = root.FX, esc = L.esc;
  const TOOLS = {}, PALETTE = ['#ff7468', '#62b6ff', '#ffd84a', '#5fe08c', '#c09bff', '#ffa64d'];
  const ORDER = ['race', 'color', 'redlight', 'rps', 'pairs', 'balloon', 'ten', 'dice', 'coin', 'cups', 'cards', 'ask', 'order', 'gifts', 'wheel', 'lights', 'number', 'groups', 'countdown', 'calm', 'speech', 'exam', 'stopwatch', 'clock', 'days'];
  const AWARD = 10, VIEWS = ['box', 'toolset', 'tool'];
  const calmMotion = root.matchMedia('(prefers-reduced-motion: reduce)');
  let H = null; // what app.js lends us: the state, undo, the clock and the button helpers
  let raf = 0;

  const fresh = () => ({ tool: null, src: 'teams', names: '', count: 12, opts: {}, run: null });
  const state = () => H.S.box;
  const tool = () => TOOLS[state().tool];
  const opts = (id = state().tool) => ({ ...TOOLS[id].opts, ...state().opts[id] });
  const run = () => state().run;
  const setRun = (patch) => { state().run = { ...state().run, ...patch }; };

  /* ---- Who is in it: the teams, a typed list, or numbers ---- */
  function people() {
    const s = state();
    if (s.src === 'teams') return H.S.teams.map((t, i) => ({ name: t.name, color: t.color, team: i }));
    const list = s.src === 'names' ? B.names(s.names) : Array.from({ length: s.count }, (_, i) => String(i + 1));
    return list.map((name, i) => ({ name, color: PALETTE[i % PALETTE.length] }));
  }
  /* The people still in, after winners were taken out. */
  const still = () => { const out = (run() && run().out) || []; return people().map((p, id) => ({ ...p, id })).filter((p) => !out.includes(p.id)); };

  /* ---- Moves ---- */
  const open = (id) => H.change(() => {
    clear();
    Object.assign(state(), { tool: id, run: null });
    H.S.view = TOOLS[id].direct ? 'tool' : 'toolset';
    if (TOOLS[id].direct) state().run = TOOLS[id].start(opts(id));
  });
  const clear = () => { H.S.timer = null; H.S.g = null; H.S.cur = null; };
  function begin(anew) {
    if (tool().held && tool().held() && !anew) return tool().carryOn();
    const t = tool(), n = t.people ? people().length : 0;
    if (t.people && n < 2) return H.toast(state().src === 'names' ? 'Type at least two names, one per line' : 'Pick at least two');
    const problem = t.check && t.check(opts());
    if (problem) return H.toast(problem);
    H.act(() => { clear(); H.S.view = 'tool'; state().run = null; state().run = t.start(opts()); });
  }
  const menu = () => H.change(() => { clear(); H.S.view = 'box'; state().run = null; });
  function back() { // leaving a tool is a host move, so U brings back a timer closed by mistake
    const move = H.S.view === 'tool' ? H.act : H.change;
    if (H.S.timer || (H.S.view === 'tool' && tool().keeps && tool().keeps(run()))) H.toast('Closed. Press U to get it back.');
    if (H.S.view === 'box') return H.change(() => { clear(); H.S.view = 'hub'; });
    if (H.S.view === 'tool' && !tool().direct) return move(() => { clear(); H.S.view = 'toolset'; state().run = null; });
    move(() => { clear(); H.S.view = 'box'; state().run = null; });
  }
  /* Undo stays inside the tool that is open, and never takes back typed names or settings. */
  const canUndo = (old) => !!old.box && VIEWS.includes(old.view) && old.box.tool === state().tool && !(!old.box.run && run() && tool().keeps && tool().keeps(run()));
  const keep = (old) => ({ ...old, box: { ...old.box, names: state().names, src: state().src, count: state().count, opts: state().opts } });
  function next() {
    if (H.S.view === 'toolset') return begin();
    if (H.S.view === 'tool' && tool().next) tool().next(run(), opts());
  }
  function award() {
    const w = run().winner;
    if (!w || w.team === undefined || run().awarded || !H.S.teams[w.team]) return;
    H.act(() => { H.S.teams[w.team].score += AWARD; setRun({ awarded: true }); FX.play('good'); });
    H.toast(`+${AWARD} ${w.name}`);
  }
  /* Every button here is data-a="bx" with "command:rest". */
  function command(v) {
    const [cmd, key, ...rest] = v.split(':'), value = rest.join(':');
    const setOpt = (k, x) => { state().opts = { ...state().opts, [state().tool]: { ...state().opts[state().tool], [k]: x } }; };
    if (cmd === 'menu') menu();
    else if (cmd === 'back') back();
    else if (cmd === 'open') open(key);
    else if (cmd === 'src') H.change(() => { state().src = key; });
    else if (cmd === 'count') H.change(() => { state().count = Math.min(B.MAX_NAMES, Math.max(2, state().count + Number(key))); });
    else if (cmd === 'set') H.change(() => setOpt(key, JSON.parse(value)));
    else if (cmd === 'step') H.change(() => { const [lo, hi] = tool().limits[key]; setOpt(key, Math.min(hi, Math.max(lo, opts()[key] + Number(value)))); });
    else if (cmd === 'award') award();
    else if (cmd === 'begin') begin(true);
    else if (tool().does && tool().does[cmd]) tool().does[cmd](run(), opts(), key);
  }
  function input(el) {
    const k = el.dataset.box;
    if (H.S.view === 'tool') { tool().typed(run(), el); return H.save(); }
    if (k === 'names') {
      state().names = el.value;
      const n = B.names(el.value).length, out = document.querySelector('#namecount');
      if (out) out.textContent = countLine(n);
      if (tool().lineup) document.querySelector('#lineup').innerHTML = tool().lineup(people(), opts());
    } else state().opts = { ...state().opts, [state().tool]: { ...state().opts[state().tool], [k]: el.type === 'number' ? Math.round(Number(el.value)) || 0 : el.value.slice(0, 60) } };
    H.save();
  }
  function key(k) { // true = handled
    if (k === 'escape') { back(); return true; }
    if (H.S.view === 'box' && k.startsWith('arrow')) { walk(k); return true; }
    return H.S.view === 'tool' && !!tool().key && !!tool().key(k, run(), opts());
  }
  function walk(k) { // arrow keys move around the menu
    const all = [...document.querySelectorAll('.tool')], at = all.indexOf(document.activeElement);
    if (at < 0) return all[0].focus();
    const me = all[at].getBoundingClientRect(), side = k === 'arrowleft' || k === 'arrowright', sign = k === 'arrowright' || k === 'arrowdown' ? 1 : -1;
    if (side) return all[(at + sign + all.length) % all.length].focus();
    const near = all.map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => (r.top - me.top) * sign > 5)
      .sort((a, b) => Math.abs(a.r.top - me.top) - Math.abs(b.r.top - me.top) || Math.abs(a.r.left - me.left) - Math.abs(b.r.left - me.left))[0];
    if (near) near.el.focus();
  }

  /* ---- Screens ---- */
  const bx = (v, label, o = {}) => H.btn('bx', label, { ...o, v });
  const chips = (k, list) => `<div class="chips">${list.map(([v, label]) => H.chip('bx', `set:${k}:${JSON.stringify(v)}`, label, opts()[k] === v)).join('')}</div>`;
  const stepper = (cmd, val, label, by = 1) => `<div class="step" role="group" aria-label="${label}"><button data-a="bx" data-v="${cmd}:-${by}" aria-label="Fewer">−</button><output>${val}</output><button data-a="bx" data-v="${cmd}:${by}" aria-label="More">+</button></div>`;
  const step = (k, label, by = 1, show = (x) => x) => stepper(`step:${k}`, show(opts()[k]), label, by);
  const field = (label, body, hint = '') => `<div class="field"><b>${label}</b>${body}${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  const countLine = (n) => (n ? `${n} ${n === 1 ? 'name' : 'names'}${n >= B.MAX_NAMES ? ', the most that fit' : ''}` : 'One name per line. They stay on this computer.');
  function peoplePicker() {
    const s = state(), who = tool().people;
    const body = s.src === 'names' ? `<textarea id="boxnames" data-box="names" aria-label="Names, one per line" placeholder="Ana&#10;Ben&#10;Carmen">${esc(s.names)}</textarea><span class="hint" id="namecount">${countLine(B.names(s.names).length)}</span>`
      : s.src === 'count' ? field('How many?', stepper('count', s.count, 'How many') + `<div class="chips">${[10, 25, 50, 100].map((n) => H.chip('bx', `count:${n - s.count}`, n, s.count === n)).join('')}</div>`)
         : `${tool().lineup ? '' : `<div class="crew">${H.S.teams.map(H.who).join('')}</div>`}<span class="hint">All ${H.S.teams.length} are in. Change them from ${root.ROSTER.words(H.S.mode).Many} on the game menu.</span>`;
    return `<div class="sheet people"><h2>${who}</h2><div class="chips">${[['teams', root.ROSTER.words(H.S.mode).ours], ['names', 'A list of names'], ['count', 'Numbers']].map(([v, l]) => H.chip('bx', `src:${v}`, l, s.src === v)).join('')}</div>${body}${tool().lineup ? `<div class="lineup" id="lineup">${tool().lineup(people(), opts())}</div>` : ''}</div>`;
  }
  const icons = (inner = '') => `<div class="icons">${inner}${H.sys()}</div>`;
  const backIcon = (label) => `<button class="icon" data-a="bx" data-v="back" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>`;
  const V = {
    box: () => `<div class="hub boxmenu"><div class="top"><h1>Party Box</h1><div class="row">${bx('back', 'Back to the games')}${icons()}</div></div>
      <div class="tools">${ORDER.map((id) => `<button class="tool id-${id}" data-game="${tone(id)}" data-a="bx" data-v="open:${id}"><span><b>${TOOLS[id].name}</b>${TOOLS[id].line}</span>${ART.picture(id)}</button>`).join('')}</div></div>`,
    toolset: () => {
      const t = tool();
      return `<div class="page toolset"><div class="top"><h1>${t.name}</h1><div class="icons">${backIcon('Back to the Party Box')}</div></div>
      <div class="two ${t.people ? '' : 'solo'}">${t.people ? peoplePicker() : `<div class="poster">${ART.picture(state().tool)}<p class="say">${t.about}</p></div>`}<div class="sheet"><h2>Set it up</h2>${t.setup(opts())}</div></div>
      <div class="ctl">${t.held && t.held() ? bx('begin', 'Start a new one') + H.btn('next', t.held(), { k: 'Space', c: 'go' }) : H.btn('next', t.go || 'Start', { k: 'Space', c: 'go' })}</div></div>`;
    },
    tool: () => {
      const t = tool(), p = t.play(run(), opts());
      return `<div class="play tool-play t-${state().tool} p-${run().phase || 'on'}"><div class="top"><h1 id="tooltitle">${p.title || t.name}</h1>${icons(H.icon('undo', 'undo', 'Undo (U)') + (H.S.timer && !t.inPlace ? H.icon('pause', 'pause', 'Pause (P)') : '') + `<button class="icon wide" data-a="bx" data-v="back">Back</button>`)}</div><div class="mid">${p.mid}${H.held && H.S.timer ? '<div class="held">Clock stopped. Press P to start it again.</div>' : ''}</div><div class="ctl">${p.ctl || ''}</div></div>`;
    },
  };
  const tone = (id = state().tool) => { const t = TOOLS[id].tone; return typeof t === 'function' ? t(opts(id), H.S.xmas) : t; };
  const jersey = (p) => `<div class="wordbox"><div class="word fit jersey" style="--c:${p.color}">${esc(p.name)}</div></div>`;
  const awardButton = () => { const w = run().winner; return w && w.team !== undefined && !run().awarded ? bx('award', `Give them ${AWARD} points`) : ''; };

  /* ---- Moving parts. A tool draws from the shared clock, so pause, undo and a reload just work. ---- */
  function loop() {
    raf = 0;
    if (H.S.view !== 'tool' || !tool().draw || !run()) return;
    const t = H.S.timer, left = t ? (t.end ? Math.max(0, t.end - Date.now()) : t.left) : 0;
    tool().draw(document.querySelector('.tool-play'), run(), t ? 1 - left / t.dur : 1, left);
    raf = requestAnimationFrame(loop);
  }
  function mount() {
    delete document.body.dataset.light;
    if (H.S.view !== 'tool') return;
    if (tool().mount) tool().mount(document.querySelector('.tool-play'), run(), opts());
    cancelAnimationFrame(raf);
    loop();
  }
  /* Bulbs: the clock on timed tools, an idle chase on quick ones. */
  const bulbs = (timer) => (tool().bulbs ? tool().bulbs(run(), timer) : timer && tool().timed ? timer.left / timer.dur : null);
  const second = (s) => { if (tool().ticks) { if (s <= 3) FX.play('tock'); else if (s <= 10) FX.play('tick'); } };
  const timeUp = () => { tool().ends(run(), opts()); H.save(); H.render(); };
  /* Timers stop in place. Everything else hides behind the usual Paused screen. */
  const stopsInPlace = () => H.S.view === 'tool' && !!tool().inPlace;
  const pauses = () => !!(tool().pause && tool().pause(run()));

  /* Quick tools get the guessing tune, and a tool may pick its own (null is silence). Timers and clocks stay quiet. A winner always gets the party tune. */
  function tune() {
    if (run() && run().phase === 'done' && run().winner) return H.S.xmas ? 'sleigh' : 'lobby';
    const own = tool().tune && run() ? tool().tune(run()) : undefined;
    return own !== undefined ? own : quiet() ? null : 'think';
  }
  const quiet = () => (tool().inPlace || ['stopwatch', 'clock', 'days'].includes(state().tool));

  const digits = (text) => [...text].map((c) => (/\d/.test(c) ? `<i>${c}</i>` : `<u>${c}</u>`)).join('');
  function show(el, html) { if (el && el.dataset.now !== html) { el.dataset.now = html; el.innerHTML = html; } }

  root.BOX = {
    TOOLS, VIEWS, fresh, canUndo, keep, connect: (host) => { H = host; }, open, menu, back, next, command, input, key, views: V, tone, mount, tune, bulbs, second, timeUp, stopsInPlace, pauses,
    hold: () => (H.S.view === 'tool' && tool().hold) || null, // a next button that can be held
    rings: () => H.S.view === 'tool' && !!(tool().rings && tool().rings(run())),
    screenKey: () => [state().tool, run() && run().phase, run() && run().n].join('|'),
    kit: { get H() { return H; }, L, B, ART, FX, esc, PALETTE, people, still, run, setRun, opts, bx, chips, step, field, jersey, awardButton, digits, show, calmMotion, xmas: () => H.S.xmas },
  };
})(window);
