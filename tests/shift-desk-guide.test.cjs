const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const html = fs.readFileSync(path.join(__dirname, '..', 'shift-desk', 'index.html'), 'utf8')
const coral = fs.readFileSync(path.join(__dirname, '..', 'coral.css'), 'utf8')
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match => match[1])
const source = (needle) => scripts.find(script => script.includes(needle))

class FakeElement {
  constructor(document, id = '') {
    this.document = document
    this.id = id
    this.hidden = false
    this.textContent = ''
    this.innerHTML = ''
    this.dataset = {}
    this.attributes = {}
    this.children = []
    this.listeners = {}
    this.options = []
    this.value = ''
    this.style = {}
    this.className = ''
    this.classList = { toggle: () => {} }
  }

  get length() { return this.options.length }
  get selectedIndex() { return Math.max(0, this.options.findIndex(option => option.value === this.value)) }
  set selectedIndex(value) { this.value = this.options[value]?.value || '' }
  setAttribute(name, value) { this.attributes[name] = String(value) }
  getAttribute(name) { return this.attributes[name] }
  removeAttribute(name) { delete this.attributes[name] }
  toggleAttribute(name, force) {
    if (force) this.attributes[name] = ''
    else delete this.attributes[name]
  }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener) }
  click() { for (const listener of this.listeners.click || []) listener() }
  focus() { this.document.activeElement = this }
  getBoundingClientRect() { return {height: 0, bottom: 0} }
  scrollIntoView() {}
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
}

function fakeDocument() {
  const ids = new Map()
  const document = {
    activeElement: null,
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, new FakeElement(document, id))
      return ids.get(id)
    },
    createElement() { return new FakeElement(document) },
    querySelectorAll(selector) {
      if (selector === '[data-example]') return this.examples
      if (selector === '[data-queue]') return this.queues
      return []
    }
  }
  document.examples = ['routing', 'email', 'failure', 'review'].map(value => {
    const element = new FakeElement(document)
    element.dataset.example = value
    return element
  })
  document.queues = ['Identity', 'Workplace', 'Service'].map(value => {
    const element = new FakeElement(document)
    element.dataset.queue = value
    return element
  })
  const picker = document.getElementById('example-select')
  picker.options = ['routing', 'email', 'failure', 'review'].map(value => ({value, text: value}))
  return document
}

function loadDesk(document = null, {hash = ''} = {}) {
  const browser = {OperationsFixtures: {}, structuredClone}
  vm.createContext(browser)
  vm.runInContext(source('const train = ['), browser)
  vm.runInContext(source('const kb = ['), browser)
  vm.runInContext(source('const examples = {'), browser)
  vm.runInContext(source('function createSession'), browser)
  const sandbox = {
    ...browser,
    document,
    module: {exports: {}},
    require(id) {
      if (id === './core.js') return browser.Operations
      if (id === './fixtures/train.js') return browser.OperationsFixtures.train
      if (id === './fixtures/kb.js') return browser.OperationsFixtures.kb
      if (id === './fixtures/examples.js') return browser.OperationsFixtures.examples
      throw Error(`Unexpected require: ${id}`)
    },
    matchMedia: () => ({matches: true}),
    location: {hash}
  }
  vm.createContext(sandbox)
  const deskSource = source('function createDesk').replace(
    'if (isNode) module.exports = {createDesk}',
    'if (isNode) module.exports = {createDesk, mountDesk}'
  )
  vm.runInContext(deskSource, sandbox)
  return sandbox.module.exports
}

function mount() {
  const document = fakeDocument()
  const {createDesk, mountDesk} = loadDesk(document)
  const desk = createDesk()
  mountDesk(desk, document)
  return {document, desk, get: id => document.getElementById(id)}
}

