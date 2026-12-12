'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const contact = html.match(/<div class="calc-contact">([\s\S]*?)<\/div>/)[1].trim();

test('calculator ends with one prompt and one assessment link', () => {
  assert.match(contact, /^<p>Not sure which process to start with\?<\/p>\s*<a class="plain" href="\/automation-assessment\/">Take the assessment [\s\S]*<\/a>$/);
  assert.strictEqual((contact.match(/<a\b/g) || []).length, 1);
});

test('prompt and action share a row on desktop and stack on mobile', () => {
  assert.match(html, /\.calc-contact\{display:grid;grid-template-columns:minmax\(0,1fr\) auto;/);
  assert.match(html, /@media \(max-width:600px\)\{\s*\.calc-contact\{grid-template-columns:minmax\(0,1fr\)/);
});
