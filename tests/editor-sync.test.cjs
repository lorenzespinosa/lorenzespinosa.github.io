'use strict';
// index.html inlines js/editor.js; both copies must stay byte-identical, and queued auto-runs
// go through autoRun() so a live switch to reduced motion suppresses them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.env.SITE_ROOT || path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const editor = fs.readFileSync(path.join(root, 'js/editor.js'), 'utf8');
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(body => body.includes('workflow demo: draggable nodes'));

test('index.html inlines exactly one copy of js/editor.js', () => {
  assert.equal(inline.length, 1);
  assert.equal(inline[0], '\n' + editor + '\n');
});

test('queued auto-runs re-check reduced motion through autoRun()', () => {
  assert.match(editor, /function autoRun\(\)/);
  for (const copy of [editor, inline[0] || '']) assert.ok(!copy.includes('setTimeout(run,'), 'no timer calls run() directly');
});
