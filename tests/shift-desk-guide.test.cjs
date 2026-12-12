const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const html = fs.readFileSync(path.join(__dirname, '..', 'shift-desk', 'index.html'), 'utf8')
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

function loadDesk(document = null) {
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
    location: {hash: ''}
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