test('first screen is one calm fictional request with one primary action', () => {
  assert.match(html, /Get each request to the right person before it gets lost in your inbox\./)
  assert.match(html, /<article id="ticket-detail"[^>]*data-step="1"/)
  assert.match(html, /<button type="button" id="begin" class="btn btn-primary">See who can help<\/button>/)
  assert.match(html, /Sample only\. Nothing is sent\./)
  assert.match(html, /<section class="examples" id="queue-ticket"[^>]*hidden/)
  assert.match(html, /<div class="route" id="route" hidden>/)
  assert.ok(html.indexOf('<details class="supporting"') < html.indexOf('<aside id="studies"'))

  const {get} = mount()
  assert.equal(get('ticket-detail').dataset.step, '1')
  assert.equal(get('ticket-status').textContent, 'A teammate asks for help')
  assert.equal(get('ticket-body').textContent, 'Can I open the shared folder?')
  assert.equal(get('begin').hidden, false)
  assert.equal(get('approve').hidden, true)
  assert.equal(get('reject').hidden, true)
  assert.equal(get('route').hidden, true)
  assert.equal(get('queue-ticket').hidden, true)
})

test('folder request moves through review and approval with the approved copy', () => {
  const {get} = mount()
  get('begin').click()
  assert.equal(get('ticket-detail').dataset.step, '2')
  assert.equal(get('ticket-status').textContent, 'You decide who gets it')
  assert.equal(get('guidance').textContent, 'The access team handles shared folders. You’re asking them to check, not giving anyone access.')
  assert.equal(get('approve').textContent, 'Send for review')
  assert.equal(get('reject').textContent, 'Don’t send')
  assert.equal(get('route').hidden, false)
  assert.equal(get('begin').hidden, true)
  assert.equal(get('ticket-status'), get('ticket-status').document.activeElement)

  get('approve').click()
  assert.equal(get('ticket-detail').dataset.step, '3')
  assert.equal(get('ticket-status').textContent, 'The access team has the request')
  assert.equal(get('guidance').textContent, 'Now you know who’s handling it. Nobody’s access changed.')
  assert.equal(get('next').textContent, 'Try a new hire request')
  assert.equal(get('next').hidden, false)
  assert.equal(get('reset').hidden, false)
  assert.equal(get('queue-ticket').hidden, false)
  assert.equal(get('team-label').textContent, 'Sent to')
  assert.ok(html.indexOf('id="queue-ticket"') > html.indexOf('id="completion-actions"'))
})

test('new hire, lost confirmation, unclear request, reject and replay stay guided', () => {
  const {get, desk} = mount()
  get('begin').click()
  get('approve').click()
  get('next').click()
  assert.equal(get('ticket-detail').dataset.step, '1')
  get('begin').click()
  assert.equal(get('checklist').children.length, 2)
  get('approve').click()
  assert.equal(get('ticket-detail').dataset.step, '3')

  get('next').click()
  get('begin').click()
  get('approve').click()
  assert.equal(desk.view().ticket.status, 'failed')
  assert.equal(get('retry').hidden, false)
  assert.equal(get('next').hidden, true)
  get('retry').click()
  assert.equal(desk.view().ticket.status, 'completed')
  assert.equal(desk.view().snapshot.writes.length, 1)
  get('replay').click()
  assert.match(get('replay-note').textContent, /No new request was created/)

  get('next').click()
  get('begin').click()
  assert.equal(get('approve').hidden, true)
  assert.equal(get('review-actions').hidden, false)
  const access = get('review-actions').document.queues.find(button => button.dataset.queue === 'Identity')
  access.click()
  assert.equal(get('approve').hidden, false)
  get('reject').click()
  assert.equal(get('ticket-status').textContent, 'This request wasn’t sent')
  get('reset').click()
  assert.equal(get('ticket-detail').dataset.step, '1')
  assert.equal(get('begin').hidden, false)
})

test('optional details show the actual source text behind every plain-language example', () => {
  const {get, desk, document} = mount()
  assert.match(html, /How the suggestion works[\s\S]*id="source-subject"[\s\S]*id="source-body"[\s\S]*id="prediction"/)
  for (const example of document.examples) {
    example.click()
    const {ticket} = desk.view()
    assert.equal(get('source-subject').textContent, ticket.subject)
    assert.equal(get('source-body').textContent, ticket.body)
    for (const source of ticket.sources) {
      const text = `${ticket.subject} ${ticket.body}`.toLowerCase()
      for (const word of source.matched) assert.ok(text.includes(word))
    }
  }
})

