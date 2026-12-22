/* All artwork, drawn in code: the light-bulb logo, and simple props with one thick outline. No image files, no people. */
(function (root) {
  'use strict';

  /* ---- The sign: real letters, a solid side, and a bulb every few steps along each stroke ---- */
  const SIGN = [42,-130,42,-111,42,-92,42,-73,42,-54,42,-35,42,-16,130,-131,130,-112,130,-93,130,-75,130,-56,132,-37,142,-22,160,-18,103,-102,160,-102,230,-134,221,-117,211,-101,381,-105,363,-109,344,-110,325,-110,307,-106,291,-96,285,-79,299,-67,317,-63,336,-60,354,-58,372,-53,387,-41,384,-24,368,-15,349,-11,330,-11,312,-11,293,-13,276,-21,565,-134,584,-131,599,-121,610,-105,615,-87,616,-68,613,-49,606,-32,592,-19,574,-13,556,-13,538,-19,524,-32,517,-49,514,-68,515,-87,520,-105,531,-121,546,-131,680,-103,680,-85,680,-67,680,-50,680,-32,680,-14,713,-90,727,-100,743,-97,753,-83,754,-66,754,-49,754,-31,754,-14,829,-134,829,-117,829,-101,829,-84,829,-68,827,-14];
  const text = (cls, x, y, size, words) => `<text class="${cls}" x="${x}" y="${y}" font-size="${size}">${words}</text>`;
  function sign() {
    const letters = (cls) => text(cls, 0, 0, 200, 'It’s On!') + text(cls + ' small', 150, -152, 104, 'Oh,');
    const side = Array.from({ length: 14 }, (_, i) => `<use href="#sign-side" fill="var(--ink)" x="${(i + 1) * 1.05}" y="${(i + 1) * 1.35}"/>`).join('');
    const bulbs = Array.from({ length: SIGN.length / 2 }, (_, i) => `<circle cx="${SIGN[i * 2]}" cy="${SIGN[i * 2 + 1]}" r="5.6" style="--i:${i};--n:${i % 3}"/>`).join('');
    return `<svg class="sign" viewBox="0 -240 885 268" aria-hidden="true"><defs><g id="sign-side">${letters('side')}</g></defs>${side}${letters('face')}<g class="lamps">${bulbs}</g></svg>`;
  }

  /* ---- Props. Every picture is 300 x 300 with the same outline, so they read as one set. ---- */
  const HAT = `<path fill="#e02347" d="M14 74C20 34 46 8 78 12c22 3 34 26 28 44-6-12-16-16-24-15 8 10 14 20 16 33z"/><rect x="4" y="66" width="104" height="26" rx="13" fill="var(--paper)"/><circle cx="106" cy="60" r="13" fill="var(--paper)"/>`;
  const hat = (x, y, scale, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${HAT}</g>`;
  const bulbs = (points) => points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#d98f00" stroke-width="4"/>`).join('');
  const snowcap = (d) => `<path fill="#fff" stroke-width="6" d="${d}"/>`;
  const RED = '#ff7267', DARK = 'var(--prop-dark, var(--ink))';

  const PROPS = {
    song: (xmas) => `<g transform="rotate(32 150 150)">
        <path fill="${DARK}" d="M122 149h56l-9 122q-19 10-38 0z"/><path stroke="var(--gold)" d="M142 193l3 55"/>
        <rect x="109" y="145" width="82" height="30" rx="12" fill="var(--gold)"/>
        <rect x="88" y="20" width="124" height="136" rx="57" fill="var(--paper)"/>
        <path fill="none" stroke-width="11" d="M99 62h33m36 0h33M90 87h42m36 0h42M98 112h34m36 0h34"/>
        ${xmas ? hat(72, -34, 1.35, -2) : ''}</g>`,
    bingo: (xmas) => `${xmas ? '<path fill="none" stroke="var(--gold)" d="M220 24V2M125 74V2"/>' : ''}
      <g transform="rotate(13 220 84)">${xmas ? '<rect x="203" y="10" width="34" height="22" rx="5" fill="var(--paper)"/>' : ''}
        <circle cx="220" cy="84" r="61" fill="${RED}"/><circle cx="220" cy="84" r="40" fill="var(--paper)" stroke="none"/><text x="220" y="102" font-size="49">7</text></g>
      <g transform="rotate(-12 125 178)">${xmas ? '<rect x="101" y="58" width="48" height="28" rx="6" fill="var(--paper)"/>' : ''}
        <circle cx="125" cy="178" r="103" fill="var(--gold)"/><circle cx="125" cy="178" r="75" fill="var(--paper)" stroke-width="5"/>
        <text x="125" y="161" font-size="40">G</text><text x="125" y="222" font-size="72">52</text></g>`,
    bring: (xmas) => (xmas ? `<path stroke="var(--paper)" stroke-width="11" d="M42 126h46m-69 31h56m-30 31h23"/>
      <g transform="translate(5 0) scale(.96) rotate(18 163 150)">
        <path fill="var(--paper)" d="M104 52h105v118l58 33a39 39 0 0 1-39 68l-98-55q-26-15-26-46z"/>
        <path fill="${RED}" d="M104 84h105v24H104zM104 160q52 0 52 71l-26-15q-26-15-26-46zM249 193l18 10a39 39 0 0 1-39 68l-18-10q-3-45 39-68z"/>
        <rect x="95" y="19" width="123" height="44" rx="11" fill="var(--gold)"/></g>`
      : `<path stroke="var(--paper)" stroke-width="11" d="M20 118h42M6 152h40M22 186h26"/>
      <g transform="translate(12 20) scale(.9) rotate(-10 170 170)">
        <path fill="var(--paper)" d="M78 104q-2-14 12-14 20 14 44 2l22-22q9-8 18 2l50 56q22 12 44 17 26 7 26 38v23H76q-10-52 2-102z"/>
        <path fill="${RED}" d="M76 206q-6-30-3-62 40 8 44 62zM294 206v-23q0-14-6-23-34 4-42 46z"/>
        <path stroke-width="9" d="M163 108l24-20M181 128l24-20M199 148l24-20"/>
        <path fill="var(--gold)" d="M66 206h236v14q0 20-20 20H86q-20 0-20-20z"/></g>`),
    ynm: (xmas) => `<g transform="rotate(7 185 74)">
        <path fill="${DARK}" d="M121 23h125q28 0 28 28v39q0 27-28 27h-18l6 28-39-28h-74q-27 0-27-27V51q0-28 27-28z"/>
        <text x="184" y="89" font-size="54" class="yes">Yes</text>${xmas ? snowcap('M98 40Q100 16 124 16h122q26 0 30 24-12 12-22 0-12 14-24 1-12 12-24-1-14 14-26 0-12 13-24 1-12 12-24-1-14 14-28 0-10 11-26 0z') : ''}</g>
      <g transform="rotate(-9 90 145)">
        <path fill="var(--paper)" d="M45 94h88q25 0 25 25v36q0 25-25 25H87l-35 24 5-24H45q-25 0-25-25v-36q0-25 25-25z"/>
        <text x="89" y="155" font-size="51">No</text></g>
      <g transform="rotate(-5 169 229)">
        <rect x="60" y="192" width="218" height="81" rx="25" fill="#c71747"/><text x="169" y="247" font-size="43" class="light">Maybe</text>
        ${xmas ? snowcap('M58 208Q62 186 86 186h166q24 0 28 22-14 12-26 0-12 13-26 0-14 14-28 0-12 12-26 0-14 13-28 0-14 13-28 0-14 14-28 0-14 12-32 0z') : ''}</g>`,

    home: () => `<rect x="66" y="126" width="168" height="130" fill="var(--gold)"/><rect x="196" y="50" width="30" height="60" fill="var(--paper)"/>
      <path fill="${RED}" d="M150 38 272 140q6 8-3 14l-14 10L150 78 45 164l-14-10q-9-6-3-14z"/>
      <path fill="var(--paper)" d="M126 256v-66q0-10 10-10h28q10 0 10 10v66z"/><path stroke-width="10" d="M160 222v.1"/>`,
    work: () => `<path fill="none" stroke-width="16" d="M112 96V74q0-20 20-20h36q20 0 20 20v22"/>
      <rect x="32" y="94" width="236" height="160" rx="24" fill="var(--gold)"/><path fill="${RED}" d="M32 118q0-24 24-24h188q24 0 24 24v38q-56 26-118 26T32 156z"/>
      <rect x="129" y="160" width="42" height="44" rx="8" fill="var(--paper)"/>`,
    everyday: () => `<path fill="var(--gold)" d="M150 30a86 86 0 0 1 50 156q-14 10-14 28h-72q0-18-14-28A86 86 0 0 1 150 30z"/>
      <path fill="none" d="M122 128l16 20 12-18 12 18 16-20M138 148v62M162 148v62"/><path fill="var(--paper)" d="M112 214h76v24q0 28-38 28t-38-28z"/><path d="M114 238h72"/>`,
    christmas: () => `<rect x="130" y="230" width="40" height="42" fill="${RED}"/><path fill="#12a071" d="M150 40 206 116h-22l46 62h-26l50 60H46l50-60H70l46-62H94z"/>
      ${bulbs([[150, 92], [124, 146], [172, 158], [100, 212], [150, 206], [202, 212]])}<path fill="var(--gold)" d="M150 10l9 19 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3z"/>`,

    trophy: (xmas) => `<path fill="none" stroke-width="30" d="M92 66H50q0 74 58 78M208 66h42q0 74-58 78"/><path fill="none" stroke="var(--gold)" stroke-width="14" d="M92 66H50q0 74 58 78M208 66h42q0 74-58 78"/>
      <path fill="var(--gold)" d="M136 176h28l6 46h-40z"/><path fill="var(--gold)" d="M82 40h136v66q0 80-68 80t-68-80z"/>
      <path fill="${RED}" d="M92 222h116q10 0 10 10v34H82v-34q0-10 10-10z"/>
      ${bulbs([[104, 66], [127, 66], [150, 66], [173, 66], [196, 66]])}${xmas ? hat(76, -40, 1.3, 0) : ''}`,
  };
  const picture = (name, xmas = false) => `<svg class="art" viewBox="${xmas ? '-6 -34 312 334' : '0 0 300 300'}" aria-hidden="true"><g stroke="var(--ink)" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">${PROPS[name](xmas)}</g></svg>`;

  root.ART = { sign, picture, props: PROPS };
})(window);
