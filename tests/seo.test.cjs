'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

const SITE = 'https://lorenzespinosa.com';
const SEPARATE_REPOS = ['/missed-call-rescue/', '/intake-reader/', '/n8n-checkup/', '/bad-day-test/', '/lead-gap/'];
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
  assert.match(read('sitemap.xml'), new RegExp(`<loc>${NEW_URL}</loc>\\s*<lastmod>2027-01-01</lastmod>`));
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
      if (SEPARATE_REPOS.includes(href)) {
        assert.ok(read('sitemap.xml').includes(`<loc>${SITE}${href}</loc>`));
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

// --- Client language pass: identity, descriptions, the public approval demo and the social card ---
const SAMPLE_URL = 'https://github.com/lorenzespinosa/n8n-legal-ops-templates';
const RETIRED_REPOS = /openphone-n8n-connector|airtable-automation-toolkit/;
const CARD_ALT = 'Lorenz Espinosa, AI Automation Engineer: I make the systems you already use work together. Workflow automation and API integration, tested and documented.';
const RETIRED_ROLE = /IT Systems (?:&|&amp;|and) Automation Consultant/i;
const COPY_PAGES = ['index.html', 'n8n-consultant/index.html', 'small-business-ai-consultant/index.html'];
// Whole file in scope for the retired role label. The two app policy pages are checked through their alt tags only.
const ROLE_LABEL_PAGES = ['index.html', '404.html', 'llms.txt', 'llms-full.txt', 'site.webmanifest', 'projects/index.html',
  'n8n-consultant/index.html', 'small-business-ai-consultant/index.html', 'automation-assessment/index.html',
  'law-firm-automation/index.html', 'clio-integrations/index.html'];
const namesBothServices = s => /workflow automation/i.test(s) && /API integrations?/i.test(s);
const bodyMarkup = html => (/<body\b[^>]*>([\s\S]*)<\/body>/.exec(html) || [])[1] || '';
const withoutNoise = html => html.replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/g, '');
const visibleText = html => stripTags(withoutNoise(bodyMarkup(html)));

test('client language: edited pages name workflow automation and API integration in every description field', () => {
  for (const rel of COPY_PAGES) {
    const html = read(rel);
    const desc = metaContent(html, 'name', 'description');
    assert.ok(desc.length >= 70 && desc.length <= 160, `${rel}: description is 70-160 chars (got ${desc.length})`);
    assert.equal(metaContent(html, 'property', 'og:description'), desc, `${rel}: og:description equals description`);
    assert.equal(metaContent(html, 'name', 'twitter:description'), desc, `${rel}: twitter:description equals description`);
    assert.ok(namesBothServices(desc), `${rel}: description names both services`);
    for (const node of graphNodes(html)) {
      if (node.description !== undefined) {
        assert.ok(namesBothServices(node.description), `${rel}: ${node['@type']} description names both services`);
      }
    }
    assert.ok(!/\u2014/.test(html), `${rel}: no em dash`);
  }
});

test('client language: visible copy names both services and links the public approval demo', () => {
  for (const rel of COPY_PAGES) {
    const html = read(rel);
    const text = visibleText(html);
    assert.match(text, /workflow automation/i, `${rel}: visible text names workflow automation`);
    assert.match(text, /API integrations?/i, `${rel}: visible text names API integration`);
    const links = [...withoutNoise(bodyMarkup(html)).matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
    const sample = links.filter(m => decode(m[1]) === SAMPLE_URL);
    assert.ok(sample.length >= 1, `${rel}: links the approval demo`);
    for (const m of sample) assert.match(stripTags(m[2]), /n8n-legal-ops-templates/, `${rel}: the demo link is named`);
  }
});

for (const rel of COPY_PAGES) {
  test(`client language: ${rel} states what the approval demo proved and its limits`, () => {
    const body = withoutNoise(bodyMarkup(read(rel)));
    const examples = [...body.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)]
      .filter(m => m[2].includes(SAMPLE_URL)).map(m => stripTags(m[2]));
    const described = examples.filter(text => /CRM/.test(text));
    assert.equal(described.length, 1, 'one full description per page');
    const [text] = described;
    assert.match(text, /no approval[^.]*never reached the CRM/i);
    assert.match(text, /saved once/i);
    assert.match(text, /retried[^.]*one record/i);
    assert.match(text, /made-up data/i);
    assert.match(text, /stand-in CRM/i);
    assert.match(text, /simulate the reviewer/i);
    for (const t of examples) {
      assert.doesNotMatch(t, /deployed in production|live deployment|client deployment|rolled out/i);
    }
  });
}