test('walkthrough height is reserved without collapsing the intro or snapping the card', () => {
  const script = source('function createDesk')
  assert.match(script, /function reserveHeight\(\)/)
  assert.match(script, /Math\.max\(reserved, Math\.ceil\(height\)\)/)
  assert.match(script, /document\.fonts\?\.ready\.then/)
  assert.match(script, /liveScope\.cloneNode\(true\)/)
  assert.match(script, /render\(scope, sample, isStarted\)/)
  assert.match(script, /for \(const queue of \['Identity', 'Workplace', 'Service'\]\)/)
  assert.match(script, /querySelector\?\.\('#nav'\)/)
  assert.match(script, /new root\.ResizeObserver/)
  assert.match(script, /max-width: 44rem\) and \(max-height: 41rem/)
  assert.doesNotMatch(script, /get\('ticket-detail'\)\.scrollIntoView/)
  assert.doesNotMatch(coral, /walkthrough-wrap:has\(\[data-step="2"\],\[data-step="3"\]\)/)
})

test('core fixtures still support approval, checklists, safe retry and manual selection', () => {
  const {createDesk} = loadDesk()
  const routing = createDesk()
  routing.approve()
  assert.equal(routing.view().ticket.status, 'completed')
  assert.equal(routing.view().snapshot.assignments.length, 1)

  const onboarding = createDesk('email')
  assert.equal(onboarding.view().ticket.action.steps.length, 2)

  const failure = createDesk('failure')
  failure.approve()
  assert.equal(failure.view().ticket.status, 'failed')
  failure.retry()
  assert.equal(failure.view().ticket.status, 'completed')
  assert.equal(failure.view().snapshot.attempts.length, 2)
  assert.equal(failure.view().snapshot.writes.length, 1)
  assert.equal(failure.view().snapshot.assignments.length, 1)

  const review = createDesk('review')
  assert.equal(review.view().ticket.action.queue, null)
  review.select('Identity')
  review.approve()
  assert.equal(review.view().ticket.status, 'completed')
})

// F-001: support content stays hidden (visibility only) until the desk commits its reserved height.
function recordingRoot(log) {
  const classes = new Set()
  return {
    dataset: {},
    classList: {
      add(name) { classes.add(name); log.push(`add:${name}`) },
      remove(name) { classes.delete(name); log.push(`remove:${name}`) },
      contains: name => classes.has(name)
    },
    has: name => classes.has(name)
  }
}

function pendingMount({hash = '', late = false, throwOnReserve = false} = {}) {
  const log = []
  const document = fakeDocument()
  const element = recordingRoot(log)
  element.classList.add('desk-pending')
  if (late) element.dataset.desk = 'late'
  document.documentElement = element
  const desk = document.getElementById('desk')
  let hidden = true
  Object.defineProperty(desk, 'hidden', {get: () => hidden, set(value) { hidden = value; log.push(`desk.hidden=${value}`) }})
  // reserveHeight() first reads the live scope, which is #desk in the fake DOM (no closest)
  desk.getBoundingClientRect = () => {
    log.push('desk.rect')
    if (throwOnReserve && desk.hidden === false) throw new Error('audit-injected-reserve')
    return {width: 0, height: 0, bottom: 0}
  }
  const card = document.getElementById('ticket-detail')
  card.getBoundingClientRect = () => { log.push('ticket-detail.rect'); return {width: 0, height: 0, bottom: 0} }
  const supporting = document.getElementById('supporting')
  let open = false
  Object.defineProperty(supporting, 'open', {get: () => open, set(value) { open = value; log.push(`supporting.open=${value}`) }})
  const {createDesk, mountDesk} = loadDesk(document, {hash})
  let error = null
  try { mountDesk(createDesk(), document) } catch (caught) { error = caught }
  return {log, error, element, get: id => document.getElementById(id)}
}

