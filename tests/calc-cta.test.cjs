'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles/home.css'), 'utf8');

// Direct children of the first <div class="calc-contact">.
function ctaChildren() {
  const open = '<div class="calc-contact">';
  const start = html.indexOf(open);
  assert.ok(start >= 0, 'calc-contact block exists');
  const tags = /<(\/?)([a-z0-9]+)\b([^>]*)>/gi;
  tags.lastIndex = start + open.length;
  const children = [];
  let depth = 0, m;
  while ((m = tags.exec(html))) {
    if (m[1]) {
      if (depth === 0) break;
      depth--;
      if (depth === 0) children.at(-1).end = m.index;
    } else {
      if (depth === 0) children.push({ tag: m[2], attrs: m[3], start: tags.lastIndex });
      depth++;
    }
  }
  return children.map(c => ({
    tag: c.tag,
    cls: (/class="([^"]*)"/.exec(c.attrs) || [, ''])[1].split(' '),
    inner: html.slice(c.start, c.end),
  }));
}

test('calculator CTA keeps both paragraphs in one left-column grid item', () => {
  const kids = ctaChildren();
  const copy = kids.filter(k => k.cls.includes('calc-copy'));
  assert.strictEqual(copy.length, 1, 'one wrapper holds the copy');
  assert.strictEqual((copy[0].inner.match(/<p class="calc-magnet">/g) || []).length, 2);
  assert.strictEqual(kids.filter(k => k.cls.includes('calc-magnet')).length, 0,
    'no paragraph is a separate grid item (that creates a third column)');
  assert.strictEqual(kids.length, 3, 'copy, button, micro text');
});

test('calculator CTA copy is unchanged', () => {
  assert.ok(html.includes('Want a specific answer for your business? <a href="/automation-assessment/">Take the 3-minute automation assessment</a> to see which workflows would pay off first.'));
  assert.ok(html.includes('Prefer to start by email? <a href="mailto:'));
  assert.ok(html.includes('>Send a general workflow outline</a>'));
});

test('calculator CTA grid places the wrapper in column 1, and stacks it at 600px and below', () => {
  assert.match(css, /\.calc-contact \.calc-copy\{[^}]*grid-column:1[;}]/);
  assert.match(css, /\.calc-contact \.calc-copy\{[^}]*grid-row:1 \/ span 2/);
  const mobile = css.split('\n').find(l => l.startsWith('@media (max-width:600px){ .calc-contact{'));
  assert.ok(mobile, 'mobile rule exists');
  assert.match(mobile, /\.calc-contact \.calc-copy[^{]*\{grid-column:1;grid-row:auto/);
});
