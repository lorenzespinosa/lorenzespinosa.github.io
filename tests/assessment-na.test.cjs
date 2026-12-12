'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadAssessment } = require('./helpers/assessment-page.cjs');

const NA = 'Not applicable';
const SCORED = ['intake', 'stage', 'comms', 'docs', 'report'];
const allNA = Object.fromEntries(SCORED.map(id => [id, NA]));

// Walk to a question and return the page sitting on it.
function pageAt(id) {
  const page = loadAssessment();
  const first = { industry: 'Something else', size: 'Just me', tools: 'Airtable', volume: '5 to 20', intake: NA, speed: 'Within 15 minutes', stage: NA, comms: NA, docs: NA, report: NA };
  while (page.question() !== id) { page.pick(first[page.question()]); page.next(); }
  return page;
}

test('every scored workflow question offers Not applicable; informational ones do not', () => {
  SCORED.forEach(id => assert.ok(pageAt(id).options().includes(NA), id));
  ['industry', 'size', 'volume', 'speed'].forEach(id => assert.ok(!pageAt(id).options().includes(NA), id));
});

test('all Not applicable gives no score, no hours, no recommendations, no NaN', () => {
  for (const pain of ['Leads slipping through', 'Slow first replies', 'Missed next steps']) {
    const r = loadAssessment().complete({ ...allNA, pain });
    assert.strictEqual(r.score, null);
    assert.strictEqual(r.hours, null);
    assert.deepStrictEqual(r.recs, []);
    assert.doesNotMatch(r.html, /NaN|Infinity|undefined/);
  }
});

test('a single applicable workflow has the same estimate on screen, in copy, and in email', async () => {
  for (const [size, report, expected] of [
    [0, 2, 'about 18 minutes a week'], [1, 2, 'about 30 minutes a week'],
    [1, 1, 'about 1 staff hour a week'], [1, 3, '0 staff hours a week'],
  ]) {
    const page = loadAssessment();
    const { html } = page.complete({ ...allNA, size, report });
    const draft = new URL(/href="(mailto:[^"]+)"/.exec(html)[1]).searchParams.get('body');
    await Promise.all(page.body.querySelector('[data-copy]').fire('click'));
    const copy = page.body.querySelector('.as-copy textarea').value;
    for (const channel of [html.replace(/<[^>]+>/g, ''), draft, copy]) {
      assert.ok(channel.includes(expected), expected);
      assert.match(channel, /1 applicable workflow\b/);
      assert.doesNotMatch(channel, /about 0 hours|several steps by hand|would remove most of it/);
    }
  }
});

test('N/A rows leave the denominator', () => {
  const one = loadAssessment().complete({ ...allNA, stage: 'From memory' });
  assert.strictEqual(one.score, 0);
  assert.strictEqual(one.recs.length, 1);
  // stage 3/3 and comms 0/3: half of the applicable points
  const half = loadAssessment().complete({ ...allNA, stage: 'From memory', comms: 'Automatically' });
  assert.strictEqual(half.score, 50);
  assert.deepStrictEqual(half.recs, one.recs);
  assert.strictEqual(half.hours, one.hours);
  assert.strictEqual(loadAssessment().complete({ ...allNA, stage: 0, docs: 0 }).recs.length, 2);
  assert.strictEqual(loadAssessment().complete().recs.length, 3);
});

test('N/A rows add no hours and are never recommended, even when picked as the biggest cost', () => {
  const r = loadAssessment().complete({ ...allNA, stage: 'From memory', pain: 'Leads slipping through' });
  assert.deepStrictEqual(r.recs, ['Handoffs between steps']);
  assert.strictEqual(r.hours, 4); // 3.5 h for stage at team size "2 to 5", rounded
});

test('all-applicable extremes are unchanged', () => {
  assert.strictEqual(loadAssessment().complete().score, 0);
  assert.strictEqual(loadAssessment().complete({ intake: 'Fully automatic, checked for duplicates', stage: 'Automatically', comms: 'Automatically', docs: 'Automatic requests and reminders', report: 'A live dashboard' }).score, 100);
});