test('retired sample repos are not linked from any page or llms file', () => {
  for (const rel of [...COPY_PAGES, 'projects/index.html', 'law-firm-automation/index.html', 'llms.txt', 'llms-full.txt']) {
    assert.doesNotMatch(read(rel), RETIRED_REPOS, `${rel}: no retired repo`);
  }
  for (const rel of ['projects/index.html', 'law-firm-automation/index.html', 'llms.txt', 'llms-full.txt']) {
    assert.ok(read(rel).includes(SAMPLE_URL), `${rel}: links the approval demo`);
  }
});

test('client language: identity is AI Automation Engineer in every field this pass may touch', () => {
  const home = read('index.html');
  const nodes = graphNodes(home);
  const person = byType(nodes, 'Person');
  assert.equal(person.jobTitle, 'AI Automation Engineer');
  assert.match(person.description, /AI automation engineer/i);
  assert.match(byType(nodes, 'WebSite').alternateName, /AI Automation Engineer/);
  assert.match(byType(nodes, 'ProfilePage').name, /AI Automation Engineer/);
  assert.match(byType(nodes, 'ProfessionalService').description, /workflow automation and API integration/i);
  const socialTitle = metaContent(home, 'property', 'og:title');
  assert.equal(metaContent(home, 'name', 'twitter:title'), socialTitle);
  assert.match(socialTitle, /AI Automation Engineer/);
  for (const rel of ROLE_LABEL_PAGES) {
    assert.doesNotMatch(read(rel), RETIRED_ROLE, `${rel}: retired role label removed`);
  }
  assert.match(metaContent(read('404.html'), 'name', 'description'), /AI Automation Engineer/);
  assert.match(read('llms.txt'), /^# Lorenz Espinosa: AI Automation Engineer$/m);
  assert.match(read('llms-full.txt'), /is an AI automation engineer based in the Philippines\./);
  assert.match(JSON.parse(read('site.webmanifest')).name, /AI Automation Engineer$/);
});

test('client language: every page sharing the social card uses one alt text that matches the card', () => {
  const users = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.planning', 'tests', '.git'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html') && fs.readFileSync(full, 'utf8').includes('og/home.jpg')) {
        users.push(path.relative(root, full));
      }
    }
  };
  walk(root);
  const expected = [...ROLE_LABEL_PAGES, 'plastic-surgeon-automation/index.html', 'jelly-workspace/index.html', 'jelly-workspace/privacy.html',
    'shift-desk/index.html', 'shift-desk/routing/index.html', 'shift-desk/onboarding-checklist/index.html', 'shift-desk/failure-recovery/index.html']
    .filter(rel => rel !== '404.html' && rel !== 'llms.txt' && rel !== 'llms-full.txt' && rel !== 'site.webmanifest');
  assert.deepEqual(users.sort(), expected.sort(), 'the pages using og/home.jpg are exactly the reviewed list');
  for (const rel of users) {
    const html = read(rel);
    assert.equal(metaContent(html, 'property', 'og:image:alt'), CARD_ALT, `${rel}: og:image:alt matches the card`);
    assert.equal(metaContent(html, 'name', 'twitter:image:alt'), CARD_ALT, `${rel}: twitter:image:alt matches the card`);
    // Each tag keeps the markup style it had before (self-closing or plain), with no stray slash.
    const tags = html.match(/<meta (?:property="og:image:alt"|name="twitter:image:alt") content="[^"]*"( ?\/?)>/g) || [];
    assert.equal(tags.length, 2, `${rel}: exactly two well-formed image alt tags`);
  }
});

