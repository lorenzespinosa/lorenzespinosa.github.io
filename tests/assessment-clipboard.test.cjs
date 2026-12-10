'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadAssessment } = require('./helpers/assessment-page.cjs');

const settle = () => new Promise(r => setImmediate(r));

function resultsPage({ clipboard, execCommand = () => false } = {}) {
  const page = loadAssessment({ globals: { navigator: clipboard ? { clipboard } : {}, document: { execCommand } } });
  page.complete();
  const q = sel => page.body.querySelector(sel);
  return { page, copy: q('[data-copy]'), box: () => q('.as-copy'), area: () => q('.as-copy textarea') };
}
const rejecting = { writeText: () => Promise.reject(new Error('NotAllowedError')) };

test('results markup ships the fallback hidden, with a read-only labelled textarea and a status', () => {
  const { page } = resultsPage();
  assert.match(page.body.innerHTML, /<div class="as-copy" hidden>/);
  assert.match(page.body.innerHTML, /<textarea readonly[^>]*aria-label="[^"]+"/);
  assert.match(page.body.innerHTML, /class="as-copy-msg"[^>]*>[^<]*select/i);
});

for (const [name, clipboard] of [['missing API', undefined], ['rejected write', rejecting]]) {
  test(`${name}, fallback copy also fails: shows selectable summary and a status`, async () => {
    const { page, copy, box, area } = resultsPage({ clipboard });
    copy.fire('click');
    await settle();
    assert.strictEqual(box().hidden, false);
    assert.match(area().value, /^Automation assessment results\nScore: 0\/100/);
    assert.strictEqual(area().selected, true);
    assert.match(page.live.textContent, /could not copy/i);
    assert.notStrictEqual(copy.textContent, 'Copied');
  });

  test(`${name}, fallback copy works: reports success and keeps the fallback hidden`, async () => {
    let copied;
    const ctx = resultsPage({ clipboard, execCommand: cmd => { assert.strictEqual(cmd, 'copy'); copied = ctx.area().value; return true; } });
    ctx.copy.fire('click');
    await settle();
    assert.match(copied, /^Automation assessment results/);
    assert.strictEqual(ctx.copy.textContent, 'Copied');
    assert.strictEqual(ctx.box().hidden, true);
    assert.strictEqual(ctx.area().value, '');
  });
}

test('a throwing execCommand still lands on the manual fallback', async () => {
  const { copy, box } = resultsPage({ execCommand: () => { throw new Error('unsupported'); } });
  copy.fire('click');
  await settle();
  assert.strictEqual(box().hidden, false);
});

test('a later success hides and clears the fallback', async () => {
  let allow = false;
  const clipboard = { writeText: () => (allow ? Promise.resolve() : Promise.reject(new Error('denied'))) };
  const { copy, box, area, page } = resultsPage({ clipboard });
  copy.fire('click');
  await settle();
  assert.strictEqual(box().hidden, false);
  allow = true;
  copy.fire('click');
  await settle();
  assert.strictEqual(box().hidden, true);
  assert.strictEqual(area().value, '');
  assert.strictEqual(copy.textContent, 'Copied');
  assert.strictEqual(page.live.textContent, 'Summary copied');
});
