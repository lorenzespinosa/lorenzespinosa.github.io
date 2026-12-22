/* The 12 racers, drawn in moving parts: 120 x 100, facing right. --c is the racer's own color. Drawn by Astra, all in code.
   pivots: the point each part turns around. pose(t): where the parts are at moment t of one stride, 0 to 1. t = 0.25 is the still picture. */
(function (root) {
  'use strict';
  const RED = '#ff7267', GOLD = 'var(--gold)', PAPER = 'var(--paper)', GREEN = '#5fe08c', INK = 'var(--ink)', C = 'var(--c, #ffd84a)';
  const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="${INK}" stroke="none"/>`;
  const RACERS = {
    duck: {
      name: 'Ducks', track: 'water',
      art: `        <g data-part="legB"><path fill="#ed7926" d="M39 61Q45 57 50 63L51 84Q60 84 65 91L61 94L64 98H39Q33 95 36 88L39 82Z"/></g><g data-part="legF"><path fill="#ff9330" d="M59 61Q65 56 71 62L72 84Q82 83 88 90L83 93L87 98H59Q53 95 56 88L59 82Z"/><path fill="none" stroke-width="3.5" d="M72 88L79 94"/></g><g data-part="body"><path fill="${C}" d="M10 44Q20 53 36 52Q48 51 54 49Q46 41 46 30A25 25 0 0 1 96 30Q96 39 91 45Q103 52 103 64Q102 81 70 81H46Q12 81 10 44Z"/><path fill="#ff9330" d="M94 23Q102 20 109 23Q117 26 116 32Q115 39 105 39H93Q96 31 94 23Z"/>${eye(79, 25)}</g><g data-part="wing"><path fill="${C}" d="M69 54Q58 45 43 49L21 43Q20 53 29 59L24 61Q28 70 39 71L37 75Q53 81 65 70Q72 64 69 54Z"/><path fill="none" stroke-width="4" d="M32 56Q39 62 48 62"/></g>`,
      pivots: { legB: [45, 68], legF: [65, 68], body: [59, 57], wing: [65, 56] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), c = Math.cos(a);
        const flight = s * s;
        const f = 0.5 - 0.5 * c, b = 0.5 + 0.5 * c;
        const y = -4 * flight;
        return {
          legB: [-2 * s, y - 6 * b * b, -56 * s, 1.1, 1.14 - 0.34 * b * b],
          legF: [2 * s, y - 6 * f * f, 56 * s, 1.1, 1.14 - 0.34 * f * f],
          body: [0, y - 10, 3 * s, 1, 1], // held high, so the legs show from across the room
          wing: [0, y - 10, 43 * s, 1 + 0.08 * s, 1 - 0.16 * flight]
        };
      }
    },

    turtle: {
      name: 'Turtles', track: 'water',
      art: `        <g data-part="hindB"><path fill="#36b875" d="M32 61Q41 57 46 65L45 84Q53 86 55 94L52 98H30Q24 94 27 86L31 78Z"/></g><g data-part="foreB"><path fill="#36b875" d="M65 61Q74 57 79 65L78 84Q86 86 88 94L85 98H63Q57 94 60 86L64 78Z"/></g><g data-part="neck"><path fill="${GREEN}" d="M75 66Q83 59 85 48Q88 32 102 32Q116 32 116 46Q116 59 102 65L87 73L77 73Z"/>${eye(104, 44)}</g><g data-part="hindF"><path fill="${GREEN}" d="M21 61Q30 56 36 65L35 83Q44 86 46 94L43 98H20Q14 95 17 86L20 78Z"/><path fill="none" stroke-width="3.5" d="M33 93L34 97"/></g><g data-part="foreF"><path fill="${GREEN}" d="M75 61Q84 56 90 65L89 83Q98 86 100 94L97 98H74Q68 95 71 86L74 78Z"/><path fill="none" stroke-width="3.5" d="M87 93L88 97"/></g><g data-part="body"><path fill="${GREEN}" d="M19 62L4 74L20 77Z"/><path fill="${C}" d="M12 72Q12 22 52 22Q92 22 92 72Q92 78 86 78H18Q12 78 12 72Z"/><path fill="none" d="M38 26L30 50L40 76M66 26L74 50L64 76M30 50H74"/><path fill="none" stroke-width="4" d="M15 69H89"/></g>`,
      pivots: { hindB: [38, 68], foreB: [71, 68], neck: [82, 64], hindF: [28, 68], foreF: [82, 68], body: [52, 62] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), c = Math.cos(a);
        const f = 0.5 - 0.5 * c, b = 0.5 + 0.5 * c;
        const y = -4.5 * s * s;
        const u = y - 6 * f * f, v = y - 6 * b * b;
        const h = 1.12 - 0.34 * f * f, k = 1.12 - 0.34 * b * b;
        return {
          hindB: [2 * s, u, 50 * s, 1, h],
          foreB: [-2 * s, v, -52 * s, 1, k],
          neck: [2 * s, y - 9 - 2 * s, 7 * s, 1 + 0.12 * s, 1],
          hindF: [-2 * s, v, -50 * s, 1, k],
          foreF: [2 * s, u, 52 * s, 1, h],
          body: [0, y - 9, 4 * s, 1, 1]
        };
      }
    },

    snail: {
      name: 'Snails', track: 'grass',
      art: `        <g data-part="foot"><path fill="${PAPER}" d="M6 92Q11 81 23 79L32 72Q43 61 56 65Q69 68 79 78L94 79Q104 83 102 92Z"/><path fill="none" stroke-width="4" d="M18 91Q29 84 40 91"/></g><g data-part="body"><path fill="${PAPER}" d="M57 82Q77 80 81 68L84 46Q84 34 97 34Q110 34 110 46V68Q110 92 86 92H57Q51 87 57 82Z"/>${eye(100, 50)}</g><g data-part="stalkB"><path fill="none" d="M92 35L86 15"/><circle cx="86" cy="14" r="4" fill="${PAPER}"/></g><g data-part="stalkF"><path fill="none" d="M102 35L110 16"/><circle cx="110" cy="15" r="4" fill="${PAPER}"/></g><g data-part="shell"><circle cx="48" cy="50" r="35" fill="${C}"/><path fill="none" d="M48 50Q48 41 57 41Q68 41 68 53Q68 68 49 68Q27 68 27 48Q27 27 49 26"/></g>`,
      pivots: { foot: [76, 92], body: [78, 89], stalkB: [92, 35], stalkF: [102, 35], shell: [48, 78] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), c = Math.cos(a);
        const lag = Math.sin(2 * a);
        const x = 5 * s;
        const y = 3 * s;
        return {
          foot: [x, 0, 0, 1 + 0.16 * s, 1 - 0.32 * s],
          body: [x, 0, 0, 1 + 0.06 * s, 1 - 0.075 * s],
          stalkB: [x + 0.84 * s, 4.05 * s, -22 * s - 8 * lag, 1, 1],
          stalkF: [x + 1.44 * s, 4.05 * s, -29 * s - 6 * lag, 1, 1],
          shell: [-5 * s, y - 3 * (1 - c), -10 * s, 1 + 0.045 * s, 1 - 0.07 * s]
        };
      }
    },

    fish: {
      name: 'Fish', track: 'water',
      art: `        <g data-part="tail"><path fill="${C}" d="M39 45Q23 40 8 24Q4 38 10 50Q4 62 8 76Q23 60 39 55Z"/><path fill="none" stroke-width="4" d="M12 42L24 49L12 58"/></g><g data-part="finTop"><path fill="${C}" d="M42 29Q49 11 62 10L60 16Q69 9 78 12L72 29Z"/></g><g data-part="finBottom"><path fill="${C}" d="M48 74Q55 91 74 88L71 75Z"/></g><g data-part="body"><path fill="${C}" d="M26 50Q42 18 74 18Q104 18 114 50Q104 82 74 82Q42 82 26 50Z"/><path fill="none" d="M80 26Q68 50 80 74"/>${eye(94, 42)}</g><g data-part="finSide"><path fill="${C}" d="M65 46Q51 41 39 49Q42 64 56 67Q66 62 65 46Z"/><path fill="none" stroke-width="3.5" d="M48 52L57 57"/></g>`,
      pivots: { tail: [33, 50], finTop: [64, 25], finBottom: [64, 76], body: [86, 50], finSide: [63, 49] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), c = Math.cos(a);
        const flick = Math.sin(2 * a);
        const y = 2.5 * s;
        return {
          tail: [2 * s * s, -3 * s, 27 * s + 7 * flick, 1 - 0.34 * s * s, 1 + 0.07 * flick],
          finTop: [2 * s, y - 2 * s, -21 * s, 1, 1 - 0.28 * s * s],
          finBottom: [-2 * s, y - 2 * s, 24 * s, 1, 1 - 0.25 * s * s],
          body: [0, y, 6 * s, 1 + 0.025 * flick, 1 - 0.025 * flick],
          finSide: [0, y - 2 * s, -35 * s + 10 * flick, 1 - 0.2 * s * s, 1 + 0.12 * (1 - c)]
        };
      }
    },

    car: {
      name: 'Cars', track: 'road',
      art: `        <g data-part="exhaust"><path fill="${PAPER}" d="M21 66Q15 61 11 65Q4 61 3 68Q-1 73 5 77Q12 81 15 75L23 73Z"/></g><g data-part="body"><path fill="${PAPER}" d="M34 44L46 20Q48 16 54 16H76Q82 16 85 21L98 44Z"/><path fill="none" d="M66 18V43"/><path fill="${INK}" d="M15 61H5V70H15Z"/><path fill="${C}" d="M8 48Q8 40 17 40H97Q115 42 116 58V70Q116 76 110 76H14Q8 76 8 70Z"/><path fill="none" stroke="${GOLD}" stroke-width="7" d="M106 54H111"/><path fill="none" stroke="${PAPER}" stroke-width="4" d="M20 49H40"/></g><g data-part="wheelB"><circle cx="34" cy="76" r="16" fill="${INK}"/><circle cx="34" cy="76" r="10.5" fill="${PAPER}" stroke="none"/><path fill="none" stroke-width="4" d="M34 65V87M23 76H45"/><circle cx="34" cy="76" r="3.5" fill="${GOLD}" stroke="none"/></g><g data-part="wheelF"><circle cx="90" cy="76" r="16" fill="${INK}"/><circle cx="90" cy="76" r="10.5" fill="${PAPER}" stroke="none"/><path fill="none" stroke-width="4" d="M90 65V87M79 76H101"/><circle cx="90" cy="76" r="3.5" fill="${GOLD}" stroke="none"/></g>`,
      pivots: { exhaust: [18, 69], body: [61, 69], wheelB: [34, 76], wheelF: [90, 76] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a);
        const r = Math.sin(2 * a);
        const puff = Math.sin(3 * a);
        const spin = 360 * (t - 0.25);
        return {
          exhaust: [-2 * (1 - Math.cos(3 * a)), -3 * s, 9 * puff, 0.8 + 0.22 * puff, 0.85 + 0.28 * puff],
          body: [0, 2.6 * r, -4 * s, 1, 1],
          wheelB: [0, 1.5 * s, spin, 1, 1],
          wheelF: [0, -1.5 * s, spin, 1, 1]
        };
      }
    },

    rocket: {
      name: 'Rockets', track: 'road',
      art: `        <g data-part="flameOuter"><path fill="#ff9330" d="M32 37Q21 34 12 41L16 45L3 50L14 55L9 61Q22 66 32 61Z"/></g><g data-part="flameInner"><path fill="${GOLD}" stroke="none" d="M32 43Q24 41 19 46L22 48L10 50L21 53L18 56Q26 59 32 56Z"/></g><g data-part="finTop"><path fill="${RED}" d="M30 36L18 10H40L60 34Z"/><path fill="none" stroke-width="4" d="M31 17L42 29"/></g><g data-part="finBottom"><path fill="${RED}" d="M30 64L18 90H40L60 66Z"/><path fill="none" stroke-width="4" d="M31 83L42 71"/></g><g data-part="body"><path fill="${C}" d="M26 32H70Q100 32 116 50Q100 68 70 68H26Z"/><path fill="none" d="M42 32V68"/><circle cx="76" cy="50" r="10" fill="${PAPER}"/><path fill="none" stroke-width="3.5" d="M72 47L75 44"/></g>`,
      pivots: { flameOuter: [29, 50], flameInner: [29, 50], finTop: [43, 34], finBottom: [43, 66], body: [70, 50] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a);
        const r = Math.sin(3 * a), f = Math.sin(5 * a);
        const y = 2 * s;
        return {
          flameOuter: [0, y - 1.5 * s, 10 * r + 5 * f, 1.5 + 0.26 * r + 0.14 * f, 1.05 + 0.18 * f],
          flameInner: [0, y - 1.5 * s, -9 * f, 1.5 + 0.36 * f - 0.14 * r, 1.05 - 0.22 * r],
          finTop: [0, y - s, 9 * r + 3 * f, 1, 1 + 0.08 * f],
          finBottom: [0, y - s, -9 * r + 3 * f, 1, 1 - 0.08 * f],
          body: [0, y, 2.2 * s, 1, 1]
        };
      }
    },

    boat: {
      name: 'Sailboats', track: 'water',
      art: `        <g data-part="sailB"><path fill="${PAPER}" d="M52 18Q34 34 26 58H52Z"/></g><g data-part="sailF"><path fill="${PAPER}" d="M64 8Q98 32 104 58H64Z"/><path fill="none" stroke-width="3.5" d="M72 25Q85 37 88 48"/></g><g data-part="body"><path fill="none" d="M58 6V68"/><path fill="${C}" d="M8 66H112Q106 92 84 92H34Q14 92 8 66Z"/><path fill="none" stroke-width="4" d="M17 76H105"/></g>`,
      pivots: { sailB: [52, 57], sailF: [64, 58], body: [58, 66] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a);
        const r = Math.sin(2 * a);
        const tilt = -8 * s;
        const y = -4 * r;
        const rad = tilt * Math.PI / 180;
        const sn = Math.sin(rad), cs = Math.cos(rad);
        return {
          sailB: [-6 * (cs - 1) + 9 * sn, y - 6 * sn - 9 * (cs - 1), tilt + 3 * r, 1 - 0.18 * s, 1],
          sailF: [6 * (cs - 1) + 8 * sn, y + 6 * sn - 8 * (cs - 1), tilt - 2 * r, 1 + 0.19 * s + 0.05 * r, 1],
          body: [0, y, tilt, 1, 1]
        };
      }
    },

    gift: {
      name: 'Sleighs', track: 'grass',
      art: `        <g data-part="runners"><path fill="none" d="M36 68V88M74 68V88M16 90H94Q112 90 114 74"/><path fill="none" stroke-width="4" d="M24 84H89"/></g><g data-part="body"><path fill="${PAPER}" d="M34 22H64V56H34Z"/><path fill="none" stroke="${RED}" stroke-width="9" stroke-linecap="butt" d="M49 25V53"/><path fill="${C}" d="M10 34Q4 30 10 26Q24 26 24 48H76Q86 48 90 32Q96 32 96 42Q94 74 66 74H36Q14 74 10 34Z"/><path fill="none" stroke-width="4" d="M26 62Q35 67 49 66H69"/></g><g data-part="bowB"><path fill="${RED}" d="M49 22Q35 4 29 12Q23 24 49 22Z"/></g><g data-part="bowF"><path fill="${RED}" d="M49 22Q63 4 69 12Q75 24 49 22Z"/><circle cx="49" cy="21" r="5" fill="${GOLD}" stroke-width="4"/></g>`,
      pivots: { runners: [60, 87], body: [49, 22], bowB: [49, 22], bowF: [49, 22] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), r = Math.sin(2 * a);
        const y = -5 * s * s;
        const tilt = 4 * s;
        const x = 3.4 * s;
        return {
          runners: [0, 1.5 * r, -3 * s, 1, 1 + 0.13 * s * s],
          body: [x, y + 1.5 * r, tilt, 1, 1],
          bowB: [x, y + 1.5 * r, tilt + 25 * r, 1 + 0.12 * s, 1 - 0.2 * r],
          bowF: [x, y + 1.5 * r, tilt - 28 * r, 1 - 0.12 * s, 1 + 0.2 * r]
        };
      }
    },

    heart: {
      name: 'Hearts', track: 'road',
      art: `        <g data-part="wingB"><path fill="${PAPER}" d="M62 46Q48 19 28 12Q23 20 29 28Q21 26 20 33Q20 41 31 45Q25 48 29 55Q42 64 61 57Z"/></g><g data-part="body"><path fill="${C}" d="M72 92Q34 66 34 40Q34 16 55 16Q67 16 72 28Q77 16 89 16Q110 16 110 40Q110 66 72 92Z"/></g><g data-part="wingF"><path fill="${PAPER}" d="M45 47Q24 23 5 28Q5 40 14 43Q7 45 7 51Q11 60 22 59Q18 64 22 69Q35 74 47 62Q50 55 45 47Z"/><path fill="none" stroke-width="4" d="M15 43L25 47M22 59L31 58"/></g>`,
      pivots: { wingB: [57, 49], body: [72, 48], wingF: [44, 53] },
      pose: (t) => {
        const a = 2 * Math.PI * (t - 0.25);
        const s = Math.sin(a), r = Math.sin(2 * a);
        const y = -5 * s;
        return {
          wingB: [0, y, 45 * s + 7 * r, 1 - 0.12 * s * s, 1 - 0.2 * s * s],
          body: [0, y, -4 * s, 1, 1],
          wingF: [0, y + 2 * s, 61 * s - 6 * r, 1 - 0.12 * s * s, 1 - 0.24 * s * s]
        };
      }
    },

    pumpkin: {
      name: 'Pumpkins', track: 'grass', rolls: true,
      art: `        <g data-part="body"><path fill="${GREEN}" d="M54 22Q52 8 64 4L72 10Q64 14 65 23Z"/><path fill="${C}" d="M60 22Q94 12 106 34Q116 60 100 82Q86 98 60 92Q34 98 20 82Q4 60 14 34Q26 12 60 22Z"/><path fill="none" d="M60 24Q38 56 60 90Q82 56 60 24M34 24Q14 54 36 88M86 24Q106 54 84 88"/></g>`,
      pivots: { body: [60, 55] },
      pose: () => ({})
    },

    egg: {
      name: 'Eggs', track: 'grass', rolls: true,
      art: `        <g data-part="body"><path fill="${C}" d="M60 4Q94 26 94 58A34 36 0 0 1 26 58Q26 26 60 4Z"/><path fill="none" stroke="${PAPER}" stroke-width="8" stroke-linecap="butt" d="M32 45L42 36L54 46L66 36L78 46L88 37M31 70L42 61L54 71L66 61L78 71L89 62"/><path fill="none" d="M60 4Q94 26 94 58A34 36 0 0 1 26 58Q26 26 60 4Z"/></g>`,
      pivots: { body: [60, 50] },
      pose: () => ({})
    },

    clover: {
      name: 'Clovers', track: 'grass', rolls: true,
      art: `        <g data-part="body"><path fill="none" stroke-width="9" d="M60 52Q60 78 74 92"/><path fill="${C}" transform="translate(60 53) rotate(-112)" d="M0 0Q-25 -14 -23 -33Q-19 -48 0 -38Q19 -48 23 -33Q25 -14 0 0Z"/><path fill="${C}" transform="translate(60 53) rotate(112)" d="M0 0Q-25 -14 -23 -33Q-19 -48 0 -38Q19 -48 23 -33Q25 -14 0 0Z"/><path fill="${C}" transform="translate(60 53)" d="M0 0Q-25 -14 -23 -33Q-19 -48 0 -38Q19 -48 23 -33Q25 -14 0 0Z"/></g>`,
      pivots: { body: [60, 50] },
      pose: () => ({})
    }
  };

  /* One part's place as an SVG transform: moved by dx dy, turned and scaled around its pivot. */
  const posed = ([dx, dy, turn = 0, sx = 1, sy = 1], [x, y]) => `translate(${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)}) rotate(${turn.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`;
  /* The still picture: every part where it is at t = 0.25. */
  function stand(kind, svg) {
    const { pose, pivots } = RACERS[kind], at = pose(0.25);
    return svg.replace(/<g data-part="(\w+)">/g, (all, part) => (at[part] ? `<g data-part="${part}" transform="${posed(at[part], pivots[part])}">` : all));
  }
  root.RACERS = { RACERS, posed, stand };
})(window);