test('head script gates support content with a bounded, idempotent release', () => {
  const head = scripts[0]
  assert.match(head, /desk-pending/)
  assert.match(html, /\.desk-pending #desk ~ \*,\.desk-pending \.site-footer\{visibility:hidden\}/)
  assert.doesNotMatch(html, /\.desk-pending[^{]*\{[^}]*display:\s*none/)
  const run = () => {
    const log = []
    const timers = []
    const listeners = []
    const element = recordingRoot(log)
    const sandbox = {
      document: {documentElement: element, addEventListener: (type, fn, options) => listeners.push({type, fn, options})},
      localStorage: {getItem: () => null},
      matchMedia: () => ({matches: false}),
      setTimeout: (fn, delay) => { timers.push({fn, delay, cleared: false}); return timers.length },
      clearTimeout: id => { if (timers[id - 1]) timers[id - 1].cleared = true }
    }
    vm.createContext(sandbox)
    vm.runInContext(head, sandbox)
    return {log, timers, listeners, element}
  }
  const ready = run()
  assert.ok(ready.element.has('desk-pending'))
  const dcl = ready.listeners.filter(listener => listener.type === 'DOMContentLoaded')
  assert.equal(dcl.length, 1)
  assert.equal(dcl[0].options?.once, true)
  const bound = ready.timers.filter(timer => timer.delay === 4000)
  assert.equal(bound.length, 1)
  dcl[0].fn()
  assert.ok(!ready.element.has('desk-pending'))
  assert.ok(bound[0].cleared, 'DOMContentLoaded clears the 4000ms timer')
  bound[0].fn()
  assert.equal(ready.element.dataset.desk, undefined, 'a released page is never marked late')

  const slow = run()
  slow.timers.find(timer => timer.delay === 4000).fn()
  assert.equal(slow.element.dataset.desk, 'late')
  assert.ok(!slow.element.has('desk-pending'))
})

test('the gate lifts after the first reserved height and before the hash section opens', () => {
  const {log, error} = pendingMount({hash: '#studies'})
  assert.equal(error, null)
  const shown = log.indexOf('desk.hidden=false')
  const reserved = log.indexOf('desk.rect', shown)
  const released = log.indexOf('remove:desk-pending')
  const opened = log.indexOf('supporting.open=true')
  assert.ok(shown >= 0 && reserved > shown, `order: ${log.join(' > ')}`)
  assert.ok(released > reserved, `release after the first reserveHeight(): ${log.join(' > ')}`)
  assert.ok(opened > released, `release before showSection(): ${log.join(' > ')}`)
})

test('a late engine never inserts the desk', () => {
  const {log, error, get, element} = pendingMount({late: true})
  assert.equal(error, null)
  assert.equal(get('desk').hidden, true)
  assert.equal(get('ticket-status').textContent, '', 'render() never ran')
  assert.ok(!log.includes('desk.hidden=false'))
  assert.equal(element.dataset.desk, 'late')
})

for (const hash of ['', '#queue-ticket']) {
  test(`a failure before the reserved height rolls the desk back${hash ? ` (${hash})` : ''}`, () => {
    const {error, get, element} = pendingMount({hash, throwOnReserve: true})
    assert.equal(error?.message, 'audit-injected-reserve')
    assert.equal(get('desk').hidden, true)
    assert.equal(get('queue-ticket').hidden, true)
    assert.equal(get('ticket-detail').style.minHeight, '')
    assert.ok(!element.has('desk-pending'))
  })
}

test('the mount call site lifts the gate and rethrows when mounting throws', () => {
  const engine = source('function createDesk')
  const site = /else (try \{ mountDesk\(createDesk\(\), root\.document\) \} catch \(error\) \{[^\n]*\})\n/.exec(engine)
  assert.ok(site, 'call-site try/catch present')
  const log = []
  const element = recordingRoot(log)
  element.classList.add('desk-pending')
  const document = {documentElement: element, getElementById() { throw new Error('audit-injected') }}
  const sandbox = {root: {document}, createDesk: () => ({}), mountDesk: (desk, doc) => doc.getElementById('desk')}
  vm.createContext(sandbox)
  assert.throws(() => vm.runInContext(site[1], sandbox), /audit-injected/)
  assert.ok(!element.has('desk-pending'))
})

// Optional real layout suite: serve the project locally and set SHIFT_DESK_URL to
// the /shift-desk/ page. Requires Playwright only for this browser run.
if (process.env.SHIFT_DESK_URL) {
  const {chromium} = require('playwright')
  const frames = page => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))))
  const height = page => page.locator('#ticket-detail').evaluate(el => el.getBoundingClientRect().height)
  const visible = (page, selectors) => page.evaluate(selectors => {
    const top = document.querySelector('#nav').getBoundingClientRect().bottom
    return selectors.filter(selector => {
      const box = document.querySelector(selector).getBoundingClientRect()
      return !box.height || box.top < top || box.bottom > innerHeight
    })
  }, selectors)

  for (const colorScheme of ['light', 'dark']) {
    test(`Shift Desk viewport transitions (${colorScheme})`, async t => {
      const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH})
      t.after(() => browser.close())
      const open = async (subtest, width, height) => {
        const page = await browser.newPage({viewport: {width, height}, colorScheme, isMobile: width < 500})
        subtest.after(() => page.close())
        const response = await page.goto(process.env.SHIFT_DESK_URL)
        assert.equal(await response.text(), html, 'preview must serve the tested HTML')
        await page.evaluate(() => document.fonts.ready)
        await frames(page)
        return page
      }
      for (const width of [1440, 1280]) {
        await t.test(`height-only resize at ${width}px keeps review visible`, async st => {
          const page = await open(st, width, 900)
          for (let i = 0; i < 20 && !(await page.locator('#begin:focus').count()); i++) {
            await page.keyboard.press('Tab')
          }
          assert.equal(await page.locator('#begin:focus').count(), 1)
          await page.keyboard.press('Enter')
          assert.equal(await page.evaluate(() => scrollY), 0)
          await page.setViewportSize({width, height: 480})
          await frames(page)
          assert.equal(await page.locator('#ticket-status:focus').count(), 1)
          assert.deepEqual(await visible(page, ['#ticket-status', '#approve', '#reject']), [])
        })
      }
      await t.test('capped wrapper: 1160 to 1440 matches a fresh checklist', async st => {
        const page = await open(st, 1160, 900)
        const fresh = await open(st, 1440, 900)
        const expected = await height(fresh)
        await page.click('#begin')
        await page.setViewportSize({width: 1440, height: 900})
        await frames(page)
        const heights = [await height(page)]
        for (const button of ['#approve', '#next', '#begin', '#approve']) {
          await page.click(button)
          heights.push(await height(page))
          assert.equal(await page.evaluate(() => scrollY), 0)
        }
        assert.deepEqual(heights, Array(5).fill(expected))
      })
      for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
        await t.test(`explicit example selection shows the request at ${width}px`, async st => {
          const page = await open(st, width, height)
          await page.click('#supporting > summary')
          await page.click('#browse')
          await page.waitForSelector('#queue-ticket:focus')
          await page.selectOption('#example-select', 'review')
          await frames(page)
          assert.equal(await page.locator('#example-select').inputValue(), 'review')
          assert.deepEqual(await visible(page, ['#ticket-subject', '#ticket-body', '#ticket-status', '#begin']), [])
          await page.click('#begin')
          const sizes = await page.locator('.step-line, #route .labels li, #route strong').evaluateAll(
            nodes => nodes.map(el => parseFloat(getComputedStyle(el).fontSize)))
          assert.ok(Math.min(...sizes) >= 14, `workflow sizes: ${sizes}`)
        })
      }
    })
  }
}
