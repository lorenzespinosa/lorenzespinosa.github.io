/* The people on screen: the list on the setup screen, the score bar, the scores after a game, the champion, and starting over. */
(function (root) {
  'use strict';
  const L = root.LOGIC, R = root.ROSTER, PHOTO = root.PHOTO, esc = L.esc;
  const FACE = 320, KEYED = 10; // keys 1 to 9, then 0
  const SIZES = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64], TINY = 12; // of the tile's letters; TINY is in pixels
  const LONG = 15, RUNNERS_UP = 4, FACES_IN_A_TIE = 4;
  let H = null;
  const connect = (host) => { H = host; };
  const words = () => R.words(H.S.mode);
  const crowd = (n) => (n > R.LIMIT.teams ? 'crowd' : '');

  /* ---- Setup: who is playing ---- */
  function roster() {
    const s = H.S, w = words(), n = s.teams.length, solo = s.mode === 'players';
    const row = (t, i) => `<div class="team" data-row="${i}" style="--c:${t.color}">
      <button class="facebtn" data-a="photo" data-v="${i}" aria-label="${PHOTO.has(t) ? 'Change' : 'Add'} the picture of ${esc(t.name)}" title="${PHOTO.has(t) ? 'Change the picture' : 'Add a picture'}">${PHOTO.face(t)}<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg></i></button>
      <input type="text" id="team${i}" data-team="${i}" maxlength="${R.NAME_MAX}" class="${t.name.length > LONG ? 'long' : ''}" value="${esc(t.name)}" aria-label="Name of ${w.one} ${i + 1}" autocomplete="off">
      <button class="swatch" style="background:${t.color}" data-a="color" data-v="${i}" aria-label="Change the color of ${esc(t.name)}" title="Change color"></button>
      <button class="del" data-a="delteam" data-v="${i}" aria-label="Remove ${esc(t.name)}" ${n <= R.LEAST ? 'disabled' : ''}>×</button></div>`;
    return `<div class="sheet roster ${crowd(n)} ${n > 4 ? 'many' : ''}"><div class="chips mode" role="group" aria-label="Teams or players">${H.chip('mode', 'teams', 'Teams', !solo)}${H.chip('mode', 'players', 'Players', solo)}<span class="hint">${solo ? 'Everyone plays for themselves.' : 'A team’s picture can be a group photo.'}</span></div>
      <div class="people-list">${s.teams.map(row).join('')}</div>
      ${n < R.LIMIT[s.mode] ? `<div>${H.btn('addteam', w.add, { c: 'flat' })}</div>` : `<span class="hint">${w.full}</span>`}</div>`;
  }
  function photo(i, file) {
    const t = H.S.teams[i];
    if (!t) return;
    const put = (pic) => H.act(() => { H.S.teams = H.S.teams.map((x, k) => (k === i ? { ...x, pic } : x)); });
    PHOTO.start({ title: `Picture for ${esc(t.name.trim() || `${words().one} ${i + 1}`)}`, has: PHOTO.has(t), size: FACE, save: put, remove: () => put(null) }, file);
  }

  /* ---- The score bar ---- */
  function bar({ active, picking, out, marked }) {
    const all = H.S.teams, faces = all.some(PHOTO.has);
    return all.map((t, i) => {
      const can = !!picking && picking.includes(i), key = can && i < KEYED ? `<kbd>${(i + 1) % KEYED}</kbd>` : '', state = `${i === active ? 'up' : ''} ${out.includes(i) ? 'out' : ''} ${marked.includes(i) ? 'got-it' : ''}`;
      const does = can ? `data-a="pick" data-v="${i}" title="${esc(t.name)}" ${marked.length ? `aria-pressed="${marked.includes(i)}"` : ''}` : picking ? 'disabled' : 'data-a="scores" title="Fix the scores (S)"';
      return `<button class="score ${state}" style="--c:${t.color}" ${does}>${key}${faces ? PHOTO.face(t) : ''}<span class="name">${esc(t.name)}${out.includes(i) ? ' <small>out</small>' : ''}</span><b>${t.score}</b></button>`;
    }).join('');
  }
  /* Each name takes the biggest size at which every word stays whole. */
  function fitNames() {
    document.querySelectorAll('#bar .name').forEach((el) => {
      el.classList.remove('split');
      const fits = SIZES.some((k) => {
        el.style.fontSize = `max(${TINY}px, ${k}em)`;
        return el.scrollWidth <= el.clientWidth && el.offsetHeight <= el.parentElement.clientHeight && el.scrollHeight <= el.offsetHeight + 4;
      });
      if (!fits) el.classList.add('split');
    });
  }
  const barClass = (active) => { const n = H.S.teams.length; return `${active >= 0 ? 'turns' : ''} ${n > R.LIMIT.teams ? 'crowd' : n > 4 ? 'many' : ''} ${H.S.teams.some(PHOTO.has) ? 'faces' : ''}`; };

  /* ---- After a game, and the champion ---- */
  function results(title, more) {
    const r = L.rank(H.S.teams), faces = r.some(PHOTO.has), n = r.length;
    const row = (t, i) => {
      const was = H.S.before[t.i] || 0, d = t.score - was;
      return `<li class="${t.place === 1 ? 'first' : ''}" style="--c:${t.color};--i:${i}"><b>${t.place}</b>${faces ? PHOTO.face(t) : ''}<span>${esc(t.name)}</span>${d ? `<em>${d > 0 ? '+' : ''}${d}</em>` : ''}<strong data-from="${was}" data-i="${i}">${t.score}</strong></li>`;
    };
    return `<div class="play"><div class="top"><h1>${title}</h1>${H.sys()}</div>
      <ol class="ranks ${crowd(n)} ${faces ? 'faces' : ''}" style="--last:${n - 1};--rows:${Math.ceil(n / 2)};--step:${revealMs(n)}ms">${r.map(row).join('')}</ol>
      <div class="ctl">${H.btn('undo', 'Undo', { k: 'U' })}${H.btn('next', more, { k: 'Space', c: 'go' })}</div></div>`;
  }
  const revealMs = (n) => (n > R.LIMIT.teams ? 170 : 350);
  function winner() {
    const r = L.rank(H.S.teams), top = r.filter((t) => t.place === 1), rest = r.filter((t) => t.place > 1).slice(0, crowd(r.length) ? RUNNERS_UP : undefined), faces = r.some(PHOTO.has);
    const named = top.length > 1 && top.length <= FACES_IN_A_TIE && top.some(PHOTO.has); // each name under its own picture
    const stars = top.some(PHOTO.has) ? `<div class="podium ${top.length > FACES_IN_A_TIE ? 'all' : `n${top.length}`}" style="--n:${top.length}">${top.map((t) => `<div style="--c:${t.color}">${PHOTO.face(t)}${named ? `<b>${esc(t.name)}</b>` : ''}</div>`).join('')}${root.ART.picture('trophy', H.S.xmas)}</div>` : root.ART.picture('trophy', H.S.xmas);
    return `<div class="winner ${crowd(r.length)} ${named ? 'named' : ''}">${stars}
      <p class="say">${top.length > 1 ? `It’s a tie on ${top[0].score} points!` : `Tonight’s champion${H.S.mode === 'players' ? '' : 's'}, with ${top[0].score} points`}</p>
      ${named ? '' : `<div class="wordbox"><div class="word fit">${top.map((t) => esc(t.name)).join(' & ')}</div></div>`}
      <div class="rest">${rest.map((t) => `<span style="--c:${t.color}">${faces ? PHOTO.face(t) : ''}${esc(t.name)} ${t.score}</span>`).join('')}</div>
      <div class="row">${H.btn('confetti', 'More confetti')}${H.btn('next', 'Keep playing', { k: 'Space', c: 'go' })}${H.btn('ask', 'Reset', { v: 'reset' })}</div></div>`;
  }

  /* ---- Pop-ups ---- */
  const scores = () => `<h2>Fix the scores</h2><div class="adjs ${crowd(H.S.teams.length)}">${H.S.teams.map((t, i) => `<div class="adj" style="--c:${t.color}"><span>${esc(t.name)}</span><div class="step"><button data-a="adj" data-v="${i},-5" aria-label="Take 5 from ${esc(t.name)}">−</button><output>${t.score}</output><button data-a="adj" data-v="${i},5" aria-label="Give 5 to ${esc(t.name)}">+</button></div></div>`).join('')}</div><div class="row">${H.btn('close', 'Done', { c: 'go' })}</div>`;
  const reset = () => `<h2>Reset the game?</h2>
    <button class="choice" data-a="newround"><b>New round</b><span>Scores, lineup and used words go back to zero. Names, pictures and your own words stay.</span></button>
    <button class="choice gone" data-a="ask" data-v="wipe"><b>Wipe everything</b><span>Like the very first time. Names, pictures and your own words are deleted too.</span></button>
    <div class="row">${H.btn('close', 'Cancel')}</div>`;
  const wipe = () => {
    const own = [...H.S.teams, ...H.S.bench].filter((t) => t.pic).length + H.S.snaps.length;
    return `<h2>Delete everything?</h2><p>All names, scores${own ? `, ${own} ${own === 1 ? 'picture' : 'pictures'}` : ''} and your own words will be gone. This can’t be undone.</p>
      <div class="row">${H.btn('close', 'No, keep it')}${H.btn('wipe', 'Yes, delete it all', { c: 'danger' })}</div>`;
  };

  const actions = {
    mode: (v) => { if (v !== H.S.mode) H.act(() => { const s = R.swap({ ...H.S, teams: R.clean(H.S.teams, H.S.mode) }); H.S.mode = s.mode; H.S.teams = s.teams; H.S.bench = s.bench; }); },
    photo: (v) => photo(+v),
    color: (v) => H.act(() => { H.S.teams = R.recolor(H.S.teams, +v); }),
    addteam: () => {
      H.act(() => { H.S.teams = R.add(H.S.teams, H.S.mode); });
      const last = document.getElementById(`team${H.S.teams.length - 1}`);
      if (H.S.mode === 'players' && last) { last.focus(); last.select(); } // typing twelve names should be quick
    },
    delteam: (v) => H.act(() => { H.S.teams = H.S.teams.filter((_, i) => i !== +v); }),
  };
  /* Enter in a name goes to the next one, and in Players adds one more at the end. */
  function enter(i) {
    const nextBox = document.getElementById(`team${i + 1}`);
    if (nextBox) { nextBox.focus(); nextBox.select(); } else if (H.S.mode === 'players' && H.S.teams.length < R.LIMIT.players) actions.addteam(); else document.activeElement.blur();
  }
  root.BOARD = { connect, words, roster, photo, bar, fitNames, barClass, results, revealMs, winner, scores, reset, wipe, actions, enter, KEYED };
})(window);
