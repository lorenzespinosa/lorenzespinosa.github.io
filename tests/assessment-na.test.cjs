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

test('all Not applicable gives 100, no hours, no recommendations, no NaN', () => {
  for (const pain of ['Leads slipping through', 'Slow first replies', 'Missed next steps']) {
    const r = loadAssessment().complete({ ...allNA, pain });
    assert.strictEqual(r.score, 100);
    assert.strictEqual(r.hours, 0);
    assert.deepStrictEqual(r.recs, []);
    assert.doesNotMatch(r.html, /NaN|Infinity|undefined/);
  }
});

test('N/A rows leave the denominator', () => {
  const one = loadAssessment().complete({ ...allNA, stage: 'From memory' });
  assert.strictEqual(one.score, 0);
  // stage 3/3 and comms 0/3: half of the applicable points
  const half = loadAssessment().complete({ ...allNA, stage: 'From memory', comms: 'Automatically' });
  assert.strictEqual(half.score, 50);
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
