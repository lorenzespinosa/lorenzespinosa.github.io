'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadAssessment } = require('./helpers/assessment-page.cjs');

const settle = () => new Promise(r => setImmediate(r));

// Results page with a webhook configured, a fake fetch and fake timers. Nothing goes on the network.
function sendPage(fetchImpl, extraGlobals = {}) {
  const timers = new Map(), calls = [];
  let id = 0;
  const page = loadAssessment({
    webhookUrl: 'https://webhook.invalid/assessment',
    globals: {
      setTimeout: (fn, ms) => { timers.set(++id, { fn, ms }); return id; },
      clearTimeout: t => { timers.delete(t); },
      fetch: (url, opts) => { calls.push({ url, opts }); return fetchImpl(url, opts); },
      ...extraGlobals,
    },
  });
  page.complete();
  return { page, send: page.body.querySelector('[data-send]'), timers, calls };
}

function assertRestored({ page, send, timers }) {
  assert.strictEqual(send.disabled, false);
  assert.strictEqual(send.textContent, 'Try again');
  assert.match(page.live.textContent, /Could not send/);
  assert.strictEqual(timers.size, 0, 'timer cleared');
}

test('a hung request is aborted after 10 seconds and the button comes back', async () => {
  const ctx = sendPage((url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('AbortError')));
  }));
  ctx.send.fire('click');
  await settle();
  assert.strictEqual(ctx.send.disabled, true);
  assert.deepStrictEqual([...ctx.timers.values()].map(t => t.ms), [10000]);
  assert.strictEqual(ctx.calls[0].opts.signal.aborted, false);
  [...ctx.timers.values()][0].fn();
  await settle();
  assert.strictEqual(ctx.calls[0].opts.signal.aborted, true);
  assertRestored(ctx);
});

test('success keeps the existing behaviour and clears the timer', async () => {
  const ctx = sendPage(() => Promise.resolve({ ok: true }));
  ctx.send.fire('click');
  await settle();
  assert.strictEqual(ctx.send.textContent, 'Sent');
  assert.strictEqual(ctx.send.disabled, true);
  assert.strictEqual(ctx.page.live.textContent, 'Results sent');
  assert.strictEqual(ctx.timers.size, 0);
  assert.strictEqual(ctx.calls[0].opts.method, 'POST');
  assert.strictEqual(JSON.parse(ctx.calls[0].opts.body).score, 0);
});

for (const [name, impl] of [
  ['HTTP error', () => Promise.resolve({ ok: false })],
  ['network rejection', () => Promise.reject(new Error('offline'))],
  ['synchronous throw', () => { throw new Error('blocked'); }],
]) {
  test(`${name}: button restored and timer cleared`, async () => {
    const ctx = sendPage(impl);
    ctx.send.fire('click');
    await settle();
    assertRestored(ctx);
  });
}

test('setup failure: missing AbortController restores the button without calling fetch', async () => {
  const ctx = sendPage(() => Promise.resolve({ ok: true }), { AbortController: undefined });
  const [click] = ctx.send.fire('click');
  await click;
  assertRestored(ctx);
  assert.strictEqual(ctx.calls.length, 0);
});