test('client language: internal hrefs and fragments on the n8n consulting page resolve locally', () => {
  const rel = 'n8n-consultant/index.html';
  for (const m of read(rel).matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
    const href = decode(m[1]);
    if (isSkippable(href)) continue;
    // This exact route is served by a separate Pages project, not this tree.
    if (SEPARATE_REPOS.includes(href)) {
      assert.ok(read('sitemap.xml').includes(`<loc>${SITE}${href}</loc>`));
      continue;
    }
    const { target, frag } = resolveHref(rel, href);
    assert.ok(fs.existsSync(path.join(root, target)), `${rel}: ${href} -> ${target} exists`);
    if (frag && target.endsWith('.html')) {
      assert.ok(read(target).includes(`id="${frag}"`), `${rel}: #${frag} exists in ${target}`);
    }
  }
});

test('client language: the social card stays a 1200x630 JPEG', () => {
  const buf = fs.readFileSync(path.join(root, 'og/home.jpg'));
  assert.equal(buf.readUInt16BE(0), 0xffd8, 'starts with a JPEG SOI marker');
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      assert.equal(buf.readUInt16BE(i + 5), 630, 'card height');
      assert.equal(buf.readUInt16BE(i + 7), 1200, 'card width');
      return;
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  assert.fail('no JPEG frame marker found');
});

