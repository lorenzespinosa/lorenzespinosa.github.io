'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../automation-assessment/index.html'), 'utf8');
assert.match(html, /<script type="module" src="\/js\/nav\.js">/);
const nav = fs.readFileSync(path.join(__dirname, '../js/nav.js'), 'utf8');
const script = nav.slice(nav.indexOf('const mobileNav='));

function target(extra = {}) {
  const listeners = {};
  return {
    ...extra,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type, event = {}) { (listeners[type] || []).forEach(fn => fn({ target: this, ...event })); },
  };
}

// Run the shared navigation module's disclosure handlers with a fake menu.
function load() {
  const summary = target({ focused: false, focus() { this.focused = true; } });
  const links = [target(), target()];
  const inside = {};
  const menu = target({
    open: true,
    querySelector: sel => (sel === 'summary' ? summary : null),
    querySelectorAll: sel => (sel === '.mobile-nav-panel a' ? links : []),
    contains: node => node === inside || node === summary || links.includes(node),
  });
  const attrs = {};
  const document = target({
    documentElement: { getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById: () => null,
    querySelector: sel => (sel === '.mobile-nav' ? menu : null),
    querySelectorAll: () => [],
  });
  const window = target({ scrollY: 0 });
  vm.runInNewContext(script, { document, window, localStorage: { setItem() {} }, setTimeout });
  return { menu, summary, links, inside, document };
}

test('Escape closes the open menu and returns focus to its summary', () => {
  const { menu, summary } = load();
  menu.fire('keydown', { key: 'Escape' });
  assert.strictEqual(menu.open, false);
  assert.strictEqual(summary.focused, true);
});

test('other keys, and Escape on a closed menu, do nothing', () => {
  const { menu, summary } = load();
  menu.fire('keydown', { key: 'Tab' });
  assert.strictEqual(menu.open, true);
  menu.open = false;
  menu.fire('keydown', { key: 'Escape' });
  assert.strictEqual(summary.focused, false);
});

test('a pointer press outside closes the menu; inside keeps it open', () => {
  const { menu, inside, document } = load();
  document.fire('pointerdown', { target: inside });
  assert.strictEqual(menu.open, true);
  document.fire('pointerdown', { target: {} });
  assert.strictEqual(menu.open, false);
});

test('choosing any menu link closes the menu', () => {
  const { menu, links } = load();
  for (const link of links) {
    menu.open = true;
    link.fire('click');
    assert.strictEqual(menu.open, false);
  }
});

test('focus leaving the disclosure closes it; focus moving inside keeps it open', () => {
  const { menu, links } = load();
  menu.fire('focusout', { target: links[1], relatedTarget: {} });
  assert.strictEqual(menu.open, false);
  menu.open = true;
  menu.fire('focusout', { target: links[0], relatedTarget: links[1] });
  assert.strictEqual(menu.open, true);
});
