'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

const SITE = 'https://lorenzespinosa.com';
const NEW_PATH = '/small-business-ai-consultant/';
const NEW_URL = SITE + NEW_PATH;
const NEW_FILE = 'small-business-ai-consultant/index.html';
const CHANGED_PAGES = ['index.html', NEW_FILE, 'automation-assessment/index.html'];

const decode = s => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#169;/g, '©');
const stripTags = s => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

function metaContent(html, attr, key) {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`);
  const m = re.exec(html);
  assert.ok(m, `meta ${attr}=${key} present`);
  return decode(m[1]);
}

function jsonLdBlocks(html) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

function graphNodes(html) {
  return jsonLdBlocks(html).flatMap(b => {
    const data = JSON.parse(b);
    return data['@graph'] || [data];
  });
}

const byType = (nodes, type) => nodes.find(n => n['@type'] === type);

// Map an internal href on a page to a local file and optional fragment.
function resolveHref(pageRel, href) {
  const [rawPath, frag] = href.split('#');
  let target;
  if (rawPath === '') target = pageRel;
  else if (rawPath.startsWith('/')) target = rawPath.slice(1);
  else target = path.posix.normalize(path.posix.join(path.posix.dirname(pageRel), rawPath));
  if (target === '' || target.endsWith('/')) target += 'index.html';
  return { target, frag: frag || '' };
}

const isSkippable = href =>
  !href || /^(mailto:|tel:|https?:|javascript:|\/\/)/i.test(href);

test('new page: canonical, title, description and social metadata', () => {
  const html = read(NEW_FILE);
  assert.match(html, new RegExp(`<link rel="canonical" href="${NEW_URL}" />`));
  const title = decode(/<title>([^<]*)<\/title>/.exec(html)[1]);
  assert.match(title, /^AI Consultant for Small Business/);
  assert.match(title, /Lorenz Espinosa/);
  const desc = metaContent(html, 'name', 'description');
  assert.ok(desc.length >= 70 && desc.length <= 160, `description length ${desc.length}`);
  assert.strictEqual(metaContent(html, 'property', 'og:url'), NEW_URL);
  assert.strictEqual(metaContent(html, 'property', 'og:title'), title);
  assert.strictEqual(metaContent(html, 'name', 'twitter:title'), title);
  assert.strictEqual(metaContent(html, 'property', 'og:description'), desc);
  assert.strictEqual(metaContent(html, 'name', 'twitter:description'), desc);
});

test('new page: exactly one H1', () => {
  const html = read(NEW_FILE);
  assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1);
});

test('new page: structured data matches page and visible FAQs', () => {
  const html = read(NEW_FILE);
  const nodes = graphNodes(html);
  const desc = metaContent(html, 'name', 'description');
  const page = byType(nodes, 'WebPage');
  const service = byType(nodes, 'Service');
  const crumbs = byType(nodes, 'BreadcrumbList');
  const faq = byType(nodes, 'FAQPage');
  assert.ok(page && service && crumbs && faq, 'WebPage, Service, BreadcrumbList, FAQPage present');
  assert.strictEqual(page.url, NEW_URL);
  assert.strictEqual(page.description, desc);
  assert.strictEqual(service.url, NEW_URL);
  assert.strictEqual(crumbs.itemListElement.at(-1).item, NEW_URL);

  // Any Service area or language claim must be backed by visible page text.
  const bodyText = stripTags(
    /<body\b[^>]*>([\s\S]*)<\/body>/.exec(html)[1].replace(/<script[\s\S]*?<\/script>/g, '')
  );
  const asList = v => (v === undefined ? [] : [].concat(v));
  const label = v => (typeof v === 'string' ? v : v && v.name);
  const langName = code =>
    new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code;
  const hasVisibleLabel = (text, value) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flags = /^[A-Z0-9]{2,3}$/.test(value) ? '' : 'i';
    return new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?=$|[^A-Za-z0-9])`, flags).test(text);
  };
  assert.strictEqual(hasVisibleLabel('contact us today', 'US'), false,
    'area code US must not match the pronoun us');
  assert.strictEqual(hasVisibleLabel('Serving US teams', 'US'), true,
    'standalone area code US matches');
  for (const area of asList(service.areaServed).map(label)) {
    assert.ok(area && hasVisibleLabel(bodyText, area),
      `areaServed "${area}" appears as a standalone visible label`);
  }
  for (const channel of asList(service.availableChannel)) {
    for (const lang of asList(channel.availableLanguage).map(label)) {
      const name = /^[a-z]{2,3}(-[A-Za-z]{2})?$/.test(lang) ? langName(lang) : lang;
      assert.ok(hasVisibleLabel(bodyText, name),
        `availableLanguage "${lang}" (${name}) appears as a standalone visible label`);
    }
  }

  const start = html.indexOf('<h2>Common questions</h2>');
  const end = html.indexOf('<div class="post-cta">', start);
  assert.ok(start >= 0 && end > start, 'FAQ section bounded');
  const visible = html.slice(start, end);
  const qa = [...visible.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)]
    .map(m => ({ q: stripTags(m[1]), a: stripTags(m[2]) }));
  assert.strictEqual(faq.mainEntity.length, qa.length, 'FAQ schema count equals visible FAQ count');
  faq.mainEntity.forEach((item, i) => {
    assert.strictEqual(item.name, qa[i].q);
    assert.strictEqual(item.acceptedAnswer.text, qa[i].a);
  });
});