test('every page in the sitemap has its own title, description, canonical and headline', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>(https:[^<]+?)<\/loc>/g)].map(m => m[1]);
  const seen = { title: new Map(), description: new Map(), headline: new Map() };
  for (const url of urls) {
    if (SEPARATE_REPOS.includes(url.slice(SITE.length))) continue; // separate Pages projects
    const rel = url.slice(SITE.length + 1);
    const file = rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel;
    const html = read(file);
    assert.ok(html.includes(`rel="canonical" href="${url}"`), `${file}: canonical matches the sitemap`);
    assert.doesNotMatch(html, /name="robots" content="[^"]*noindex/, `${file}: may be indexed`);
    assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: one h1`);
    assert.strictEqual(metaContent(html, 'property', 'og:url'), url, `${file}: og:url`);
    const now = { title: /<title>([^<]+)</.exec(html)[1], description: metaContent(html, 'name', 'description'),
      headline: stripTags(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)[1]) };
    assert.ok(now.description.length >= 70 && now.description.length <= 160, `${file}: description ${now.description.length}`);
    for (const key of ['title', 'description', 'headline']) {
      assert.ok(!seen[key].has(now[key]), `${file}: same ${key} as ${seen[key].get(now[key])}`);
      seen[key].set(now[key], file);
    }
    jsonLdBlocks(html).forEach(b => assert.doesNotThrow(() => JSON.parse(b), `${file}: JSON-LD parses`));
  }
  for (const [, link] of read('blog/feed.xml').matchAll(/<item>[\s\S]*?<link>([^<]+)</g)) assert.ok(urls.includes(link), `${link} is in the sitemap`);
});

test('every blog post is listed and links to a service or the assessment', () => {
  const posts = fs.readdirSync(path.join(root, 'blog')).filter(f => f.endsWith('.html') && f !== 'index.html');
  const list = read('blog/index.html');
  for (const post of posts) {
    assert.ok(list.includes(`href="/blog/${post}"`), `${post} is on the blog page`);
    const article = /<article[\s\S]*?<\/article>/.exec(read(`blog/${post}`))[0];
    if (post !== 'geo-not-schema.html') assert.match(article, /href="\/(?:n8n-consultant|small-business-ai-consultant|automation-assessment|law-firm-automation|clio-integrations)\/"/, `${post} links on`);
  }
});

test('every page in the sitemap has an update date, and says what it is and where it sits', () => {
  const entries = [...read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => m[1]);
  for (const entry of entries) {
    const url = /<loc>([^<]+)</.exec(entry)[1];
    assert.match(entry, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/, `${url}: lastmod`);
    const route = url.slice(SITE.length);
    if (route === '/' || route === '/blog/' || SEPARATE_REPOS.includes(route)) continue;
    const file = route.endsWith('/') ? `${route.slice(1)}index.html` : route.slice(1);
    const nodes = graphNodes(read(file));
    assert.ok(nodes.some(n => n.url === url || n.mainEntityOfPage), `${file}: structured data names the page`);
    if (route !== '/play/') assert.strictEqual(byType(nodes, 'BreadcrumbList')?.itemListElement.at(-1).item, url, `${file}: breadcrumb`);
  }
});

test('every project is on the projects page, in its list and in every footer', () => {
  const projects = [...SEPARATE_REPOS, '/shift-desk/'];
  const page = read('projects/index.html');
  const list = byType(graphNodes(page), 'CollectionPage').mainEntity.itemListElement.map(i => i.url);
  assert.deepEqual([...list].sort(), projects.map(p => SITE + p).sort());
  const urls = [...read('sitemap.xml').matchAll(/<loc>https:\/\/lorenzespinosa\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
  for (const url of urls) {
    if (/^(play|games)\//.test(url) || SEPARATE_REPOS.includes(`/${url}`)) continue;
    const file = url === '' || url.endsWith('/') ? `${url}index.html` : url;
    const footer = read(file).split('<footer').at(-1);
    for (const project of projects) assert.ok(footer.includes(`href="${project}"`), `${file}: footer links ${project}`);
  }
});

test('the homepage shows the Bad Day Test with a picture for each theme', () => {
  const html = read('index.html');
  const section = /<section [^>]*id="bad-day"[^>]*>[\s\S]*?<\/section>/.exec(html)?.[0];
  assert.ok(section, 'homepage has the Bad Day Test section');
  assert.match(section, /data-snap/);
  assert.match(section, /href="\/bad-day-test\/"/);
  assert.match(section, /made-up leads/);
  const pictures = [...section.matchAll(/<img [^>]*src="\/([^"]+)"[^>]*>/g)];
  assert.strictEqual(pictures.length, 2);
  for (const [tag, file] of pictures) {
    assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
    assert.match(tag, /width="\d+" height="\d+"/);
    assert.match(tag, /loading="lazy"/);
  }
});

test('the homepage shows Lead Gap with a picture for each theme', () => {
  const section = /<section [^>]*id="lead-gap"[^>]*>[\s\S]*?<\/section>/.exec(read('index.html'))?.[0];
  assert.ok(section, 'homepage has the Lead Gap section');
  assert.match(section, /data-snap/);
  assert.match(section, /href="\/lead-gap\/"/);
  assert.match(section, /made-up leads/);
  const pictures = [...section.matchAll(/<img [^>]*src="\/([^"]+)"[^>]*>/g)].map(([, file]) => file);
  assert.deepEqual(pictures, ['art/lead-gap-light.webp', 'art/lead-gap-dark.webp']);
  for (const file of pictures) assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
});

test('the client quotes read the same on the homepage and the n8n page, by role only', () => {
  const expected = [
    ['Plastic surgeon', '\u201cLorenz set up everything that manages my work, and I didn\u2019t have to hire another assistant for my personal life. He\u2019s good.\u201d'],
    ['Crypto project owner', '\u201cLorenz automated everything happening on our server, the tracker and all the rest. He also made us an awesome website that brings us more buyers.\u201d'],
  ];
  for (const file of ['index.html', 'n8n-consultant/index.html']) {
    const html = read(file);
    const quotes = [...html.matchAll(/<figure class="praise"><blockquote><p>([^<]+)<\/p><\/blockquote><figcaption>([^<]+)<\/figcaption><\/figure>/g)];
    assert.deepEqual(quotes.map(([, quote, by]) => [by, quote]), expected, file);
    assert.match(html, /<h2[^>]*>What clients say<\/h2>/, file);
  }
  assert.match(read('index.html'), /<section data-snap [^>]*id="client"/);
});

test('demo pages are offered to try, not as code to copy', () => {
  for (const file of ['index.html', 'projects/index.html', 'llms.txt', 'llms-full.txt']) {
    assert.doesNotMatch(read(file), /github\.com\/lorenzespinosa\/(?:missed-call-rescue|intake-reader|n8n-checkup|bad-day-test|lead-gap)\b/, file);
  }
});
