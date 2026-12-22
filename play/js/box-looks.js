/* What racers wear: a hat, something on the face, something on the back and a pattern. Dealt at random, all drawn in code. */
(function (root) {
  'use strict';
  const { RACERS, stand } = root.RACERS, B = root.BOXLOGIC;
  const RED = '#ff5c50', GOLD = '#ffd84a', PAPER = '#fff8f1', GREEN = '#5fe08c', BLUE = '#62b6ff', PURPLE = '#a56bff', NAVY = '#3c4fe0', INK = '#2a0b1c';

  /* Hats stand on 0,0 and are about 44 wide. */
  const HATS = {
    party: ['a party hat', `<path fill="${RED}" d="M-19 1 1-38 19 1q-19 8-38 0z"/><path fill="none" stroke="${GOLD}" stroke-width="6" stroke-linecap="butt" d="M-11-10 12-8M-5-23 8-21"/><circle cx="1" cy="-39" r="6" fill="${PAPER}"/>`],
    top: ['a top hat', `<path fill="${PURPLE}" d="M-16-36h32l-2 34h-28z"/><path fill="${GOLD}" stroke-width="4" d="M-15-14h30l-1 9h-28z"/><path fill="${PURPLE}" d="M-27-5h54v8h-54z"/>`],
    cap: ['a cap', `<path fill="${NAVY}" d="M-20 2q-1-26 20-26 19 0 20 19 16-1 18 7z"/><path fill="none" stroke-width="4" d="M-2-24q10 8 9 24"/><circle cx="-1" cy="-25" r="3.5" fill="${GOLD}"/>`],
    crown: ['a crown', `<path fill="${GOLD}" d="M-21 2v-29l12 11 9-18 9 18 12-11V2z"/><circle cx="0" cy="-8" r="4" fill="${RED}" stroke-width="3"/>`],
    beanie: ['a woolly hat', `<path fill="${GREEN}" d="M-20-3q-1-27 20-27T20-3z"/><rect x="-23" y="-8" width="46" height="12" rx="5" fill="${PAPER}"/><circle cx="0" cy="-33" r="8" fill="${PAPER}"/>`],
    cowboy: ['a cowboy hat', `<path fill="#d9925a" d="M-16-2q-2-26 7-28 5-1 9 4 4-5 9-4 9 2 7 28z"/><path fill="#d9925a" d="M-34-9q34 13 68 0-6 14-34 14T-34-9z"/>`],
    propeller: ['a propeller hat', `<path fill="${RED}" d="M-20 2q0-24 20-24V2z"/><path fill="${BLUE}" d="M20 2q0-24-20-24V2z"/><path d="M0-22v-10"/><path fill="${GOLD}" stroke-width="4" d="M0-32q-22-10-23 0 1 9 23 0 22-10 23 0-1 9-23 0z"/>`],
    chef: ['a chef’s hat', `<path fill="${PAPER}" d="M-14 2v-15q-14-3-11-14 4-10 14-7 4-9 13-9 8 0 12 8 12-2 13 9 0 10-12 13V2z"/><path fill="none" stroke-width="4" d="M-14-7h29"/>`],
    flower: ['a flower', `${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-10" r="8.5" fill="${PAPER}" stroke-width="4" transform="translate(0 -13) rotate(${a})"/>`).join('')}<circle cx="0" cy="-13" r="7" fill="${GOLD}" stroke-width="4"/>`],
    bow: ['a big bow', `<path fill="#ff8fc0" d="M0-10q-26-20-27-2 0 20 27 6 27 14 27-6-1-18-27 2z"/><circle cx="0" cy="-8" r="7" fill="#ff8fc0"/>`],
    grad: ['a graduation cap', `<path fill="${NAVY}" d="M-15-14v13q15 8 30 0v-13z"/><path fill="${NAVY}" d="M0-30 33-17 0-5-33-17z"/><path fill="none" stroke="${GOLD}" stroke-width="5" d="M2-17 24-13v14"/>`],
    viking: ['a viking helmet', `<path fill="${PAPER}" d="M-17-8q-16-4-13-24 5 12 17 11zM17-8q16-4 13-24-5 12-17 11z"/><path fill="#b9c3d6" d="M-20 2q-1-26 20-26T20 2z"/><path d="M0-24V1"/>`],
    santa: ['a Santa hat', `<path fill="${RED}" d="M-19-4Q-14-34 8-34q22 1 26 24-13-9-15 6z"/><circle cx="34" cy="-7" r="7" fill="${PAPER}"/><rect x="-23" y="-7" width="45" height="11" rx="5" fill="${PAPER}"/>`],
  };
  /* Faces sit on the eye. */
  const strap = 'M-9-2-26-8';
  const FACES = {
    none: ['', ''],
    glasses: ['round glasses', `<path stroke-width="4.5" d="${strap}"/><circle r="11" fill="${PAPER}" stroke-width="4.5"/><circle cx="1" r="4.5" fill="${INK}" stroke="none"/>`],
    shades: ['sunglasses', `<path stroke-width="5" d="${strap}"/><path fill="${INK}" d="M-11-8h25l-2 9Q9 9 0 9-9 8-11-8z"/><path stroke="${PAPER}" stroke-width="3" d="M-3-3-1 2"/>`],
    star: ['star glasses', `<path stroke-width="4.5" d="${strap}"/><path fill="${GOLD}" stroke-width="4" d="M1-16 6-6l11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z"/><circle cx="1" cy="1" r="4" fill="${INK}" stroke="none"/>`],
    patch: ['an eye patch', `<path stroke-width="4.5" d="M-20-15 14 5"/><path fill="${INK}" d="M-9-7Q3-13 11-3 9 11-1 10-10 6-9-7z"/>`],
    monocle: ['a monocle', `<path fill="none" stroke="${GOLD}" stroke-width="3.5" d="M-6 9q-8 12-2 22"/><circle r="11" fill="${PAPER}" stroke="${GOLD}" stroke-width="5"/><circle r="5" fill="${INK}" stroke="none"/>`],
  };
  /* Backs start at the tail and go up, behind the racer. */
  const BACKS = {
    none: ['', ''],
    flag: ['a flag', `<path d="M0 8-6-46"/><path fill="${RED}" d="M-6-46q-13-7-26 1l3 19q12-7 25-1z"/>`],
    balloon: ['a balloon', `<path fill="none" stroke-width="3.5" d="M2 8q-12-14-7-32"/><path fill="${BLUE}" d="M-5-24l-5 6h10zM-5-60q16 1 16 18 0 13-16 18-16-5-16-18 0-17 16-18z"/><path stroke="${PAPER}" stroke-width="3.5" fill="none" d="M-13-44q1-7 6-8"/>`],
    key: ['a wind-up key', `<path stroke-width="8" d="M10 0H-8"/><path fill="${GOLD}" d="M-8 0q-2-17-14-13-10 5-3 13-7 8 3 13 12 4 14-13z"/>`],
    ribbon: ['a ribbon', `<path fill="none" stroke-width="13" d="M8-6q-10-9-18 0t-20-2"/><path fill="none" stroke="${GOLD}" stroke-width="6" d="M8-6q-10-9-18 0t-20-2"/>`],
    star: ['a lucky star', `<path stroke-width="4" d="M4 4-10-24"/><path fill="${GOLD}" d="M-12-48l6 12 13 2-10 9 3 13-12-7-12 7 3-13-10-9 13-2z"/>`],
  };
  const PATTERNS = {
    plain: ['', ''],
    dots: ['spots', `<circle cx="6" cy="6" r="4.2"/><circle cx="18" cy="18" r="4.2"/>`],
    stripes: ['stripes', '<path d="M0 0h8v24H0zM12 0h0"/>'],
    checks: ['checks', '<path d="M0 0h12v12H0zM12 12h12v12H12z"/>'],
    zigzag: ['zigzags', '<path d="M0 6l12 10L24 6v7L12 23 0 13z"/>'],
  };
  /* Where things go on each racer: hat [x, y, turn, size], eye [x, y, size], back [x, y]. */
  const FIT = {
    duck: { hat: [67, 4, -6, 1], eye: [79, 25, 1], back: [20, 52] }, turtle: { on: 'neck', hat: [101, 32, 8, 0.8], eye: [104, 44, 0.8], back: [22, 50] },
    snail: { on: 'shell', hat: [46, 16, -5, 1.05], eye: [100, 50, 0.85], back: [12, 82] }, fish: { hat: [90, 22, 22, 0.85], eye: [94, 42, 1], back: [20, 44] },
    car: { hat: [58, 17, 0, 1], back: [14, 50] }, rocket: { hat: [78, 34, 10, 0.9], back: [26, 36] }, boat: { hat: [58, 8, 0, 0.9], back: [16, 66] },
    gift: { hat: [49, 13, -4, 0.9], back: [12, 40] }, pumpkin: { hat: [56, 20, -5, 1.1], back: [20, 40] }, egg: { hat: [60, 8, 0, 1], back: [34, 50] },
    heart: { hat: [90, 18, 14, 0.9], back: [38, 36] }, clover: { hat: [60, 6, 0, 0.95], back: [40, 40] },
  };

  const everyday = Object.keys(HATS).filter((h) => h !== 'santa');
  const pool = (xmas) => ({ hat: xmas ? [...everyday, 'santa', 'santa'] : everyday, face: Object.keys(FACES), back: Object.keys(BACKS), pattern: Object.keys(PATTERNS) });
  const deal = (n, seed, xmas) => B.looks(n, pool(xmas), seed);

  /* The patterns live once in the page and every racer points at them. */
  function shelf() {
    if (document.getElementById('patterns')) return;
    document.body.insertAdjacentHTML('beforeend', `<svg id="patterns" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(PATTERNS).filter(([, p]) => p[1]).map(([id, p]) => `<pattern id="pat-${id}" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(${id === 'stripes' ? 20 : 0})"><g fill="#fff8f1" fill-opacity=".62">${p[1]}</g></pattern>`).join('')}</defs></svg>`);
  }
  const BODY = /<(path|circle) ([^>]*?)fill="var\(--c, #ffd84a\)"([^>]*?)\/>/g;
  const bib = (label) => `<g class="bib"><circle cx="52" cy="64" r="25"/><text x="52" y="${label.length > 2 ? 72 : 75}" font-size="${label.length > 2 ? 24 : 32}">${label}</text></g>`;
  function racer(kind, p, label = '') {
    const look = p.look, fit = FIT[kind], at = ([x, y, turn = 0, size = 1], art, part) => (art ? `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${part ? `<g data-part="${part}">${art}</g>` : art}</g>` : '');
    const head = (art, on = fit.on || 'body') => (art ? `<g data-part="${on}">${art}</g>` : ''); // worn things move with the part they sit on
    if (!look) return root.BOXART.racer(kind, p.color, label);
    shelf();
    const art = look.pattern === 'plain' ? RACERS[kind].art : RACERS[kind].art.replace(BODY, (all, tag, a, b) => `${all}<${tag} ${a}fill="url(#pat-${look.pattern})"${b}/>`);
    const worn = `<svg class="racer-art dressed" viewBox="-4 -36 128 138" style="--c:${p.color}" aria-hidden="true"><g stroke="var(--ink)" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">${head(at(fit.back, BACKS[look.back][1], 'back'), 'body')}${art}${fit.eye ? head(at([fit.eye[0], fit.eye[1], 0, fit.eye[2]], FACES[look.face][1])) : ''}${head(at(fit.hat, HATS[look.hat][1], 'hat'))}</g>${label ? bib(label) : ''}</svg>`;
    return stand(kind, worn);
  }
  /* "in a top hat and sunglasses", for finding the winner in a crowd */
  function describe(kind, look) {
    const worn = look ? [HATS[look.hat][0], FIT[kind].eye && FACES[look.face][0]].filter(Boolean) : [];
    return worn.length ? `in ${worn.join(' and ')}` : '';
  }
  root.BOXLOOKS = { deal, racer, describe, pool, HATS, FACES, BACKS, PATTERNS, FIT };
})(window);
