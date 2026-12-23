/* Bingo: calling, the number board, and checking cards, printed here or bought somewhere else. */
(function (root) {
  'use strict';
  const { LOGIC: L, CAGE } = root, esc = L.esc;
  const AUTO_SECS = 8, SHOWN = 3, BIG_LIST = 48, RECENT = 12;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)'), finger = root.matchMedia('(pointer: coarse)');
  let H = null, typed = '', heard = null; // heard: numbers that were all called, waiting for the host to look at the card
  const connect = (host) => { H = host; };

  const opts = () => H.S.opts.bingo;
  const kind = (g = H.S.g) => (g && g.kind) || 'ours'; // a game saved before bought cards existed has no kind
  const byHand = (g) => g.by === 'hand';
  const total = (g) => (kind(g) === 'list' ? g.items.length : L.KINDS[kind(g)].balls);
  const called = (g = H.S.g) => g.order.slice(0, g.n);
  const name = (n, g = H.S.g) => L.ballName(kind(g), n, g.items);
  const rule = (g) => g.rule || L.ruleOf(opts());

  function fresh() {
    const o = opts(), k = L.kindOf(o), items = k === 'list' ? L.bingoItems(o.list) : null, by = k !== 'ours' && k !== 'list' && o.by === 'hand' ? 'hand' : 'screen';
    const size = items ? items.length : L.KINDS[k].balls;
    typed = '';
    return { type: 'bingo', phase: 'play', kind: k, by, rule: L.ruleOf(o), items, order: by === 'hand' ? [] : L.shuffle(Array.from({ length: size }, (_, i) => i + 1)), n: 0, winners: [] };
  }
  function ready() {
    if (L.kindOf(opts()) !== 'list' || L.bingoItems(opts().list).length >= L.MIN_ITEMS) return true;
    H.toast(`Paste the call list from your cards: at least ${L.MIN_ITEMS} lines`);
    return false;
  }

  /* ---- Calling ---- */
  const ROLL_MS = 750, LANDED_MS = 250, CAGE_SECS = 1.3; // a ball marked by hand rolls in before the host reads it; one from the cage is already there
  let saying = 0;
  function say(intro, wait = 0) {
    const g = H.S.g, n = g.order[g.n - 1];
    clearTimeout(saying);
    if (!g.n || !opts().voice) return;
    saying = setTimeout(() => { if (H.S.g === g && g.order[g.n - 1] === n) root.FX.call(kind(g), n, name(n, g), intro); }, wait);
  }
  /* The next number. held: the balls keep shaking until letGo(). A tap, a click and auto-call give a short roll. */
  function call(held = false) {
    const g = H.S.g;
    if (CAGE.rolling) return;
    if (byHand(g)) return H.toast('Draw a ball, then tap its number here');
    if (g.n >= total(g)) { H.S.timer = null; if (opts().voice) root.FX.say('all'); return H.toast('Everything has been called'); }
    if (document.hidden || (calm.matches && !held)) return show(0);
    H.S.timer = null; // auto-call counts again from the next number
    clearTimeout(saying); // the last number isn't read over the new roll
    CAGE.start({
      held, left: total(g) - g.n, done: show, word: kind(g) === 'list' ? 'Let go to see it!' : 'Let go to see the number!',
      alive: () => H.S.g === g && H.S.view === 'game' && document.getElementById('modal').hidden,
      off: () => { if (H.S.g === g && H.S.view === 'game' && opts().auto && !H.S.timer) H.wait(opts().auto); },
    });
  }
  function show(big) {
    const g = H.S.g;
    if (opts().auto) H.wait(opts().auto); // undo brings this clock back
    H.act(() => {
      g.n++;
      if (!big) root.FX.play('ball');
      say(g.n === 1 ? 'first' : '', big ? LANDED_MS : ROLL_MS);
      if (opts().auto && g.n < total(g)) H.start(opts().auto - (big ? CAGE_SECS : 0)); else H.S.timer = null;
    });
    if (big) CAGE.land(document.querySelector('#stage :is(.ball, .callcard)'), big);
  }
  function mark(v) { // real balls: the host tells the screen what came out
    const g = H.S.g, n = Number(v);
    typed = '';
    if (!byHand(g)) return;
    if (!Number.isInteger(n) || n < 1 || n > total(g)) { H.toast(`Numbers go from 1 to ${total(g)}`); return H.render(); }
    if (called(g).includes(n)) { H.toast(`${name(n)} is already marked. Press U to undo the last one.`); return H.render(); }
    H.act(() => { g.order = [...called(g), n]; g.n++; root.FX.play('ball'); say('', ROLL_MS); });
  }
  function auto(v) {
    H.change(() => {
      opts().auto = v;
      const g = H.S.g;
      if (H.S.view === 'game' && g.type === 'bingo') { if (v && g.n < total(g)) H.start(v); else H.S.timer = null; }
    });
  }
  const NEXT = [' ', 'enter', 'pagedown']; // the keys that call a number, for as long as they are down
  function keyUp(k) { if (NEXT.includes(k)) CAGE.letGo(); }
  function key(k) {
    const g = H.S.g;
    if (!/^(\d|backspace|enter| )$/.test(k)) typed = ''; // half a number never waits for later
    if (CAGE.rolling) { if (k === 'u') CAGE.stop(); else if (k === 'b') openCheck(); else if (k === 'a') auto(opts().auto ? 0 : AUTO_SECS); return true; } // U puts the balls back, and the last number stays
    if (k === 'b') openCheck();
    else if (k === 'r') say('again');
    else if (k === 'a' && !byHand(g)) auto(opts().auto ? 0 : AUTO_SECS);
    else if (byHand(g) && /^\d$/.test(k)) { typed = (typed + k).slice(-2); H.render(); }
    else if (byHand(g) && typed && k === 'backspace') { typed = typed.slice(0, -1); H.render(); }
    else if (byHand(g) && typed && (k === 'enter' || k === ' ')) mark(typed);
    else if (!byHand(g) && NEXT.includes(k)) call(true);
    else return false;
    return true;
  }

  /* ---- Checking a winner ---- */
  function openCheck() {
    CAGE.stop();
    heard = null;
    typed = '';
    H.modal('check');
    if (opts().voice) root.FX.say('check');
  }
  function check() {
    const g = H.S.g, value = document.getElementById('cardno').value;
    let c;
    if (kind(g) === 'ours') {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > L.MAX_CARD) return H.checked({ error: `Type the card number printed on the card, from 1 to ${L.MAX_CARD}.` });
      c = { no: n, ...L.checkCard(n, called(), rule(g)), again: g.winners.some((w) => w.no === n) };
    } else {
      c = { text: value, ...L.judge(L.readBack(kind(g), value, called()), rule(g)) };
      if (!c.read.length) return H.checked({ error: 'Type the numbers they read out, with spaces between them.' });
      if (c.win) { // the screen can't see a bought card, so the host has the last word
        heard = c;
        root.FX.play('good');
        return H.checked({ ...c, win: false, ask: true });
      }
    }
    result(c);
  }
  /* Bingo is for everybody in the room: a win is remembered and celebrated, and never touches the scores. */
  function result(c) {
    const won = c.win && !c.again;
    if (won) H.act(() => { H.S.g.winners = [...H.S.g.winners, { no: c.no || null }]; }); // auto-call waits behind the pop-up and carries on after it
    root.FX.play(won ? 'win' : 'bad');
    if (opts().voice) root.FX.say(won ? 'win' : 'nope');
    if (won) H.party(140);
    H.checked(c);
  }
  const trust = () => result(heard || { win: true, read: [], trusted: true });

  /* ---- Screens ---- */
  function recent(g) { // a long list is too small to read from the couch, so the last calls get the room
    const now = called(g).slice(-RECENT).reverse();
    return `<div class="board words-board recent" style="--rows:${RECENT / 3};--cols:3">${now.map((n, i) => `<span class="cell ${i ? 'hit' : 'now'}">${esc(name(n))}</span>`).join('')}</div>`;
  }
  function board(g) {
    const k = kind(g), hit = new Set(called(g)), cur = g.n ? g.order[g.n - 1] : 0, tag = byHand(g) ? 'button' : 'span';
    const cell = (n, text = n) => `<${tag} class="cell ${n === cur ? 'now' : hit.has(n) ? 'hit' : ''}" ${byHand(g) ? `data-a="bmark" data-v="${n}"` : ''}>${text}</${tag}>`;
    if (k === 'list') return `<div class="board words-board ${g.items.length > BIG_LIST ? 'dense' : ''}" style="--rows:${Math.ceil(g.items.length / (g.items.length > BIG_LIST ? 6 : g.items.length > 24 ? 5 : 4))};--cols:${g.items.length > BIG_LIST ? 6 : g.items.length > 24 ? 5 : 4}">${g.items.map((w, i) => cell(i + 1, esc(w))).join('')}</div>`;
    if (k === '90') return `<div class="board ninety">${Array.from({ length: 90 }, (_, i) => cell(i + 1)).join('')}</div>`;
    return `<div class="board">${L.LETTERS.map((l, r) => `<div><h3>${l}</h3>${Array.from({ length: 15 }, (_, i) => cell(r * 15 + i + 1)).join('')}</div>`).join('')}</div>`;
  }
  function ball(g) {
    const cur = g.n ? g.order[g.n - 1] : 0, k = kind(g);
    if (typed) return `<div class="ball wait"><div><b>${typed}</b><em>Enter</em></div></div>`;
    if (!cur) return `<div class="ball wait"><div>${byHand(g) ? 'Tap your first number' : k === 'list' ? 'First one?' : 'First number?'}</div></div>`;
    if (k === 'list') return `<button class="callcard" data-a="bagain" title="Say it again (R)"><span class="word fit">${esc(name(cur))}</span></button>`;
    return `<button class="ball" data-a="bagain" title="Say it again (R)" aria-label="${name(cur)}. Say it again"><div>${k === '90' ? '' : `<small>${L.letterOf(cur)}</small>`}<b>${cur}</b></div></button>`;
  }
  function play() {
    const g = H.S.g, o = opts(), k = kind(g), done = g.n >= total(g), long = k === 'list' && g.items.length > BIG_LIST, lasts = long ? [] : called(g).slice(0, -1).slice(-SHOWN).reverse();
    const mid = `<div class="bingo k-${k}"><div>${ball(g)}<div class="lasts" aria-label="Before that">${lasts.map((n) => `<span>${esc(name(n))}</span>`).join('')}${g.n || byHand(g) ? '' : `<b>Hold ${finger.matches ? 'the button' : 'Space'} to shake the balls</b>`}</div></div>${long ? recent(g) : board(g)}</div>`;
    const ctl = (byHand(g) ? '' : H.btn('auto', o.auto ? `Stop auto-call (${o.auto}s)` : 'Auto-call', { k: 'A', v: o.auto ? 0 : AUTO_SECS }))
      + H.btn('check', 'Someone shouted Bingo!', { k: 'B', c: 'yes' })
      + (byHand(g) ? '<span class="say">Tap the number you drew, or type it.</span>' : H.btn('next', k === 'list' ? 'Next one' : 'Next number', { k: 'Space', c: 'go', off: done }))
      + (g.winners.length ? H.btn('finish', `Finish (${g.winners.length} ${g.winners.length === 1 ? 'winner' : 'winners'})`) : '');
    return { title: `${L.RULES[rule(g)].label} wins. ${g.n} of ${total(g)} called`, mid, ctl };
  }
  function rules() {
    const o = opts(), k = L.kindOf(o);
    if (k === 'ours') return ['Print cards first. Every card has its own number.', 'Press Space for the next number, or hold it to shake the balls.', 'Someone shouts Bingo? Type in their card number to check it.'];
    return ['Hand out the cards you already have.', o.by === 'hand' && k !== 'list' ? 'Draw your own balls and tap each number. The screen shows and says it.' : `The screen calls the ${k === 'list' ? 'words' : 'numbers'} and keeps track of them.`,
      k === 'list' ? 'Someone shouts Bingo? Check their card against the board.' : 'Someone shouts Bingo? Type the numbers they read out to check them.'];
  }
  function listNote(text) {
    const n = L.bingoItems(text, Infinity).length;
    return n > L.MAX_ITEMS ? `${n} on the list. Only the first ${L.MAX_ITEMS} are used.` : `${n} on the list. One per line.`;
  }
  function options() {
    const o = opts(), k = L.kindOf(o), r = L.ruleOf(o), chip = H.chip, hand = o.by === 'hand' && k !== 'ours' && k !== 'list';
    return `<div class="field"><b>Which cards?</b><div class="chips">${Object.entries(L.KINDS).sort(([a]) => (a === 'ours' ? -1 : 0)).map(([id, x]) => chip('bcards', id, x.label, k === id)).join('')}</div></div>
      ${k === 'list' ? `<div class="field"><b><label for="blist">Paste the call list from your cards</label> <span class="hint" id="blistn">${listNote(o.list)}</span></b><textarea id="blist" data-bingo="list" placeholder="Snowman&#10;Candy cane&#10;Reindeer">${esc(o.list || '')}</textarea></div>` : ''}
      ${k === '75' || k === '90' ? `<div class="field"><b>Who draws the numbers?</b><div class="chips">${chip('bby', 'screen', 'The screen', !hand)}${chip('bby', 'hand', 'We have our own balls', hand)}</div></div>` : ''}
      <div class="field"><b>How to win <span class="hint">${L.RULES[r].hint}</span></b><div class="chips">${L.KINDS[k].rules.map((id) => chip('pattern', id, L.RULES[id].label, r === id)).join('')}</div></div>
      <div class="pair">${hand ? '' : `<div class="field"><b>Call by itself?</b><div class="chips">${[0, 5, 8, 12, 20].map((n) => chip('auto', n, n ? `${n}s` : 'No', o.auto === n)).join('')}</div></div>`}
      <div class="field"><b>Read aloud?</b><div class="chips">${chip('voice', '1', 'Yes', o.voice)}${chip('voice', '', 'No', !o.voice)}</div></div></div>
      ${k === 'ours' ? `<div>${H.btn('print', 'Print bingo cards', { c: 'flat' })}</div>` : ''}`;
  }
  function modal(c) {
    const g = H.S.g, k = kind(g), ours = k === 'ours', keep = H.btn('close', 'Keep calling');
    if (k === 'list' && !(c && c.win)) return `<h2>Is it really Bingo?</h2><p>Check their card. Everything called so far is lit.</p>${board(g)}<div class="row">${keep}${H.btn('btrust', 'It’s a real Bingo', { c: 'go' })}</div>`;
    const field = ours ? `<input type="number" id="cardno" min="1" max="${L.MAX_CARD}" inputmode="numeric" placeholder="Card number" aria-label="Card number" value="${c && c.no ? c.no : ''}">`
      : `<input type="text" id="cardno" class="long" inputmode="text" autocomplete="off" placeholder="7 22 31 52 70" aria-label="Numbers they read out" value="${esc((c && c.text) || '')}">`;
    const form = `<div class="row checkrow">${field}${H.btn('docheck', 'Check', { k: 'Enter', c: 'go' })}</div>`;
    if (!c || c.error) return `<h2>Is it really Bingo?</h2><p>${ours ? 'Type the number printed on their card.' : `Type the numbers they read out. ${L.RULES[rule(g)].label}: ${L.RULES[rule(g)].hint}.`}</p>${form}${c ? `<p role="alert"><b>${c.error}</b></p>` : ''}<div class="row">${keep}${ours ? '' : H.btn('btrust', 'I checked it myself')}</div>`;
    const won = c.win && !c.again;
    if (c.ask) return `<h2>All ${c.read.length} were called</h2><div class="readback wide">${c.read.map((x) => `<span class="ok">${esc(x.name)}</span>`).join('')}</div>
      <p>Now look at the card. ${L.RULES[rule(g)].label}: ${L.RULES[rule(g)].hint}. Is that what they have?</p><div class="row">${keep}${H.btn('btrust', 'Yes, it’s Bingo!', { k: 'Enter', c: 'go' })}</div>`;
    const left = ours ? `<div class="card">${L.LETTERS.map((l) => `<b>${l}</b>`).join('')}${c.cells.map((n, i) => `<span class="${c.win && c.set.includes(i) ? 'w' : c.marked[i] ? 'm' : ''} ${n ? '' : 'f'}">${n || 'Free'}</span>`).join('')}</div>`
      : `<div class="readback">${c.read.map((x) => `<span class="${x.called ? 'ok' : 'no'}">${esc(x.name)}<small>${x.called ? 'called' : x.real ? 'not called' : 'no such number'}</small></span>`).join('')}</div>`;
    const wrong = ours ? '' : c.read.filter((x) => !x.called).map((x) => x.name);
    const text = won ? `${ours ? `Card ${c.no} is a real winner.` : c.trusted ? 'You checked it.' : 'Every number was called.'}`
      : ours ? (c.again ? `Card ${c.no} has already won this game.` : `Card ${c.no} still needs ${c.need.map((n) => `${L.letterOf(n)} ${n}`).slice(0, 4).join(', ')}${c.need.length > 4 ? ` and ${c.need.length - 4} more` : ''}.`)
        : wrong.length ? `Not called: ${wrong.slice(0, 4).map(esc).join(', ')}.` : `That’s ${c.read.length} ${c.read.length === 1 ? 'number' : 'numbers'}. ${L.RULES[rule(g)].label} needs at least ${c.least}.`;
    return `<div class="verdict ${c.trusted ? 'solo' : ''}">${c.trusted ? '' : left}<div class="field" style="gap:16px"><h2 class="${won ? 'huge' : ''}">${won ? 'BINGO!' : c.win ? 'Already won!' : 'Not yet!'}</h2><p>${text}</p>
      ${won ? `<p class="nth">Winner number ${g.winners.length}</p><div class="row">${keep}${H.btn('finish', 'Finish the game', { c: 'go' })}</div>` : `${form}<div>${keep}</div>`}</div></div>`;
  }
  function results() {
    const won = H.S.g.winners, n = won.length;
    return `<div class="play"><div class="top"><h1>After Bingo</h1>${H.sys()}</div>
      <div class="mid winners ${n > 6 ? 'lots' : ''}"><div class="huge big ${n ? 'pts' : 'words'}">${n ? 'BINGO!' : 'No winner'}</div><div class="say">${n ? `${n} ${n === 1 ? 'winner' : 'winners'}. Give them a hand!` : 'Nobody filled a card this time.'}</div>
        <ol class="wincards">${won.map((w, i) => `<li style="--i:${i}"><b>${i + 1}</b>${w.no ? `Card ${w.no}` : 'Winner'}</li>`).join('')}</ol></div>
      <div class="ctl">${H.btn('undo', 'Undo', { k: 'U' })}${H.btn('next', 'Back to games', { k: 'Space', c: 'go' })}</div></div>`;
  }
  function input(el) {
    opts().list = el.value;
    document.getElementById('blistn').textContent = listNote(el.value);
    H.save();
  }
  const actions = {
    bcards: (v) => H.change(() => { opts().cards = v; opts().pattern = L.ruleOf(opts()); }), bby: (v) => H.change(() => { opts().by = v; }),
    check: openCheck, bmark: mark, bagain: () => say('again'), btrust: trust, auto: (v) => auto(+v), docheck: check,
  };
  root.BINGO = { DEFAULTS: { pattern: 'line', auto: 0, voice: true, cards: 'ours', by: 'screen', list: '' }, connect, fresh, ready, call, key, keyUp, play, rules, options, modal, results, input, actions, screenKey: () => typed, forget: () => { typed = ''; } };
})(window);