test('new page: substantive body copy with a contact CTA', () => {
  const html = read(NEW_FILE);
  const article = /<article[\s\S]*?<\/article>/.exec(html)[0];
  const words = stripTags(article).split(' ').length;
  assert.ok(words >= 600, `article has ${words} words`);
  assert.ok((article.match(/<h2>/g) || []).length >= 6, 'several sections');
  assert.match(article, /href="mailto:renzespinosa13@gmail\.com\?subject=/);
  assert.match(article, /non-confidential/);

  const cta = /<div class="post-cta">[\s\S]*?<\/div>\s*<p class="cta-micro">/.exec(article)[0];
  assert.match(cta, /<a class="btn btn-ghost" href="\/#work">See the work<\/a>/);

  const assess = /<p>[^<]*<a href="\/automation-assessment\/">([^<]*)<\/a>([^<]*)<\/p>/.exec(article);
  assert.ok(assess, 'assessment link paragraph present');
  assert.strictEqual(assess[1], 'Take the 3-minute automation assessment');
  assert.strictEqual(assess[2], ' for a score and suggested workflows, where applicable.');
  assert.doesNotMatch(assess[2], /\b(one|two|three|four|five|\d+)\b/i, 'no fixed workflow count');
});

test('homepage links to the new page', () => {
  const html = read('index.html');
  assert.ok(html.split(`href="${NEW_PATH}"`).length - 1 >= 2, 'at least two contextual links');
});

test('new page listed exactly once in sitemap and llms files', () => {
  for (const f of ['sitemap.xml', 'llms.txt', 'llms-full.txt']) {
    const n = read(f).split(NEW_URL).length - 1;
    assert.strictEqual(n, 1, `${f} lists the page once`);
  }
  assert.match(read('sitemap.xml'), new RegExp(`<loc>${NEW_URL}</loc>\\s*<lastmod>2026-12-11</lastmod>`));
});

test('assessment description is 70-160 chars and identical in all four places', () => {
  const html = read('automation-assessment/index.html');
  const desc = metaContent(html, 'name', 'description');
  assert.ok(desc.length >= 70 && desc.length <= 160, `length ${desc.length}`);
  assert.strictEqual(metaContent(html, 'property', 'og:description'), desc);
  assert.strictEqual(metaContent(html, 'name', 'twitter:description'), desc);
  const page = byType(graphNodes(html), 'WebPage');
  assert.strictEqual(page.description, desc);
  assert.strictEqual(page.dateModified, '2026-12-11');
});

test('every JSON-LD block on changed pages parses', () => {
  for (const rel of CHANGED_PAGES) {
    const blocks = jsonLdBlocks(read(rel));
    assert.ok(blocks.length >= 1, `${rel} has JSON-LD`);
    blocks.forEach(b => assert.doesNotThrow(() => JSON.parse(b), `${rel} JSON-LD parses`));
  }
});

test('internal hrefs and fragments on changed pages resolve locally', () => {
  for (const rel of CHANGED_PAGES) {
    const html = read(rel);
    const hrefs = [...html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map(m => decode(m[1]));
    for (const href of hrefs) {
      if (isSkippable(href)) continue;
      // This exact route is served by a separate Pages project, not this tree.
      if (href === '/missed-call-rescue/') {
        assert.ok(read('sitemap.xml').includes('<loc>https://lorenzespinosa.com/missed-call-rescue/</loc>'));
        continue;
      }
      const { target, frag } = resolveHref(rel, href);
      assert.ok(fs.existsSync(path.join(root, target)), `${rel}: ${href} -> ${target} exists`);
      if (frag && target.endsWith('.html')) {
        const doc = read(target);
        assert.ok(doc.includes(`id="${frag}"`), `${rel}: #${frag} exists in ${target}`);
      }
    }
  }
});
