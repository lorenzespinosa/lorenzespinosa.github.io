/* Party Box rules: races, pickers, groups, dates and clocks. No screen code, so it can be tested. */
(function (root) {
  'use strict';
  const L = root.LOGIC || require('./logic.js');
  const MAX_NAMES = 100, NAME_LENGTH = 24, DAY = 86400000;

  const names = (text) => String(text || '').split(/\r?\n/).map((x) => x.trim().slice(0, NAME_LENGTH)).filter(Boolean).slice(0, MAX_NAMES);

  /* ---- Race. The order is drawn first, then every racer gets its own surges on the way there. ---- */
  function race(n, rand = Math.random) {
    const order = L.shuffle(Array.from({ length: n }, (_, i) => i), rand), runs = [];
    order.forEach((who, place) => {
      const a = Array.from({ length: 5 }, () => rand() * 2 - 1), sum = a.reduce((s, x) => s + Math.abs(x), 0) || 1;
      runs[who] = { end: place ? 0.972 - ((n > 12 ? 0.5 : 0.17) * (place - 1)) / Math.max(4, n - 1) : 1, waves: a.map((x) => (x / sum) * 0.9) };
    });
    return { order, runs };
  }
  const at = (run, t) => run.end * (t + run.waves.reduce((s, a, k) => s + (a * Math.sin((k + 1) * Math.PI * t)) / ((k + 1) * Math.PI), 0));

  /* ---- A crowd of more racers than lanes. The view follows the pack, and racers steer around each other. ---- */
  const WIDE = 0.93, CLEAR = 0.84, FILL = 0.25, VIEW = 0.12, START_WIDER = 0.15, AHEAD = 0.05, LOOSEN = 0.8, SOFT = 0.03; // CLEAR: hat tips may touch the racer above
  function crowdSize(n, w, h) {
    const tall = Math.min(h * 0.24, Math.sqrt((FILL * w * h) / (n * WIDE * CLEAR)));
    return { w: tall * WIDE, h: tall };
  }
  /* The start: columns behind the line, so nobody begins on top of anybody. */
  function grid(n, size, w, h) {
    const rows = Math.max(1, Math.floor(h / (size.h * CLEAR))), cols = Math.ceil(n / rows), step = rows > 1 ? (h - size.h) / (rows - (cols > 1 ? 0.5 : 1)) : 0;
    return Array.from({ length: n }, (_, i) => ({ back: Math.min(size.w * 1.02, (w * 0.8) / cols) * Math.floor(i / rows), y: ((i % rows) + (rows > 1 && Math.floor(i / rows) % 2 ? 0.5 : 0)) * step })); // every other column stands in the gaps
  }
  /* Where everybody is on screen, in px. Knots are loosened a little, but the order is always the true one. to(a) places the finish line and signs. */
  function pack(ats, start, p, run) {
    const back = (1 - p) ** 3, low = Math.min(...ats), spread = Math.max(...ats) - low, view = Math.max(VIEW + START_WIDER * back ** 3, spread), deep = Math.max(...start.map((g) => g.back)) * back;
    const from = low - (view - spread) * p; // the pack starts on the left and ends on the right
    const even = LOOSEN * Math.min(1, spread / VIEW) ** 2, seen = ats.map((a) => (a - from) / view);
    const crowdBehind = (u) => seen.reduce((sum, v) => sum + 1 / (1 + Math.exp((v - u) / SOFT)), 0) / seen.length;
    const to = (a) => { const u = (a - from) / view; return deep + (run * (1 - AHEAD) - deep) * ((1 - even) * u + even * crowdBehind(u)); };
    return { to, xs: ats.map((a, i) => to(a) - start[i].back * back) };
  }
  /* The camera runs with the pack. How far the ground has gone by after t seconds, in screen widths: away from the blocks, a steady sprint, faster in the last stretch. */
  const SPRINT = 0.9, KICK = 0.4, AWAY = 0.7; // screen widths a second, how much faster the last stretch is, seconds to get up to speed
  const lastStretch = (secs) => secs - Math.min(6, secs * 0.25);
  const upTo = (t) => (t <= 0 ? 0 : t < AWAY ? (t * t) / (2 * AWAY) : t - AWAY / 2);
  const ground = (t, secs) => SPRINT * (upTo(t) + KICK * upTo(t - lastStretch(secs)));
  /* How hard one racer is going right now: 1 is the pack's pace. */
  function effort(run, t) {
    const pace = 1 + run.waves.reduce((s, a, k) => s + a * Math.cos((k + 1) * Math.PI * t), 0);
    return Math.max(0.1, run.end * pace);
  }
  function dodge(xs, ys, size, h, dt) { // moves ys in place, once per frame
    const w = size.w * 1.15, tall = size.h * CLEAR, ease = Math.min(1, dt * 14), most = size.h * 2 * dt; // most: a quick step aside, never a jump
    for (let pass = 0; pass < 3; pass++) {
      const push = ys.map(() => 0);
      for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
        const dx = w - Math.abs(xs[i] - xs[j]), dy = tall - Math.abs(ys[i] - ys[j]);
        if (dx <= 0 || dy <= 0) continue;
        const by = (dy / 2) * Math.min(1, dx / (w * 0.4)) * (ys[i] < ys[j] || (ys[i] === ys[j] && i < j) ? -1 : 1);
        push[i] += by;
        push[j] -= by;
      }
      push.forEach((by, i) => { ys[i] = Math.min(h - size.h, Math.max(0, ys[i] + Math.max(-most, Math.min(most, by * ease)))); });
    }
  }

  /* ---- Looks. Every list is dealt like a shuffled deck, so neighbours differ. ---- */
  function looks(n, pool, seed) {
    const used = new Set(), parts = Object.keys(pool);
    const dealers = Object.fromEntries(parts.map((k, i) => { const rand = L.rng(seed + i * 7919); let cards = []; return [k, () => { if (!cards.length) cards = L.shuffle([...pool[k]], rand); return cards.pop(); }]; }));
    return Array.from({ length: n }, () => {
      const look = Object.fromEntries(parts.map((k) => [k, dealers[k]()])), last = parts[parts.length - 1];
      for (let t = 0; used.has(JSON.stringify(look)) && t < 40; t++) look[t % 2 ? last : parts[1]] = dealers[t % 2 ? last : parts[1]]();
      used.add(JSON.stringify(look));
      return look;
    });
  }

  /* ---- Wheel. Slice i is centred at i x 360/n, and the pointer is on the right. ---- */
  const wheelAt = (n, angle) => ((Math.round(-angle / (360 / n)) % n) + n) % n;
  function wheelStop(n, i, from, rand = Math.random) {
    const slice = 360 / n, inside = -(0.34 + rand() * 0.1) * slice; // it stops soon after a peg, so nobody knows until the end
    const target = -i * slice + inside, turns = 360 * 5;
    return target + 360 * Math.ceil((from + turns - target) / 360);
  }
  /* When each light goes out, in ms. The last few take the longest. */
  const lightsOut = (n, ms) => Array.from({ length: n - 1 }, (_, i) => ms * ((i + 1) / (n - 1)) ** 2);

  function groups(people, count, rand = Math.random) {
    const out = Array.from({ length: count }, () => []);
    L.shuffle([...people], rand).forEach((p, i) => out[i % count].push(p));
    return out;
  }
  /* Who Goes First. The list reads down, then across. A name rolls first, then lands on its number. */
  const places = (n) => { const cols = Math.ceil(Math.sqrt(n * 0.55)); return { cols: Math.ceil(n / Math.ceil(n / cols)), rows: Math.ceil(n / cols) }; };
  const ROLLS = 0.6; // the part of each turn that a name keeps rolling
  function drawn(p, n) {
    const at = Math.min(n - 1, Math.floor(p * n));
    return { at, shown: p * n - at >= ROLLS ? at + 1 : at };
  }
  function number(a, b, used, unique, rand = Math.random) {
    const from = Math.min(a, b), size = Math.abs(b - a) + 1, taken = new Set(unique ? used.filter((x) => x >= from && x < from + size) : []);
    if (taken.size >= size) return null;
    let n = from + Math.floor(rand() * (size - taken.size)); // the k-th number still free, so each has the same chance
    for (const t of [...taken].sort((x, y) => x - y)) if (t <= n) n++;
    return n;
  }
  const deck = (rand = Math.random) => L.shuffle(['spade', 'heart', 'club', 'diamond'].flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit }))), rand);
  function cupMoves(level, rand = Math.random) {
    return Array.from({ length: 4 + level }, () => { const stays = Math.floor(rand() * 3); return [0, 1, 2].filter((x) => x !== stays); });
  }
  const follow = (ball, moves) => moves.reduce((b, [x, y]) => (b === x ? y : b === y ? x : b), ball);

  /* ---- Party games without points ---- */
  const deal = (pictures, pairs, rand = Math.random) => { const some = L.shuffle([...pictures], rand).slice(0, pairs); return L.shuffle([...some, ...some], rand); };
  /* A cube as six flat pictures, so every browser draws it the same: turned by three angles, with one side ending up in front.
     Per side: does it face us, and its 2D matrix (shift in sizes). half: from the middle to the lowest corner. */
  const ENDS = [[0, 0], [0, -90], [0, 180], [0, 90], [-90, 0], [90, 0]];
  const mul = (a, b) => a.map((r) => [0, 1, 2].map((k) => r[0] * b[0][k] + r[1] * b[1][k] + r[2] * b[2][k]));
  const around = (axis, deg) => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    return axis === 'x' ? [[1, 0, 0], [0, c, -s], [0, s, c]] : axis === 'y' ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  };
  function cube(end, x, y, z) {
    const turned = [around('x', x), around('z', z), around('y', y), around('x', ENDS[end][0]), around('y', ENDS[end][1])].reduce(mul);
    const sides = ENDS.map(([ax, ay]) => { const m = [around('y', -ay), around('x', -ax)].reduce(mul, turned); return { front: m[2][2] > 0.001, m: [m[0][0], m[1][0], m[0][1], m[1][1], m[0][2] / 2, m[1][2] / 2] }; });
    return { sides, half: turned[1].reduce((sum, v) => sum + Math.abs(v), 0) / 2 };
  }
  /* How often each color came up, most first: [[4, 2], [1, 1]]. */
  const tally = (dice) => [...new Set(dice)].map((c) => [c, dice.filter((x) => x === c).length]).sort((a, b) => b[1] - a[1]);
  const FEWEST = 4, MOST = 18; // pumps
  const burstsAt = (rand = Math.random) => FEWEST + Math.floor(rand() * (MOST - FEWEST + 1));
  const wait = (from, to, rand = Math.random) => from + rand() * (to - from);

  /* ---- Gift Exchange. Everybody opens one gift. Instead of opening, you may take somebody's; whoever is robbed goes next.
     up: whose move it is. moved: gifts already taken this turn, they can't be taken again until the next one. ---- */
  const gifts = {
    fresh: (n) => ({ phase: 'turn', n, turn: 0, up: 0, gifts: [], moved: [], robbed: false }),
    giftOf: (s, who) => s.gifts.findIndex((g) => g.at === who),
    isSafe: (g, limit) => limit > 0 && g.steals >= limit,
    canSteal(s, who, limit) {
      const i = gifts.giftOf(s, who);
      return (s.phase === 'turn' || s.phase === 'last') && who !== s.up && i >= 0 && !s.moved.includes(i) && !gifts.isSafe(s.gifts[i], limit);
    },
    open: (s) => (s.phase === 'turn' ? { ...s, phase: 'opened', gifts: [...s.gifts, { at: s.up, steals: 0, name: '' }] } : s),
    steal(s, who, limit) {
      if (!gifts.canSteal(s, who, limit)) return s;
      const i = gifts.giftOf(s, who), swap = s.phase === 'last';
      const after = s.gifts.map((g, k) => (k === i ? { ...g, at: s.up, steals: g.steals + 1 } : swap && g.at === s.up ? { ...g, at: who } : g));
      return swap ? { ...s, phase: 'done', gifts: after } : { ...s, gifts: after, up: who, moved: [...s.moved, i], robbed: true };
    },
    /* On to the next person. After the last one, number 1 may get one swap. */
    next(s, lastSwap) {
      if (s.phase === 'opened' && s.turn + 1 < s.n) return { ...s, phase: 'turn', turn: s.turn + 1, up: s.turn + 1, moved: [], robbed: false };
      return { ...s, phase: s.phase === 'opened' && lastSwap ? 'last' : 'done', up: 0, moved: [], robbed: false };
    },
  };

  /* ---- Dates ---- */
  function easter(y) { // Gregorian computus
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  const thanksgiving = (y) => new Date(y, 10, 22 + ((11 - new Date(y, 10, 1).getDay()) % 7));
  const HOLIDAYS = [
    ['newyear', 'New Year', (y) => new Date(y, 0, 1)], ['valentine', 'Valentine’s Day', (y) => new Date(y, 1, 14)],
    ['patrick', 'St Patrick’s Day', (y) => new Date(y, 2, 17)], ['easter', 'Easter', easter],
    ['halloween', 'Halloween', (y) => new Date(y, 9, 31)], ['thanks', 'Thanksgiving (US)', thanksgiving], ['xmas', 'Christmas', (y) => new Date(y, 11, 25)],
  ];
  const dayNumber = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  function daysTo(now, iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? dayNumber(new Date(+m[1], m[2] - 1, +m[3])) - dayNumber(now) : null;
  }
  function holidays(now) {
    return HOLIDAYS.map(([id, name, when]) => {
      let date = when(now.getFullYear());
      if (dayNumber(date) < dayNumber(now)) date = when(now.getFullYear() + 1);
      return { id, name, date, days: dayNumber(date) - dayNumber(now) };
    }).sort((a, b) => a.days - b.days);
  }

  /* ---- Clock faces ---- */
  const two = (n) => String(n).padStart(2, '0');
  function time(ms) {
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600);
    return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  }
  function lap(ms) {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), tenth = Math.floor(ms / 100) % 10;
    return `${h ? `${h}:${two(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${two(s % 60)}.${tenth}`;
  }
  const light = (left, amber, red) => (left <= red * 1000 ? 'red' : left <= amber * 1000 ? 'amber' : 'green');

  const api = { cube, MOST, deal, tally, burstsAt, wait, gifts, MAX_NAMES, names, race, at, crowdSize, grid, pack, ground, lastStretch, effort, dodge, looks, wheelAt, wheelStop, lightsOut, groups, places, drawn, number, deck, cupMoves, follow, easter, thanksgiving, holidays, daysTo, time, lap, light };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BOXLOGIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
