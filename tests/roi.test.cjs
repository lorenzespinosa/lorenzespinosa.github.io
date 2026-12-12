'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(process.env.SITE_ROOT || path.join(__dirname, '..'), file), 'utf8');
const html = read('index.html').split('<section id="roi"')[1].split('</section>')[0];
const source = read('js/roi.js');
const css = read('styles/home.css');
const reduceRule = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g;
const reducedCss = [...css.matchAll(reduceRule)].map(([, rules]) => rules).join('\n');
const defaultCss = css.replace(reduceRule, '');
const elapsedIds = ['cElapsed', 'cElapsedPaused'];

// Model only the readout's display rules, not general CSS layout or an accessibility tree.
function elapsedIsDisplayed(id, reduce) {
  const rules = defaultCss + (reduce ? reducedCss : '');
  const displays = [...rules.matchAll(new RegExp(`#${id}\\s*\\{[^}]*?\\bdisplay:\\s*(\\w+)`, 'g'))];
  return displays.at(-1)?.[1] !== 'none';
}

function element(tag = '', text = '') {
  const events = {};
  const classes = new Set(/class="([^"]*)"/.exec(tag)?.[1].split(' '));
  return {
    tag, children: [], dataset: {}, value: /value="([^"]*)"/.exec(tag)?.[1] || '',
    get textContent() { return text; },
    set textContent(value) { this.children = []; text = value; },
    classList: {
      toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
      contains: key => classes.has(key), remove: key => classes.delete(key),
    },
    addEventListener(type, fn) { events[type] = fn; },
    fire(type, target = this) { events[type]?.({ target }); },
    appendChild(child) { this.children.push(child); },
    setAttribute(key, value) { this[key] = String(value); },
    removeAttribute(key) { delete this[key]; },
    closest() { return this; },
    querySelector(selector) {
      return this.children.find(b => selector.includes('aria-pressed') ?
        b['aria-pressed'] === 'true' : b.classList.contains('on'));
    },
  };
}

function calculator({ reduce = false, markup = html, start = true, hidden = false } = {}) {
  const el = { roi: element() };
  for (const [, tag, id, text] of markup.matchAll(/(<[^>]+ id="([^"]+)"[^>]*>)([^<]*)/g)) {
    el[id] = element(tag, text);
  }
  for (const [tag, key, value, pressed] of markup.matchAll(/<button [^>]*data-([vp])="(\w+)"[^>]*aria-pressed="(\w+)"[^>]*>/g)) {
    const b = element(tag);
    b.dataset[key] = value;
    b['aria-pressed'] = pressed;
    el[key === 'v' ? 'cProc' : 'cPeriod'].appendChild(b);
  }
  const frames = new Map(), timers = new Map(), storage = new Map();
  const observed = new Set();
  let serial = 0, observer, now = 0, threshold;
  el.cElapsed.checkVisibility = options => !options.opacityProperty || !el.cElapsed.buildHidden;
  const motion = Object.assign(element(), { matches: reduce });
  const document = Object.assign(element(), {
    hidden,
    getElementById: id => el[id], createElement: () => element(),
  });
  Object.defineProperty(document, 'visibilityState', { get: () => document.hidden ? 'hidden' : 'visible' });
  if (start) vm.runInNewContext(source, {
    document, performance: { now: () => now }, matchMedia: () => motion,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, v) => storage.set(key, v) },
    setTimeout(fn, ms) { timers.set(++serial, { fn, ms }); return serial; },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial; },
    cancelAnimationFrame: id => frames.delete(id),
    IntersectionObserver: class {
      constructor(fn, options) { observer = fn; threshold = options?.threshold ?? 0; }
      observe(node) { observed.add(node); }
    },
  });
  return {
    el, timers, frames, storage, threshold,
    intersect(counter, section = counter) {
      observer?.([...observed].map(target => {
        const id = elapsedIds.find(id => target === el[id]);
        const displayed = !id || elapsedIsDisplayed(id, motion.matches);
        const ratio = displayed ? (id ? counter : section) : 0;
        return { target, isIntersecting: ratio > 0, intersectionRatio: ratio,
          boundingClientRect: { width: displayed ? 40 : 0, height: displayed ? 18 : 0 } };
      }));
    },
    visibility(hidden) { document.hidden = hidden; document.fire('visibilitychange'); },
    setReduced(value, notify = true) { motion.matches = value; if (notify) motion.fire('change'); },
    readoutText() {
      return elapsedIds.filter(id => el[id] && elapsedIsDisplayed(id, motion.matches))
        .map(id => el[id].textContent).join('');
    },
    frame(ms) {
      now = ms;
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach(fn => fn(ms));
    },
    input(id, value) { el[id].value = String(value); el[id].fire('input'); },
    choose(id, value) {
      const group = el[id];
      group.fire('click', group.children.find(b => Object.values(b.dataset).includes(value)));
      checkSelection(group, value);
    },
  };
}

