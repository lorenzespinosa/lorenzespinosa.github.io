/* Who is playing: teams or single players. Both lists are kept, and only one is on the scoreboard. */
(function (root) {
  'use strict';
  const COLORS = [
    ['Red', '#ff7468'], ['Blue', '#62b6ff'], ['Yellow', '#ffd84a'], ['Green', '#5fe08c'], ['Purple', '#c09bff'], ['Orange', '#ffa64d'],
    ['Pink', '#ff9edb'], ['Teal', '#35d3cd'], ['Lime', '#c3ea3f'], ['Sand', '#dcb88e'], ['Silver', '#cfd6e2'], ['Lilac', '#95a3ff'],
  ];
  const HEXES = COLORS.map((c) => c[1]);
  const LIMIT = { teams: 6, players: 12 }, LEAST = 2, NAME_MAX = 24, SNAPS_MAX = 40;
  const PIC = /^p[a-z0-9-]+$/;

  const WORDS = {
    teams: { one: 'team', Many: 'Teams', ours: 'Our teams', next: 'Next team', per: 'Turns per team', add: '+ Add a team', full: 'Six teams is the most that fits on the scoreboard.' },
    players: { one: 'player', Many: 'Players', ours: 'Our players', next: 'Next player', per: 'Turns per player', add: '+ Add a player', full: 'Twelve players is the most that fits on the scoreboard.' },
  };
  const other = (mode) => (mode === 'players' ? 'teams' : 'players');
  const words = (mode) => WORDS[mode];

  const colorName = (hex) => (COLORS.find((c) => c[1] === hex) || ['Team'])[0];
  const autoName = (list, color, mode) => {
    if (mode === 'teams') return `${colorName(color)} Team`;
    let n = list.length + 1;
    while (list.some((t) => t.name === `Player ${n}`)) n++;
    return `Player ${n}`;
  };
  function add(list, mode) {
    if (list.length >= LIMIT[mode]) return list;
    const color = HEXES.find((c) => !list.some((t) => t.color === c));
    return [...list, { name: autoName(list, color, mode), color, score: 0, pic: null }];
  }
  const starters = (mode) => add(add([], mode), mode);

  /* Saves can be old or damaged, so everything read back is checked. */
  const entry = (t, i) => ({
    name: String(t.name === undefined ? '' : t.name), color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : HEXES[i % HEXES.length],
    score: Number.isFinite(t.score) ? t.score : 0, pic: PIC.test(t.pic) ? t.pic : null,
  });
  const list = (x, mode) => (Array.isArray(x) && x.length >= LEAST && x.every((t) => t && typeof t === 'object') ? x.slice(0, LIMIT[mode]).map(entry) : starters(mode));
  function tidy(s) {
    const mode = s.mode === 'players' ? 'players' : 'teams';
    return { ...s, mode, teams: list(s.teams, mode), bench: list(s.bench, other(mode)), snaps: snaps(s.snaps) };
  }
  /* Your own photos for Slow Reveal, each with what it shows. */
  const snaps = (x) => (Array.isArray(x) ? x : []).filter((p) => p && PIC.test(p.pic)).slice(0, SNAPS_MAX).map((p) => ({ pic: p.pic, r: p.r > 0.2 && p.r < 5 ? p.r : 1, answer: String(p.answer || '').slice(0, 40) }));
  const swap = (s) => ({ ...s, mode: other(s.mode), teams: s.bench, bench: s.teams });

  function recolor(all, i) {
    const t = all[i], taken = (c) => all.some((x) => x !== t && x.color === c), at = HEXES.indexOf(t.color);
    const ring = HEXES.map((_, k) => HEXES[(at + 1 + k) % HEXES.length]).filter((c) => c !== t.color);
    const color = ring.find((c) => !taken(c)) || ring[0];
    return all.map((x, k) => {
      if (k === i) return { ...x, color, name: x.name === `${colorName(t.color)} Team` ? `${colorName(color)} Team` : x.name };
      return x.color === color ? { ...x, color: t.color } : x; // every color is taken: the two trade
    });
  }
  const clean = (all, mode) => all.map((t, i) => ({ ...t, name: t.name.trim().slice(0, NAME_MAX) || `${mode === 'players' ? 'Player' : 'Team'} ${i + 1}` }));

  /* Back to zero, with the same people, pictures and settings. */
  function newRound(s) {
    const zero = (all) => all.map((t) => ({ ...t, score: 0 }));
    return { ...s, teams: zero(s.teams), bench: zero(s.bench), lineup: [], used: Object.fromEntries(Object.keys(s.used).map((k) => [k, []])), before: [], cur: null, g: null, timer: null, view: 'hub' };
  }
  const pics = (...saves) => new Set(saves.flatMap((s) => [...s.matchAll(/"pic":"(p[a-z0-9-]+)"/g)].map((m) => m[1])));

  const api = { COLORS, LIMIT, LEAST, NAME_MAX, SNAPS_MAX, words, add, starters, tidy, swap, recolor, clean, newRound, pics };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ROSTER = api;
})(typeof window !== 'undefined' ? window : globalThis);
