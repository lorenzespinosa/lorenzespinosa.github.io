'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.env.SITE_ROOT || path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'automation-assessment/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles/assessment.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'js/assessment.js'), 'utf8');
const { loadAssessment } = require('./helpers/assessment-page.cjs');

test('assessment has a dedicated intro/workspace layout and metadata follows the title', () => {
  assert.match(html, /class="wrap assessment-layout"/);
  assert.match(html, /class="assessment-workspace"/);
  assert.ok(html.indexOf('class="post-title"') < html.indexOf('class="post-meta"'));
  assert.match(html, /class="assessment-context"/);
  assert.match(css, /grid-template-areas:"intro" "workspace" "author"/);
  assert.match(css, /\.assessment-context\{display:block;grid-area:context/);
});

test('progress uses compositor transforms rather than layout animation', () => {
  assert.match(js, /bar\.style\.transform=`scaleX\(\$\{step\/Q\.length\}\)`/);
  assert.match(js, /bar\.style\.transform='scaleX\(1\)'/);
  assert.doesNotMatch(js, /bar\.style\.width/);
  assert.match(css, /\.as-bar i\{[^}]*transition:transform/);
});

test('generated results keep existing actions ahead of recommendations', () => {
  const page = loadAssessment();
  const result = page.complete();
  const actions = result.html.indexOf('class="as-cta"');
  const recommendations = result.html.indexOf('class="as-recs"');
  assert.ok(actions >= 0 && recommendations >= 0);
  assert.ok(actions < recommendations);
  for (const label of ['Email my results to Lorenz', 'Copy summary', 'Start over']) {
    assert.ok(result.html.includes(label));
  }
});

test('progress follows forward, back, results and restart behavior', () => {
  const page = loadAssessment();
  assert.equal(page.bar.style.transform, 'scaleX(0)');
  const chosen = page.options()[0];
  page.pick(chosen);
  page.next();
  assert.equal(page.bar.style.transform, `scaleX(${1 / 11})`);
  page.back();
  assert.equal(page.bar.style.transform, 'scaleX(0)');
  assert.deepEqual(page.checked(), [chosen]);
  page.complete();
  assert.equal(page.bar.style.transform, 'scaleX(1)');
  page.restart();
  assert.equal(page.bar.style.transform, 'scaleX(0)');
  assert.equal(page.question(), 'industry');
});

test('review fixes target menu overflow, button reflow, contrast and result insets', () => {
  assert.match(css, /\.as-nav\{[^}]*flex-wrap:wrap/);
  assert.match(css, /\.assessment-page \.as-nav \.btn\{[^}]*flex:0 1 auto;white-space:normal/);
  assert.match(css, /\.assessment-page \.mobile-nav\{overflow:visible\}/);
  assert.match(css, /\.assessment-page \.mobile-nav-panel\{[^}]*overflow-y:auto/);
  assert.doesNotMatch(css, /\.assessment-page a:not\(\.btn\):active/);
  assert.match(css, /\[data-restart\]:active\{[^}]*color:var\(--color-ink\)/);
  assert.match(css, /\.as-body>\.cta-micro\{/);
  assert.match(css, /\.as-body>\.as-txt\{/);
});

test('rapid keyboard navigation cannot carry a smooth scroll past the next question', () => {
  const shared = html.indexOf('href="/styles/main.css"');
  assert.ok(shared >= 0 && html.indexOf('href="/styles/assessment.css"') > shared);
  const rootScroll = css.match(/^html\s*\{[^}]*scroll-behavior:\s*([\w-]+)/m);
  assert.equal(rootScroll?.[1], 'auto', 'Tab to Next must finish scrolling before the new legend is measured');
});

test('focused targets use native visual-viewport reveal with measured sticky-header padding', () => {
  function harness({ rect, viewport, scrollY = 0, navRect = { top: 0, bottom: 64, height: 64 } }) {
    const scrolls = [];
    const rootStyle = {};
    const window = {
      innerHeight: 844, scrollY, visualViewport: viewport,
      scrollTo: () => { throw new Error('layout scrollTo must not be used for focus reveal'); },
    };
    const nav = { getBoundingClientRect: () => navRect };
    const documentElement = { style: rootStyle };
    const page = loadAssessment({ globals: { window, document: { documentElement, querySelector: selector => selector === '.site-nav' ? nav : null } } });
    page.setRect(rect);
    page.setScrollHandler((el, options) => {
      scrolls.push({ el, options });
      if (viewport) {
        viewport.offsetTop = Math.max(0, window.scrollY + el.rect.top - parseFloat(rootStyle.scrollPaddingTop));
        navRect.top = viewport.offsetTop;
        navRect.bottom = viewport.offsetTop + navRect.height;
      }
    });
    page.pick(page.options()[0]);
    return { page, scrolls, rootStyle, window };
  }

  const visible = harness({ rect: { top: 200, bottom: 250, height: 50 } });
  visible.page.next();
  assert.equal(visible.scrolls.length, 0, 'already-visible target does not move');
  assert.equal(visible.rootStyle.scrollPaddingTop, '76px');

  const tall = harness({ rect: { top: 200, bottom: 1000, height: 800 } });
  tall.page.next();
  assert.equal(tall.scrolls.length, 0, 'visible beginning of a tall target does not move');

  const smallBelow = harness({ rect: { top: 800, bottom: 900, height: 50 } });
  smallBelow.page.next();
  assert.equal(smallBelow.scrolls.length, 1, 'small target below the viewport reveals');

  const tallBelowViewport = { offsetTop: 0, height: 422, scale: 2 };
  const tallBelowNav = { top: 0, bottom: 64, height: 64 };
  const tallBelow = harness({ rect: { top: 1580, bottom: 2249, height: 669 }, viewport: tallBelowViewport, navRect: tallBelowNav });
  tallBelow.page.next();
  assert.equal(tallBelow.scrolls.length, 1, 'tall target beginning below the viewport reveals');
  assert.equal(tallBelowViewport.offsetTop, 1504);
  assert.equal(tallBelowViewport.scale, 2);
  assert.ok(1580 >= tallBelowNav.bottom + 12);

  const obscured = harness({ rect: { top: -72.66, bottom: -20.84, height: 51.82 }, navRect: { top: 0, bottom: 128, height: 128 } });
  obscured.page.next();
  assert.equal(obscured.scrolls.length, 1);
  assert.equal(obscured.scrolls[0].options.block, 'start');
  assert.equal(obscured.scrolls[0].options.inline, 'nearest');
  assert.equal(obscured.scrolls[0].options.behavior, 'instant');
  assert.equal(obscured.scrolls[0].el.focusOptions.preventScroll, true);
  assert.equal(obscured.rootStyle.scrollPaddingTop, '140px');

  const viewport = { offsetTop: 300, height: 450, scale: 2 };
  const navRect = { top: 300, bottom: 364, height: 64 };
  const zoomed = harness({ rect: { top: 174, bottom: 206, height: 32 }, viewport, navRect, scrollY: 0 });
  zoomed.page.next();
  assert.equal(zoomed.scrolls.length, 1, 'native reveal is requested at the former clamped-scroll boundary');
  assert.equal(viewport.offsetTop, 98, 'native reveal moves the visible viewport, not layout scrollY');
  assert.equal(zoomed.window.scrollY, 0);
  assert.equal(viewport.scale, 2, 'pinch zoom is preserved');
  assert.ok(174 >= navRect.bottom + 12, 'revealed target begins below the sticky header and gap');

  const zoomedVisible = harness({ rect: { top: 400, bottom: 430, height: 30 }, viewport: { offsetTop: 300, height: 450, scale: 2 }, navRect: { top: 300, bottom: 364, height: 64 } });
  zoomedVisible.page.next();
  assert.equal(zoomedVisible.scrolls.length, 0, 'target inside pinch-zoomed bounds stays put');

  assert.ok((js.match(/focusAndReveal\(body\.querySelector\('legend'\)\)/g) || []).length >= 3);
  assert.match(js, /focusAndReveal\(h\)/, 'results use the same reveal helper');
});

test('keyboard transition targets have visible focus treatment', () => {
  assert.match(css, /\.as-q legend:focus\{outline:3px solid var\(--color-focus\)/);
  assert.match(css, /\.as-res:focus\{outline:3px solid var\(--color-focus\)/);
});

test('recommendations can wrap enlarged text without a fixed indent', () => {
  assert.match(css, /\.as-recs\{[^}]*padding:0/);
  assert.match(css, /\.as-recs b,\.as-recs span\{[^}]*overflow-wrap:anywhere/);
  assert.match(css, /\.as-recs li\{[^}]*grid-template-columns:2rem minmax\(0,1fr\)/);
  assert.match(css, /@media \(max-width:40rem\)[\s\S]*\.as-recs li\{grid-template-columns:1\.5rem minmax\(0,1fr\)/);
});

test('assessment explains applicable scoring and limits', () => {
  assert.match(html.match(/class="post-lede">([^<]+)/)[1], /up to three/i);
  const note = html.split('class="assessment-score-note"')[1].split('</section>')[0];
  assert.match(note, /3 points.*applicable/i);
  assert.match(note, /Not applicable.*excluded/i);
  assert.match(note, /reply speed.*context only/i);
});

test('confidentiality guidance precedes no-script email and travels in both drafts', () => {
  const warning = 'Please keep this initial message general and leave out client names, matter details, or confidential information.';
  const fallback = html.split('<noscript>')[1].split('</noscript>')[0];
  assert.ok(fallback.split('<a ')[0].includes(warning));
  for (const markup of [fallback, loadAssessment().complete().html]) {
    const url = new URL(/href="(mailto:[^"]+)"/.exec(markup)[1].replaceAll('&amp;', '&'));
    assert.ok(url.searchParams.get('body')?.includes(warning));
  }
  const { html: results } = loadAssessment().complete();
  assert.match(results, />Email my results to Lorenz<\/a>/);
  assert.match(results, />Copy summary<\/button>/);
});

// A-001: the first question ships inert with the page so nothing is inserted above Next.
const asBody = () => {
  const open = '<div class="as-body">';
  const start = html.indexOf(open);
  assert.ok(start >= 0, '.as-body present');
  const end = html.indexOf('</div>\n  <div class="as-nav">', start);
  assert.ok(end > start, '.as-body closes before .as-nav');
  return html.slice(start + open.length, end);
};

test('the first question ships inert after the only noscript and equals the rendered step 0', () => {
  assert.equal(html.split('<noscript>').length - 1, 1);
  const body = asBody();
  assert.ok(body.startsWith('<noscript>'), 'the only noscript is inside .as-body');
  const after = body.split('</noscript>')[1];
  const page = loadAssessment();
  const rendered = page.body.innerHTML;
  assert.ok(rendered.includes('<fieldset class="as-q">'));
  assert.ok(!rendered.includes('inert'), 'render() output is never inert');
  assert.equal(after, rendered.replace('<fieldset class="as-q">', '<fieldset class="as-q" inert>'));
  assert.equal(after.split('<fieldset class="as-q" inert>').length - 1, 1);
  page.pick(page.options()[0]);
  page.next();
  assert.ok(!page.body.innerHTML.includes('inert'));
});

test('the head script marks JavaScript before its theme try block and only no-JS visitors lose the static question', () => {
  assert.match(html, /<head>[^]*?<script>document\.documentElement\.classList\.add\('js'\);try\{document\.documentElement\.dataset\.theme=/);
  assert.ok(css.includes('html:not(.js) .as-body>.as-q{display:none}'));
  // the new js class must not reveal-hide anything: the page has no .reveal elements
  assert.equal((html.match(/class="[^"]*\breveal\b/g) || []).length, 0);
});