function checkSelection(group, value) {
  for (const b of group.children) {
    const selected = Object.values(b.dataset).includes(value);
    assert.equal(b['aria-pressed'], String(selected));
    assert.equal(b.classList.contains('on'), selected);
  }
}

test('markup and initialization agree on one process at five hours and $45', () => {
  for (const start of [false, true]) {
    const { el } = calculator({ start });
    assert.equal(el.cHours.value, '5');
    assert.equal(el.cRate.value, '45');
    checkSelection(el.cProc, '1');
    checkSelection(el.cPeriod, 'yearly');
    assert.deepEqual(['cHoursV','cRateV','cBig','cPeriodLbl','cFte','c5'].map(id => el[id].textContent),
      ['5h','$45','$11,700','yearly','0.1x FTE','$58,500']);
  }
  assert.match(html, /Estimated manual labor cost/);
  assert.match(html, /Manual labor cost comparison/);
  assert.doesNotMatch(html, /Saved ROI scenarios/);
  assert.match(html, /not a promise of savings/);
});

test('initialization reads selected buttons from markup', () => {
  const markup = html.replace('data-v="1"', 'data-v="7"').replace('data-p="yearly"', 'data-p="weekly"');
  assert.equal(calculator({ markup }).el.cBig.textContent, '$1,575');
});

test('each input and period updates immediately with one settled announcement', () => {
  const { el, choose, input, timers, frame, intersect } = calculator();
  intersect(1);
  input('cHours', 6);
  assert.equal(el.cBig.textContent, '$14,040');
  input('cRate', 50);
  assert.equal(el.cBig.textContent, '$15,600');
  choose('cProc', '3');
  assert.equal(el.cBig.textContent, '$46,800');
  assert.equal(el.cFte.textContent, '0.5x FTE');
  assert.equal(el.c5.textContent, '$234,000');
  for (const [period, amount] of [['weekly','$900'],['monthly','$3,897'],['yearly','$46,800']]) {
    choose('cPeriod', period);
    assert.equal(el.cPeriodLbl.textContent, period);
    assert.equal(el.cBig.textContent, amount);
  }
  assert.equal(timers.size, 1);
  const [timer] = timers.values();
  assert.equal(timer.ms, 600);
  timer.fn();
  const announced = el.cLive.textContent;
  assert.match(announced, /yearly: \$46,800.*\$234,000/);
  frame(0);
  frame(60000);
  assert.equal(el.cBig.textContent, '$46,800');
  assert.equal(el.cLive.textContent, announced);
});

test('synthetic comparison retains cents and agrees with rounded projections', () => {
  const { el, choose, input, storage } = calculator();
  for (const [hours, processes, rate, expected] of [
    [5,1,45,['$225.00','$974.25','$11,700.00']],
    [6,3,50,['$900.00','$3,897.00','$46,800.00']],
  ]) {
    el.sName.value = 'Sample ' + processes;
    el.sHours.value = String(hours);
    el.sProc.value = String(processes);
    el.sRate.value = String(rate);
    el.sSave.fire('click');
    const cells = el.scnBody.children.at(-1).children.slice(2,5).map(td => td.textContent);
    assert.deepEqual(cells, expected);
    input('cHours', hours);
    input('cRate', rate);
    choose('cProc', String(processes));
    ['weekly','monthly','yearly'].forEach((period, i) => {
      choose('cPeriod', period);
      assert.equal(el.cBig.textContent, cells[i].split('.')[0]);
    });
  }
  assert.equal(JSON.parse(storage.get('roi-scenarios-v1')).length, 2);
});

