/* Rules for the six newer games with no screen code, so they can be tested with `node --test`. */
(function (root) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logic.js') : root.LOGIC;

  /* Hot Potato: how many seconds the lights stay on. Nobody may know, so it is never shown anywhere. */
  const FUSE = { short: [8, 20], normal: [15, 40], long: [25, 60] };
  function fuse(len, rand = Math.random) {
    const [least, most] = FUSE[len] || FUSE.normal;
    return least + Math.floor(rand() * (most - least + 1));
  }
  const hit = (hits, i) => hits.map((n, k) => (k === i ? n + 1 : n));
  const stillIn = (hits, lives) => hits.map((_, i) => i).filter((i) => hits[i] < lives);

  /* Slow Reveal: `left` is the share of the time that is left, from 1 down to 0. */
  const STEPS = [[0.7, 20], [0.45, 15], [0.2, 10]], LEAST = 5;
  const openTiles = (left, tiles) => Math.min(tiles, 1 + Math.floor((1 - left) * tiles));
  const revealPoints = (left) => (STEPS.find(([over]) => left > over) || [0, LEAST])[1];

  /* Quiz Night: the right answer comes first in the list, and goes on screen in a random place. */
  function deal(q, rand = Math.random) {
    const a = L.shuffle(q.a, rand);
    return { w: q.w, a, right: a.indexOf(q.a[0]) };
  }

  const api = { FUSE, fuse, hit, stillIn, openTiles, revealPoints, deal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GAMELOGIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
