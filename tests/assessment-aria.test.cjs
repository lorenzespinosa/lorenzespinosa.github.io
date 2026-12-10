'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../automation-assessment/index.html'), 'utf8');

test('#assess is a group named by its existing label', () => {
  const tag = /<div[^>]*\bid="assess"[^>]*>/.exec(html)[0];
  assert.match(tag, /\brole="group"/);
  const labelId = /\baria-labelledby="([^"]+)"/.exec(tag)[1];
  assert.match(html, new RegExp(`id="${labelId}">Question 1 of 11</span>`));
});
