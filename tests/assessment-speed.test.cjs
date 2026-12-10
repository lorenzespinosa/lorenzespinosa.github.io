'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadAssessment } = require('./helpers/assessment-page.cjs');

const SPEEDS = ['Within 15 minutes', 'Within a few hours', 'Same or next business day', 'It depends who sees it'];
// A mid-range profile, so a change in score, hours or ranking would show.
const MANUAL = { intake: 'Mostly automatic, with some cleanup', stage: 'From a checklist, by hand', comms: 'Always, by hand', docs: 'Templates, sent by hand', report: 'A live dashboard', volume: 'More than 50' };

for (const pain of ['Missed next steps', 'Slow first replies']) {
  test(`first-reply speed does not change score, hours or ranking (pain: ${pain})`, () => {
    const outcomes = SPEEDS.map(speed => {
      const { score, hours, recs } = loadAssessment().complete({ ...MANUAL, speed, pain });
      return { score, hours, recs };
    });
    outcomes.slice(1).forEach(o => assert.deepStrictEqual(o, outcomes[0]));
    assert.ok(!outcomes[0].recs.includes('First reply to new leads'));
  });
}

test('all-applicable extremes stay 100 and 0', () => {
  const best = loadAssessment().complete({ intake: 'Fully automatic, checked for duplicates', speed: SPEEDS[3], stage: 'Automatically', comms: 'Automatically', docs: 'Automatic requests and reminders', report: 'A live dashboard' });
  assert.strictEqual(best.score, 100);
  assert.strictEqual(best.hours, 0);
  assert.deepStrictEqual(best.recs, []);
  const worst = loadAssessment().complete({ speed: SPEEDS[0] });
  assert.strictEqual(worst.score, 0);
});
