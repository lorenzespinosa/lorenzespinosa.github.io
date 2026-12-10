'use strict';
// Runs the real js/assessment.js in a VM against a minimal fake DOM, and drives it like a visitor.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../js/assessment.js'), 'utf8');

function element(extra = {}) {
  const listeners = {};
  return {
    textContent: '', hidden: false, disabled: false, value: '', style: {}, attrs: {}, ...extra,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    setAttribute(k, v) { this.attrs[k] = v; },
    focus() { this.focused = true; },
    select() { this.selected = true; },
    fire(type, event = {}) { return (listeners[type] || []).map(fn => fn({ target: this, ...event })); },
  };
}

// The .as-body element: re-creates its queryable children each time innerHTML is assigned.
function bodyElement() {
  let html = '', inputs = [], found = {};
  const body = element();
  Object.defineProperty(body, 'innerHTML', {
    get: () => html,
    set(v) {
      html = v;
      found = {};
      inputs = [...v.matchAll(/<input type="(\w+)" name="(\w+)" value="(\d+)"( checked)?><span>([^<]*)<\/span>/g)]
        .map(m => element({ type: m[1], name: m[2], value: m[3], checked: !!m[4], label: m[5] }));
    },
  });
  const markers = {
    legend: '<legend', '.as-res': 'class="as-res"', '[data-copy]': 'data-copy>', '[data-restart]': 'data-restart>',
    '[data-send]': 'data-send>', '.as-copy': 'class="as-copy"', '.as-copy textarea': '<textarea', '.as-copy-msg': 'class="as-copy-msg"',
  };
  const initial = { '[data-copy]': 'Copy summary', '[data-send]': 'Send without email' };
  body.querySelector = sel => {
    if (!markers[sel] || !html.includes(markers[sel])) return null;
    return (found[sel] ||= element({ textContent: initial[sel] || '', hidden: sel === '.as-copy' }));
  };
  body.querySelectorAll = sel => (sel === 'input:checked' ? inputs.filter(i => i.checked) : sel === 'input' ? inputs : []);
  Object.defineProperty(body, 'inputs', { get: () => inputs });
  return body;
}

function loadAssessment({ globals = {}, webhookUrl } = {}) {
  const parts = {
    '.as-body': bodyElement(), '.as-bar i': element(), '.as-count': element(),
    '[data-back]': element(), '[data-next]': element(), '.as-live': element(), '.as-nav': element(),
  };
  const root = { querySelector: sel => parts[sel] };
  const document = { getElementById: id => (id === 'assess' ? root : null), execCommand: () => false, ...globals.document };
  let source = SOURCE;
  if (webhookUrl) {
    const blank = "const WEBHOOK_URL='';";
    assert.ok(source.includes(blank), 'webhook constant found for instrumentation');
    source = source.replace(blank, `const WEBHOOK_URL=${JSON.stringify(webhookUrl)};`);
  }
  vm.runInNewContext(source, { navigator: {}, setTimeout, clearTimeout, AbortController, ...globals, document });

  const body = parts['.as-body'], next = parts['[data-next]'];
  const page = {
    body, nextButton: next, live: parts['.as-live'],
    options: () => body.inputs.map(i => i.label),
    question: () => body.inputs[0] && body.inputs[0].name,
    checked: () => body.inputs.filter(i => i.checked).map(i => i.label),
    // Click one option by its visible label.
    pick(label) {
      const input = body.inputs.find(i => i.label === label);
      assert.ok(input, `option "${label}" offered on question "${page.question()}" (has: ${page.options().join(' | ')})`);
      if (input.type === 'radio') { body.inputs.forEach(i => { i.checked = false; }); input.checked = true; }
      else input.checked = !input.checked;
      body.fire('change', { target: input });
    },
    next() { assert.strictEqual(next.disabled, false, `Next enabled on "${page.question()}"`); next.fire('click'); },
    // Answer every question. `answers` maps question id to a label, label list, or option index.
    complete(answers = {}) {
      const all = { ...DEFAULTS, ...answers };
      while (body.inputs.length) {
        const id = page.question(), want = all[id];
        assert.ok(want !== undefined, `test has an answer for "${id}"`);
        [].concat(want).forEach(w => page.pick(typeof w === 'number' ? body.inputs.at(w).label : w));
        page.next();
      }
      return page.results();
    },
    results() {
      const h = body.innerHTML;
      return {
        score: Number(/class="as-num">([^<]*)</.exec(h)[1]),
        hours: Number((/about (\S+) staff hours/.exec(h) || [, 0])[1]),
        recs: [...h.matchAll(/<li><b>([^<]*)<\/b>/g)].map(m => m[1]),
        html: h,
      };
    },
  };
  return page;
}

// Index into each question's options: 0 is the most manual answer for scored workflow questions.
const DEFAULTS = {
  industry: 0, size: 1, tools: 'Airtable', volume: 1, intake: 0, speed: 0,
  stage: 0, comms: 0, docs: 0, report: 0, pain: 'Missed next steps',
};

module.exports = { loadAssessment };