for (const exclusive of ['None of these', 'Other']) {
  test(`tools: "${exclusive}" is exclusive with every other tool, both directions`, () => {
    const page = pageAt('tools');
    page.pick('Airtable'); // pageAt stops before answering
    page.pick('Slack or Teams');
    page.pick(exclusive);
    assert.deepStrictEqual(page.checked(), [exclusive]);
    page.pick('Microsoft 365');
    assert.deepStrictEqual(page.checked(), ['Microsoft 365']);
  });

  test(`tools: "${exclusive}" alone completes and is reported truthfully`, () => {
    const r = loadAssessment().complete({ tools: exclusive });
    assert.ok(decodeURIComponent(/href="(mailto:[^"]*)"/.exec(r.html)[1]).includes(`Tools: ${exclusive}`));
  });
}

test('tools: the two empty choices exclude each other, and unticking leaves Next disabled', () => {
  const page = pageAt('tools');
  page.pick('None of these');
  page.pick('Other');
  assert.deepStrictEqual(page.checked(), ['Other']);
  page.pick('Other');
  assert.deepStrictEqual(page.checked(), []);
  assert.strictEqual(page.nextButton.disabled, true);
});

test('weekly boundaries survive Back, summary and mock send', async () => {
  const labels = ['Fewer than 5', '5 to 20', '21 to 50', 'More than 50'];
  const hours = [];
  for (const [count, index] of [[4,0],[5,1],[20,1],[21,2],[50,2],[51,3]]) {
    let payload;
    const page = loadAssessment({ webhookUrl: 'https://example.invalid', globals: {
      fetch: async (_, options) => { payload = JSON.parse(options.body); return { ok: true }; },
    } });
    for (const label of ['Something else', 'Just me', 'Airtable']) { page.pick(label); page.next(); }
    const matches = page.options().filter(label => {
      const [lo, hi] = label.match(/\d+/g).map(Number);
      return hi ? count >= lo && count <= hi : label.startsWith('Fewer') ? count < lo : count > lo;
    });
    assert.deepStrictEqual(matches, [labels[index]], String(count));
    const previous = page.options()[(index + 1) % labels.length];
    page.pick(previous);
    page.next();
    page.back();
    assert.deepStrictEqual(page.checked(), [previous]);
    const result = page.complete({ volume: index });
    assert.ok(decodeURIComponent(result.html).includes('New leads per week: ' + labels[index]));
    await Promise.all(page.body.querySelector('[data-send]').fire('click'));
    assert.strictEqual(payload.volume, labels[index]);
    assert.strictEqual(payload.answers.volume, index);
    assert.strictEqual(result.score, 0);
    hours.push(payload.hours);
  }
  assert.ok(hours.at(-1) > hours[0]);
});

test('empty results explain a restart everywhere and cannot be sent by webhook', async () => {
  let copied;
  const page = loadAssessment({ webhookUrl: 'https://example.invalid', globals: {
    navigator: { clipboard: { writeText: async text => { copied = text; } } },
  } });
  const { html } = page.complete(allNA);
  const draft = new URL(/href="(mailto:[^"]+)"/.exec(html)[1]).searchParams;
  const status = page.live.textContent;
  await Promise.all(page.body.querySelector('[data-copy]').fire('click'));
  const fallback = loadAssessment();
  fallback.complete(allNA);
  await Promise.all(fallback.body.querySelector('[data-copy]').fire('click'));
  for (const output of [html, status, draft.get('subject'), draft.get('body'), copied,
    fallback.body.querySelector('.as-copy textarea').value]) {
    assert.match(output, /Not enough applicable answers to score/);
    assert.match(output, /Start over.*one.*workflow/i);
    assert.doesNotMatch(output, /\/100|out of 100|score: \d|hours|automated|mostly manual|no obvious gaps|Top areas|as-recs|data-send|NaN|undefined|null/i);
  }
  page.restart();
  assert.strictEqual(page.question(), 'industry');
  assert.strictEqual(page.live.textContent, '');
  assert.strictEqual(page.complete().score, 0);
  page.restart();
  assert.strictEqual(page.complete(allNA).score, null);
});