test('narrow comparison rows keep both named actions without a pinned cell over them', () => {
  const { el } = calculator();
  const name = 'A'.repeat(80);
  el.sName.value = name;
  el.sHours.value = '5';
  el.sProc.value = '1';
  el.sRate.value = '45';
  el.sSave.fire('click');
  const actions = el.scnBody.children[0].children.at(-1).children;
  assert.deepEqual(actions.map(b => b.textContent), ['Edit ' + name, 'Remove ' + name]);
  assert.ok(actions.every(b => b.className.split(' ').includes('scn-act')));

  // CSS guard only. Check actual hit targets at the right scroll limit in a browser.
  const narrow = [...css.matchAll(/@media\s*\(max-width:\s*(\d+)rem\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)]
    .filter(([, width]) => Number(width) >= 24).map(([, , rules]) => rules).join('\n');
  assert.match(narrow, /\.scn-table tr>:first-child\s*\{[^}]*position:\s*static/);
  assert.match(narrow, /\.scn-act\s*\{[^}]*display:\s*block/);
  // Wrapping alone lets an auto-sized table squeeze each action to a few letters.
  const actionRules = css.split('.scn-act{')[1].split('}')[0];
  assert.match(actionRules, /(?:^|;)width:max-content(?:;|$)/);
  assert.match(actionRules, /max-width:min\(12rem,55vw\)/);
  assert.match(actionRules, /min-height:44px/);
  for (const selector of ['.scn-status', '.scn-table td[data-col="0"]', '.scn-act']) {
    const rules = css.split(selector + '{')[1].split('}')[0];
    assert.match(rules, /overflow-wrap:\s*anywhere/, selector + ' must wrap long names');
  }
});

test('dynamic values use whole placement within existing reveal and snap hosts', () => {
  assert.match(html, /^ data-snap/);
  for (const host of ['calc','calc-result','scenarios']) assert.ok(html.includes('data-build="' + host + '"'));
  const { el } = calculator();
  for (const id of ['cHoursV','cRateV','cBig','cFte','c5']) {
    assert.match(el[id].tag, /data-build-op="place" data-build-whole/);
  }
  assert.match(html, /class="lbl" data-build-op="place" data-build-whole/);
  assert.match(read('styles/home.css'), /@media \(max-width:900px\).*\.calc-result/);
});

test('elapsed cents move independently at the current annual rate, outside live status', () => {
  const { el, frame, intersect, choose, input, timers } = calculator();
  assert.match(html, /<p class="bleed" data-build-op="place" data-build-whole>Estimated cost while visible: .*<span id="cElapsed">\$0\.00<\/span>.* \(resets offscreen\)<\/p>/);
  assert.match(html, /id="cLive" role="status" aria-live="polite"><\/p>/);
  assert.match(read('styles/home.css'), /#cElapsed\{[^}]*tabular-nums/);
  intersect(1);
  frame(0);
  frame(60000);
  assert.equal(el.cElapsed.textContent, '$0.02');
  assert.equal(el.cBig.textContent, '$11,700');
  assert.equal(el.cLive.textContent, '');
  assert.equal(timers.size, 0);
  choose('cProc', '3');
  input('cHours', 6);
  input('cRate', 50);
  choose('cPeriod', 'monthly');
  frame(120000);
  assert.equal(el.cElapsed.textContent, '$0.11');
  assert.equal(el.cBig.textContent, '$3,897');
});

test('inputs, comparisons and hidden build pieces do not run the elapsed clock', () => {
  const { el, frame, intersect, frames } = calculator();
  intersect(0, 0.35);
  frame(0);
  frame(60000);
  assert.equal(el.cElapsed.textContent, '$0.00');
  el.cElapsed.buildHidden = true;
  intersect(1, 0.35);
  frame(120000);
  frame(180000);
  assert.equal(el.cElapsed.textContent, '$0.00');
  el.cElapsed.buildHidden = false;
  frame(240000);
  assert.equal(el.cElapsed.textContent, '$0.00');
  frame(300000);
  assert.equal(el.cElapsed.textContent, '$0.02');
  intersect(0, 0.45);
  assert.equal(frames.size, 0);
  frame(900000);
  intersect(1, 0.35);
  frame(960000);
  assert.equal(el.cElapsed.textContent, '$0.00');
});

test('small visible fractions count, tab hiding pauses, only actual re-entry resets', () => {
  const { el, frames, frame, visibility, intersect, threshold } = calculator();
  assert.ok(threshold > 0 && threshold <= 0.08);
  assert.equal(frames.size, 0);
  intersect(0.08);
  frame(0);
  frame(60000);
  visibility(true);
  assert.equal(frames.size, 0);
  frame(3600000);
  assert.equal(el.cElapsed.textContent, '$0.02');
  visibility(false);
  intersect(0.2);
  assert.equal(frames.size, 1);
  frame(3700000);
  assert.equal(el.cElapsed.textContent, '$0.02');
  frame(3760000);
  assert.equal(el.cElapsed.textContent, '$0.04');
  intersect(0);
  assert.equal(frames.size, 0);
  intersect(0.1);
  assert.equal(el.cElapsed.textContent, '$0.00');
  assert.equal(el.cBig.textContent, '$11,700');
});

test('intersection in a background tab starts no clock', () => {
  const { el, frames, frame, visibility, intersect } = calculator({ hidden: true });
  intersect(1);
  assert.equal(frames.size, 0);
  visibility(false);
  assert.equal(frames.size, 1);
  frame(3600000);
  assert.equal(el.cElapsed.textContent, '$0.00');
});

test('motion changes immediately pause and resume without charging the gap', () => {
  for (const reduce of [false, true]) {
    const { el, frames, frame, intersect, setReduced, readoutText } = calculator({ reduce });
    intersect(1);
    if (reduce) setReduced(false);
    frame(0);
    frame(60000);
    assert.equal(el.cElapsed.textContent, '$0.02');
    setReduced(true);
    assert.equal(frames.size, 0);
    assert.equal(readoutText(), 'Paused');
    frame(3600000);
    setReduced(false);
    frame(3700000);
    assert.equal(el.cElapsed.textContent, '$0.02');
    frame(3760000);
    assert.equal(el.cElapsed.textContent, '$0.04');
    assert.equal(el.cBig.textContent, '$11,700');
  }
});

test('foreground readout shows Paused without a media-query callback or visibility transition', () => {
  const { el, frames, frame, intersect, setReduced, readoutText } = calculator();
  intersect(1);
  frame(0);
  frame(60000);
  assert.equal(readoutText(), '$0.02');

  setReduced(true, false);
  frame(3600000);
  assert.equal(frames.size, 0);
  assert.equal(readoutText(), 'Paused', 'the frozen number must not masquerade as a running readout');
  assert.equal(el.cElapsed.textContent, '$0.02');
  intersect(1); // Same viewport: the displayed readout branch changed, not its on-screen presence.

  setReduced(false, false);
  intersect(1);
  frame(3700000);
  assert.equal(readoutText(), '$0.02');
  frame(3760000);
  assert.equal(readoutText(), '$0.04');
});

test('fresh reduced mode exposes real Paused text before the calculator script runs', () => {
  const { el, readoutText } = calculator({ reduce: true, start: false });
  assert.equal(readoutText(), 'Paused');
  const paragraph = html.match(/<p class="bleed"[^>]*>.*?<\/p>/)?.[0];
  assert.ok(paragraph?.includes(el.cElapsedPaused.tag + 'Paused</span>'));
  assert.doesNotMatch(paragraph, /\b(?:aria-hidden|hidden|inert)\b/);
});

test('reduced motion leaves elapsed static and projections responsive', () => {
  const { el, frames, frame, intersect, choose, readoutText } = calculator({ reduce: true });
  intersect(1);
  frame(0);
  frame(3600000);
  assert.equal(frames.size, 0);
  assert.equal(readoutText(), 'Paused');
  assert.equal(el.cBig.textContent, '$11,700');
  choose('cPeriod', 'weekly');
  assert.equal(el.cBig.textContent, '$225');
});
