'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const PATH = '/plastic-surgeon-automation/';
const URL = `https://lorenzespinosa.com${PATH}`;
const page = () => read(`${PATH.slice(1)}index.html`);

test('client story: one H1, own canonical and valid page data', () => {
  const html = page();
  assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok(html.includes(`<link rel="canonical" href="${URL}" />`));
  const data = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.strictEqual(data['@graph'].find(n => n['@type'] === 'WebPage').url, URL);
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)[1];
  assert.ok(desc.length >= 70 && desc.length <= 160, `description length ${desc.length}`);
});

test('client story: uses the same quote as the homepage', () => {
  const quote = html => /<blockquote><p>(“Lorenz set up[^<]*)<\/p>/.exec(html)[1];
  assert.strictEqual(quote(page()), quote(read('index.html')));
});

test('client story: linked from the quotes, the sitemap and llms files', () => {
  for (const file of ['index.html', 'n8n-consultant/index.html']) {
    assert.ok(read(file).includes(`href="${PATH}"`), `${file} links to the story`);
  }
  for (const file of ['sitemap.xml', 'llms.txt', 'llms-full.txt']) {
    assert.ok(read(file).includes(URL), `${file} lists the story`);
  }
});
