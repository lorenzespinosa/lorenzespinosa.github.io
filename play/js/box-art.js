/* Pictures for the Party Box: the racers, and one prop per tool. Same thick outline as art.js, all drawn in code. */
(function (root) {
  'use strict';
  const ART = root.ART;
  const RED = '#ff7267', GOLD = 'var(--gold)', PAPER = 'var(--paper)', GREEN = '#5fe08c', BLUE = '#62b6ff', INK = 'var(--ink)';

  /* ---- Racers: the drawings are in racers.js ---- */
  const { RACERS, posed, stand } = root.RACERS;
  const racer = (id, color, label = '') => `<svg class="racer-art" viewBox="-4 -2 128 104" style="--c:${color}" aria-hidden="true"><g stroke="var(--ink)" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">${stand(id, RACERS[id].art)}</g>${label ? `<g class="bib"><circle cx="52" cy="66" r="21"/><text x="52" y="${label.length > 2 ? 73 : 75}" font-size="${label.length > 2 ? 20 : 26}">${label}</text></g>` : ''}</svg>`;

  /* ---- Props for the menu, 300 x 300 ---- */
  const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="${INK}" stroke="none"/>`;
  const slice = (a, b, c) => { const p = (d) => [150 + 118 * Math.cos(d), 150 + 118 * Math.sin(d)].map((n) => n.toFixed(1)).join(' '); return `<path fill="${c}" d="M150 150 ${p(a)}A118 118 0 0 1 ${p(b)}z"/>`; };
  const LAMP = `<path fill="${GOLD}" d="M150 22a92 92 0 0 1 56 165q-14 11-14 27h-84q0-16-14-27A92 92 0 0 1 150 22z"/><path fill="none" d="M120 130l16 22 14-20 14 20 16-22M136 152v58M164 152v58"/><path fill="${PAPER}" d="M108 214h84v24q0 34-42 34t-42-34z"/><path d="M110 240h80"/>`;
  const SUITS = {
    heart: '<path d="M50 90Q8 60 8 34 8 10 29 10q14 0 21 14 7-14 21-14 21 0 21 24 0 26-42 56z"/>',
    diamond: '<path d="M50 4 88 50 50 96 12 50z"/>',
    spade: '<path d="M50 6Q92 38 92 60q0 18-18 18-12 0-20-12 0 18 12 28H34q12-10 12-28-8 12-20 12Q8 78 8 60 8 38 50 6z"/>',
    club: '<path d="M50 6a20 20 0 0 1 17 32 20 20 0 1 1-13 30q1 16 12 26H34q11-10 12-26a20 20 0 1 1-13-30A20 20 0 0 1 50 6z"/>',
  };
  const card = (x, y, turn, suit, color) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect width="128" height="180" rx="16" fill="${PAPER}"/><g transform="translate(24 48) scale(.8)" fill="${color}" stroke="none">${SUITS[suit]}</g></g>`;
  const CUP = `<path fill="${RED}" d="M22 6h76l18 124H4z"/><path fill="${GOLD}" d="M7 104h106l4 26H3z"/>`;
  Object.assign(ART.props, {
    race: () => `<g transform="translate(18 38) scale(2.2)" stroke-width="3.7" style="--c:#ffd84a">${stand('duck', RACERS.duck.art)}</g><path fill="none" stroke="${PAPER}" stroke-width="12" d="M12 268q24-20 46 0t46 0 46 0 46 0 46 0 46 0"/>`,
    wheel: () => `${[RED, GOLD, GREEN, BLUE, '#c09bff', '#ffa64d'].map((c, i) => slice((i * Math.PI) / 3, ((i + 1) * Math.PI) / 3, c)).join('')}<circle cx="150" cy="150" r="24" fill="${PAPER}"/><path fill="${PAPER}" d="M150 66 124 14h52z"/>`,
    lights: () => LAMP,
    number: () => `<g transform="rotate(-7 150 150)"><rect x="24" y="66" width="252" height="168" rx="26" fill="${RED}"/>${[44, 119, 194].map((x) => `<rect x="${x}" y="90" width="62" height="120" rx="12" fill="${PAPER}"/>`).join('')}<text x="75" y="175" font-size="66">4</text><text x="150" y="175" font-size="66">0</text><text x="225" y="175" font-size="66">7</text></g>`,
    groups: () => `<rect x="26" y="34" width="116" height="104" rx="20" fill="${RED}"/><rect x="158" y="34" width="116" height="104" rx="20" fill="${BLUE}"/><rect x="26" y="160" width="116" height="104" rx="20" fill="${GOLD}"/><rect x="158" y="160" width="116" height="104" rx="20" fill="${GREEN}"/><path stroke-width="11" d="M50 68h68M50 104h42M182 68h68M182 104h52M50 194h68M50 230h30M182 194h68M182 230h42"/>`,
    order: () => `${[[30, RED, 1, 206], [116, GOLD, 2, 170], [202, GREEN, 3, 134]].map(([y, c, n, w]) => `<rect x="30" y="${y}" width="240" height="72" rx="18" fill="${PAPER}"/><path fill="${c}" d="M48 ${y}h54v72H48q-18 0-18-18v-36q0-18 18-18z"/><text x="67" y="${y + 53}" font-size="48">${n}</text><path stroke-width="13" d="M130 ${y + 36}H${w + 34}"/>`).join('')}`,
    gifts: () => `${[['#ff7267', 0], [GREEN, 140]].map(([c, x]) => `<g transform="translate(${x})"><path fill="${GOLD}" d="M80 121C20 119 43 61 67 90Q78 102 80 121C140 119 117 61 93 90Q82 102 80 121Z"/><path fill="${c}" d="M29 135h102v78H29zM22 119h116v32H22z"/><path fill="${GOLD}" d="M67 119h26v94H67z"/></g>`).join('')}${[[INK, 26], [PAPER, 11]].map(([c, w]) => `<path fill="none" stroke="${c}" stroke-width="${w}" d="M91 62Q150 13 209 62M174 64l35-2-7-34M209 238q-59 49-118 0m35-2-35 2 7 34"/>`).join('')}`,
    color: () => `${[[96, 24, -9, '#ee2f3c'], [22, 144, 7, GOLD], [164, 150, -5, '#3a7bff']].map(([x, y, turn, c]) => `<g transform="translate(${x} ${y}) rotate(${turn} 56 56)"><rect width="114" height="114" rx="20" fill="${c}"/><path fill="none" stroke="#fff8f1" stroke-width="9" d="M22 44V34q0-12 12-12h12"/></g>`).join('')}`,
    redlight: () => `<g transform="translate(-82 -82) scale(1.55)" stroke-width="7"><rect x="6" y="66" width="288" height="168" rx="60" fill="var(--prop-dark, var(--ink))"/><circle cx="84" cy="150" r="60" fill="${RED}"/><circle cx="216" cy="150" r="60" fill="${GREEN}"/><path fill="none" stroke-width="16" d="M66 132l36 36M102 132l-36 36M190 152l18 18 34-38"/></g>`,
    rps: () => `<path fill="${PAPER}" d="M30 26h92l42 42v116H30z"/><path fill="${BLUE}" d="M122 26v42h42z"/><path fill="#b9a7b4" d="M34 246l-10-50 40-44 60 6 32 50-20 58-66 10z"/><g transform="translate(106 66) scale(.7)" stroke-width="12"><path fill="${PAPER}" d="M84 22q-22 22-6 52l94 122 26-20zM216 22q22 22 6 52l-94 122-26-20z"/><path fill="none" stroke="${INK}" stroke-width="54" d="M92 194a30 30 0 1 0 .1 0zM208 194a30 30 0 1 0 .1 0z"/><path fill="none" stroke="${RED}" stroke-width="30" d="M92 194a30 30 0 1 0 .1 0zM208 194a30 30 0 1 0 .1 0z"/></g>`,
    pairs: () => [[24, 62, -9], [148, 48, 8]].map(([x, y, turn]) => `<g transform="translate(${x} ${y}) rotate(${turn} 64 90)"><rect width="128" height="182" rx="18" fill="${PAPER}"/><path fill="${GOLD}" d="M64 40l15 32 35 4-26 24 7 35-31-17-31 17 7-35-26-24 35-4z"/></g>`).join(''),
    balloon: () => `<path fill="none" d="M150 244q-14 14 0 28t0 22"/><path fill="${RED}" d="M150 14c58 0 92 42 92 94 0 58-50 102-92 118-42-16-92-60-92-118 0-52 34-94 92-94z"/><path fill="${RED}" d="M150 222l20 24h-40z"/><path fill="none" stroke="${PAPER}" stroke-width="14" d="M94 92q6-30 32-42"/>`,
    ten: () => `<circle cx="150" cy="156" r="118" fill="${RED}"/><circle cx="150" cy="156" r="88" fill="${PAPER}"/><path fill="${GOLD}" d="M126 8h48v34h-48z"/><text x="150" y="190" font-size="96">10</text>`,
    dice: () => `<g transform="rotate(12 210 110)"><rect x="140" y="40" width="132" height="132" rx="26" fill="${RED}"/>${pip(172, 72)}${pip(240, 72)}${pip(206, 106)}${pip(172, 140)}${pip(240, 140)}</g><g transform="rotate(-10 104 184)"><rect x="30" y="112" width="146" height="146" rx="28" fill="${PAPER}"/>${pip(66, 148)}${pip(103, 185)}${pip(140, 222)}</g>`,
    coin: () => `<ellipse cx="164" cy="164" rx="112" ry="112" fill="#d98f00"/><circle cx="142" cy="148" r="114" fill="${GOLD}"/><circle cx="142" cy="148" r="86" fill="none" stroke-width="6"/><path fill="${PAPER}" d="M142 88l17 38 41 4-31 27 9 41-36-21-36 21 9-41-31-27 41-4z"/>`,
    cups: () => `<circle cx="150" cy="244" r="27" fill="${GOLD}"/><g transform="translate(92 34)">${CUP}</g><g transform="translate(4 142)">${CUP}</g><g transform="translate(180 142)">${CUP}</g>`,
    cards: () => card(40, 78, -14, 'spade', INK) + card(142, 40, 11, 'heart', '#d3203f'),
    ask: () => `<path fill="${PAPER}" d="M54 40h192q34 0 34 34v98q0 34-34 34H146l-62 52 10-52H54q-34 0-34-34V74q0-34 34-34z"/><path fill="none" stroke-width="22" d="M118 104q0-32 32-32t32 28q0 20-22 28-10 5-10 18"/><path stroke-width="24" d="M150 178v.1"/>`,
    countdown: () => `<path fill="${RED}" d="M62 30h176v36H62zM62 234h176v36H62z"/><path fill="${PAPER}" d="M82 66h136q0 54-46 84 46 30 46 84H82q0-54 46-84-46-30-46-84z"/><path fill="${GOLD}" stroke="none" d="M100 92h100q-8 28-50 52-42-24-50-52zM92 230q4-32 58-44 54 12 58 44z"/>`,
    calm: () => `<path fill="${PAPER}" d="M84 60h132v24q34 16 34 60v90q0 36-36 36H86q-36 0-36-36v-90q0-44 34-60z"/><path fill="${BLUE}" stroke="none" d="M54 160q24-18 48 0t48 0 48 0 48 0v72q0 34-34 34H88q-34 0-34-34z"/><rect x="74" y="30" width="152" height="34" rx="10" fill="${GOLD}"/><path fill="none" stroke="${PAPER}" stroke-width="8" d="M96 210h.1M150 232h.1M196 200h.1"/>`,
    speech: () => `<rect x="84" y="18" width="132" height="264" rx="38" fill="var(--prop-dark, var(--ink))"/><circle cx="150" cy="68" r="32" fill="${RED}"/><circle cx="150" cy="150" r="32" fill="${GOLD}"/><circle cx="150" cy="232" r="32" fill="${GREEN}"/>`,
    exam: () => `<path fill="${PAPER}" d="M54 24h144l50 50v202H54z"/><path fill="${BLUE}" d="M198 24v50h50z"/><path stroke-width="11" d="M88 116h122M88 156h122M88 196h70"/><path fill="none" stroke="#0a8f57" stroke-width="18" d="M170 224l20 22 42-52"/>`,
    stopwatch: () => `<path fill="${RED}" d="M126 14h48v38h-48zM232 58l28 26-20 20-26-26z"/><circle cx="150" cy="168" r="112" fill="${GOLD}"/><circle cx="150" cy="168" r="82" fill="${PAPER}"/><path stroke-width="13" d="M150 168l38-46"/><path d="M150 100v12M150 224v12M82 168h12M206 168h12"/>`,
    clock: () => `<circle cx="150" cy="150" r="124" fill="${GREEN}"/><circle cx="150" cy="150" r="94" fill="${PAPER}"/><path stroke-width="15" d="M150 150V88M150 150l44 28"/><path d="M150 68v8M150 224v8M68 150h8M224 150h8"/>`,
    days: () => `<rect x="34" y="50" width="232" height="218" rx="26" fill="${PAPER}"/><path fill="${RED}" d="M34 110V76q0-26 26-26h180q26 0 26 26v34z"/><path stroke-width="18" d="M92 30v40M208 30v40"/><text x="150" y="226" font-size="104">25</text>`,
  });

  root.BOXART = { RACERS, posed, racer, SUITS, CUP };
})(window);
