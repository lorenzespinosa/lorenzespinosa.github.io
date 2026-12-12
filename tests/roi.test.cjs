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

function calculator({ reduce = false, start = true } = {}) {
  const el = { roi: element() };
  for (const [, tag, id, text] of html.matchAll(/(<[^>]+ id="([^"]+)"[^>]*>)([^<]*)/g)) {
    el[id] = element(tag, text);
  }
  for (const [tag, key, value, pressed] of html.matchAll(/<button [^>]*data-([vp])="(\w+)"[^>]*aria-pressed="(\w+)"[^>]*>/g)) {
    const b = element(tag);
    b.dataset[key] = value;
    b['aria-pressed'] = pressed;
    el[key === 'v' ? 'cProc' : 'cPeriod'].appendChild(b);
  }
  const frames = new Map(), timers = new Map(), storage = new Map();
  const pulses = [];
  const observed = new Set();
  let serial = 0, observer, now = 0;
  el.cBig.animate = (frames, options) => pulses.push({ at: now, frames, options });
  const document = Object.assign(element(), {
    getElementById: id => el[id], createElement: () => element(),
  });
  if (start) vm.runInNewContext(source, {
    document, performance: { now: () => now }, matchMedia: () => ({ matches: reduce }),
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, v) => storage.set(key, v) },
    setTimeout(fn, ms) { timers.set(++serial, { fn, ms }); return serial; },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial; },
    cancelAnimationFrame: id => frames.delete(id),
    IntersectionObserver: class {
      constructor(fn) { observer = fn; }
      observe(node) { observed.add(node); }
    },
  });
  return {
    el, timers, frames, storage, pulses,
    intersect(visible) {
      observer([...observed].map(target => ({ target, isIntersecting: visible,
        intersectionRatio: visible ? 1 : 0, boundingClientRect: { width: 160, height: 40 } })));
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

test('markup and initialization use the original yearly example', () => {
  for (const start of [false, true]) {
    const { el } = calculator({ start });
    assert.equal(el.cHours.value, '40');
    assert.equal(el.cRate.value, '45');
    checkSelection(el.cProc, '10');
    checkSelection(el.cPeriod, 'yearly');
    assert.deepEqual(['cHoursV','cRateV','cBig','cPeriodLbl','cFte','c5'].map(id => el[id].textContent),
      ['40h','$45','$936,000','yearly','10.0x FTE','$4,680,000']);
  }
  assert.match(html, /estimates the cost of manual work, not how much you’ll save/);
  assert.match(html, /Estimate based on the inputs you selected/);
  assert.doesNotMatch(html + css, /cElapsed/);
});

test('the large amount counts up from zero and continues ticking in cents', () => {
  const { el, frame, intersect, timers } = calculator();
  intersect(true);
  frame(0);
  assert.equal(el.cBig.textContent, '$0.00');
  frame(325);
  assert.equal(el.cBig.textContent, '$819,000.01');
  frame(650);
  assert.equal(el.cBig.textContent, '$936,000.02');
  frame(3000);
  assert.equal(el.cBig.textContent, '$936,000.09');
  assert.equal(el.c5.textContent, '$4,680,000');
  assert.equal(el.cLive.textContent, '');
  assert.equal(timers.size, 0);
});

test('only the headline pulses as it grows, at most once every 400 ms', () => {
  const { frame, intersect, pulses } = calculator();
  intersect(true);
  for (let t = 0; t <= 2000; t += 50) frame(t);
  assert.ok(pulses.length > 1);
  for (const [i, pulse] of pulses.entries()) {
    if (i) assert.ok(pulse.at - pulses[i - 1].at >= 400);
    assert.equal(pulse.frames[1].transform, 'scale(1.045)');
    assert.equal(pulse.options.duration, 320);
  }
});

test('the settled meter sleeps offscreen and replays on entry', () => {
  const { el, frames, frame, intersect } = calculator();
  intersect(true);
  frame(0);
  frame(1000);
  intersect(false);
  frame(1100);
  assert.equal(frames.size, 0);
  frame(30000);
  intersect(true);
  frame(30000);
  assert.equal(el.cBig.textContent, '$0.00');
  frame(31000);
  assert.equal(el.cBig.textContent, '$936,000.03');
});

test('switching projections eases from the current amount without resetting cents', () => {
  const { el, choose, frame, intersect } = calculator();
  intersect(true);
  frame(0);
  frame(1000);
  choose('cPeriod', 'weekly');
  frame(1325);
  const during = Number(el.cBig.textContent.replace(/[$,]/g, ''));
  assert.ok(during > 18001 && during < 936000);
  frame(2000);
  assert.equal(el.cBig.textContent, '$18,000.06');
});

test('the status announces just the settled result, not the animated cents', () => {
  const { el, choose, input, timers, frame, intersect } = calculator();
  assert.match(html, /id="cLive" role="status" aria-live="polite"/);
  intersect(true);
  frame(0);
  input('cHours', 6);
  input('cRate', 50);
  choose('cProc', '3');
  assert.equal(timers.size, 1);
  const [timer] = timers.values();
  assert.equal(timer.ms, 600);
  timer.fn();
  const announced = el.cLive.textContent;
  assert.match(announced, /yearly: \$46,800.*\$234,000/);
  frame(60000);
  assert.equal(el.cBig.textContent, '$46,800.09');
  assert.equal(el.cLive.textContent, announced);
});

test('reduced motion stays still and responds immediately to all controls', () => {
  const { el, choose, input, frames, pulses, frame } = calculator({ reduce: true });
  assert.equal(el.cBig.textContent, '$936,000');
  input('cHours', 6);
  input('cRate', 50);
  choose('cProc', '3');
  assert.equal(el.cFte.textContent, '0.5x FTE');
  assert.equal(el.c5.textContent, '$234,000');
  for (const [period, amount] of [['weekly','$900'],['monthly','$3,897'],['yearly','$46,800']]) {
    choose('cPeriod', period);
    assert.equal(el.cPeriodLbl.textContent, period);
    assert.equal(el.cBig.textContent, amount);
  }
  frame(60000);
  assert.equal(el.cBig.textContent, '$46,800');
  assert.equal(frames.size, 0);
  assert.equal(pulses.length, 0);
});

test('synthetic comparison retains cents and agrees with rounded projections', () => {
  const { el, choose, input, storage } = calculator({ reduce: true });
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
