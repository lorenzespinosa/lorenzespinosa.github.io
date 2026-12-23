/* Pure rules: no DOM, no timers, so they can be tested with `node --test`. */
(function (root) {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rand = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---- Bingo (75-ball) ---- */
  const LETTERS = ['B', 'I', 'N', 'G', 'O'];
  const letterOf = (n) => LETTERS[Math.floor((n - 1) / 15)];
  const MAX_CARD = 9999;

  /* Card 12 is always the same card, on any laptop, so printed cards can be reused. */
  function bingoCard(no) {
    const rand = rng(Math.imul(no, 2654435761) ^ 0x4f4954);
    const cols = LETTERS.map((_, c) => {
      const pool = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1);
      return shuffle(pool, rand).slice(0, 5);
    });
    const cells = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) cells.push(r === 2 && c === 2 ? 0 : cols[c][r]);
    return cells; // 25 numbers, row by row. 0 is the free space.
  }

  const row = (r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c);
  const col = (c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c);
  const D1 = [0, 6, 12, 18, 24], D2 = [4, 8, 12, 16, 20];
  const PATTERNS = {
    line: { label: 'Any line', hint: 'across, down or diagonal', sets: [...[0, 1, 2, 3, 4].map(row), ...[0, 1, 2, 3, 4].map(col), D1, D2] },
    corners: { label: 'Four corners', hint: 'all four corner numbers', sets: [[0, 4, 20, 24]] },
    x: { label: 'Big X', hint: 'both diagonals', sets: [[...new Set([...D1, ...D2])]] },
    blackout: { label: 'Blackout', hint: 'every number on the card', sets: [Array.from({ length: 25 }, (_, i) => i)] },
  };

  function checkCard(no, called, pattern) {
    const cells = bingoCard(no);
    const hit = new Set(called);
    const marked = cells.map((n) => n === 0 || hit.has(n));
    let best = null;
    for (const set of PATTERNS[pattern].sets) {
      const missing = set.filter((i) => !marked[i]);
      if (!best || missing.length < best.missing.length) best = { set, missing };
    }
    return { cells, marked, win: best.missing.length === 0, set: best.set, need: best.missing.map((i) => cells[i]) };
  }

  /* ---- Bingo with cards from somewhere else ---- */
  const MAX_ITEMS = 100, MIN_ITEMS = 9;
  const KINDS = {
    ours: { label: 'Printed here', balls: 75, rules: ['line', 'corners', 'x', 'blackout'] },
    75: { label: 'Bought: 1 to 75', balls: 75, rules: ['line', 'corners', 'x', 'blackout', 'shape'] },
    90: { label: 'Bought: 1 to 90', balls: 90, rules: ['one', 'two', 'full', 'shape'] },
    list: { label: 'Bought: pictures', balls: 0, rules: ['line', 'corners', 'blackout', 'shape'] },
  };
  /* least = the fewest called numbers a winner can have, counting a free space. */
  const RULES = {
    line: { ...PATTERNS.line, least: 4 }, corners: { ...PATTERNS.corners, least: 4 }, x: { ...PATTERNS.x, least: 8 }, blackout: { ...PATTERNS.blackout, least: 24 },
    one: { label: 'One line', hint: 'all five numbers in one row', least: 5 }, two: { label: 'Two lines', hint: 'two full rows on one ticket', least: 10 }, full: { label: 'Full house', hint: 'all 15 numbers on one ticket', least: 15 },
    shape: { label: 'Shape on the card', hint: 'the shape shown on your cards', least: 1 },
  };
  const kindOf = (o) => (KINDS[o.cards] ? o.cards : 'ours');
  const ruleOf = (o) => (KINDS[kindOf(o)].rules.includes(o.pattern) ? o.pattern : KINDS[kindOf(o)].rules[0]);
  function bingoItems(text, max = MAX_ITEMS) {
    const seen = new Set();
    return String(text || '').split('\n').map((x) => x.trim().slice(0, 40)).filter((x) => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, max);
  }
  const ballName = (kind, n, items) => (kind === 'list' ? items[n - 1] : kind === '90' ? String(n) : `${letterOf(n)} ${n}`);

  /* The host types what the player reads out: "B7, 22 G-52". A letter in front must match its number. */
  function readBack(kind, text, called) {
    const max = KINDS[kind].balls, hit = new Set(called), seen = new Set(), out = [];
    for (const [, l = '', d] of String(text).toUpperCase().matchAll(/(?:\b([BINGO])[\s-]*)?(\d+)/g)) {
      const n = Number(d), real = n >= 1 && n <= max && (!l || kind === '90' || letterOf(n) === l), name = real ? ballName(kind, n) : `${l} ${d}`.trim();
      if (seen.has(name)) continue;
      seen.add(name);
      out.push({ n, name, real, called: real && hit.has(n) });
    }
    return out;
  }
  function judge(read, rule) {
    const least = RULES[rule].least;
    return { read, least, short: read.length < least, win: read.length >= least && read.every((x) => x.called) };
  }

  /* ---- Word picking without repeats ---- */
  function pick(pool, used, keyOf = (x) => x, rand = Math.random) {
    if (!pool.length) return null;
    let fresh = pool.filter((x) => !used.includes(keyOf(x)));
    let reset = false;
    if (!fresh.length) {
      reset = true;
      const last = used[used.length - 1];
      fresh = pool.length > 1 ? pool.filter((x) => keyOf(x) !== last) : pool;
    }
    return { item: fresh[Math.floor(rand() * fresh.length)], reset };
  }

  /* ---- Game Night Builder ---- */
  const GAMES = ['song', 'bingo', 'bring', 'ynm', 'act', 'hot', 'reveal', 'quiz', 'likely', 'that'];
  const guessing = (o, teams) => o.rounds * teams * (o.secs / 60 + 0.6) + 1;
  const MINUTES = {
    song: (o, teams) => o.rounds * teams * 0.55 + 1,
    ynm: guessing,
    act: guessing,
    bring: (o) => o.rounds * 1.1 + 1,
    bingo: (o) => ({ line: 10, corners: 12, x: 18, blackout: 28 }[o.pattern]),
    hot: (o, teams) => (teams * o.lives - 1) * 0.8 + 1,
    reveal: (o) => o.rounds * 0.8 + 1,
    quiz: (o) => o.rounds * 0.7 + 1,
    likely: (o) => o.rounds * 0.5 + 1,
    that: () => 6,
  };
  const estimate = (game, opts, teams) => Math.max(1, Math.round(MINUTES[game](opts, teams)));

  const CROWD = 20, ENOUGH_TO_POINT = 6;
  /* Which games suit which room, the best ones first. */
  const SUITS = {
    friends: ['bring', 'song', 'likely', 'act', 'quiz', 'hot', 'reveal', 'bingo', 'ynm', 'that'],
    crowd: ['that', 'quiz', 'bingo', 'song', 'bring', 'likely', 'reveal', 'act'],
    kids: ['act', 'bring', 'reveal', 'hot', 'quiz', 'bingo', 'song', 'ynm', 'that'],
  };
  const RUNNING = ['that', 'bring', 'song', 'likely', 'reveal', 'hot', 'bingo', 'quiz', 'ynm', 'act']; // up on your feet first, a tense finish last
  const HOW_MANY = [[20, 2], [30, 3], [45, 4], [60, 5], [90, 6], [Infinity, 8]];
  const WHY = {
    bring: 'Gets everyone moving and laughing first', song: 'Loud, quick, and nobody can stay shy', bingo: 'A sit-down breather, good with food', ynm: 'A tense finish that can flip the scores',
    act: 'The whole room acts at once, so nobody just watches', hot: 'Quick answers and a big scare', reveal: 'A calm one that everybody can shout at', quiz: 'Everyone answers at the same time',
    likely: 'Warms up the room and gets people talking', that: 'Everyone stands up and picks a side',
  };
  const CROWD_WHY = { song: 'Everyone can sing along, even in a big group', bingo: 'Works for any crowd size', bring: 'One runner per team, and everyone else shouts' };

  function buildNight({ people, minutes, teams, move, kids }) {
    const budget = minutes * 0.9; // leave air for snacks and arguing
    const ways = {
      bring: [5, 8, 10, 12, 15].map((rounds) => ({ rounds })),
      song: [2, 3, 4, 5, 6, 8].map((rounds) => ({ rounds, secs: kids ? 15 : 10 })),
      ynm: [1, 2, 3].map((rounds) => ({ rounds, secs: 90 })),
      act: [1, 2, 3].map((rounds) => ({ rounds, secs: 60 })),
      bingo: ['line', 'x', 'blackout'].map((pattern) => ({ pattern })),
      hot: [1, 2, 3].map((lives) => ({ lives })),
      reveal: [5, 8, 10, 12].map((rounds) => ({ rounds })),
      quiz: [5, 8, 10, 15, 20].map((rounds) => ({ rounds })),
      likely: [5, 8, 10, 12].map((rounds) => ({ rounds })),
      that: [{}],
    };
    const crowd = people > CROWD, few = people < ENOUGH_TO_POINT;
    const fits = (g) => (move || !['bring', 'that'].includes(g)) && !(few && ['likely', 'that'].includes(g)) && !(crowd && ['hot', 'ynm'].includes(g));
    const wanted = SUITS[kids ? 'kids' : crowd ? 'crowd' : 'friends'].filter(fits).slice(0, HOW_MANY.find(([up]) => minutes <= up)[1]);
    const cost = (g, i) => estimate(g, ways[g][i], teams);
    const total = (gs, lv) => gs.reduce((n, g) => n + cost(g, lv[g] || 0), 0);
    while (wanted.length > 1 && total(wanted, {}) > budget) wanted.pop();
    const order = RUNNING.filter((g) => wanted.includes(g));
    const level = {};
    for (let grew = true; grew; ) {
      grew = false;
      for (const g of order) {
        const next = (level[g] || 0) + 1;
        if (next < ways[g].length && total(order, { ...level, [g]: next }) <= budget) { level[g] = next; grew = true; }
      }
    }
    const why = crowd ? { ...WHY, ...CROWD_WHY } : WHY;
    const lineup = order.map((game) => ({ game, opts: ways[game][level[game] || 0], mins: cost(game, level[game] || 0), why: why[game] }));
    let used = lineup.reduce((n, x) => n + x.mins, 0);
    // A long night with few teams runs out of rounds, so bring games back for an encore.
    const again = ['quiz', 'song', 'act', 'bingo', 'reveal', 'quiz', 'song'].filter((g) => order.includes(g));
    for (const game of again) {
      if (used >= budget * 0.75) break;
      let i = ways[game].length - 1;
      while (i > 0 && used + cost(game, i) > budget) i--;
      if (used + cost(game, i) > budget) continue;
      lineup.push({ game, opts: ways[game][i], mins: cost(game, i), why: 'Encore: one more go, with fresh words or cards' });
      used += cost(game, i);
    }
    return { lineup, total: used };
  }

  function rank(teams) {
    const sorted = teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score || a.i - b.i);
    let place = 0;
    sorted.forEach((t, i) => { if (!i || t.score !== sorted[i - 1].score) place = i + 1; t.place = place; });
    return sorted;
  }

  const api = { KINDS, RULES, MIN_ITEMS, MAX_ITEMS, kindOf, ruleOf, bingoItems, ballName, readBack, judge, esc, rng, shuffle, LETTERS, letterOf, MAX_CARD, bingoCard, PATTERNS, checkCard, pick, GAMES, estimate, buildNight, rank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LOGIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
