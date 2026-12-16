#!/usr/bin/env node
'use strict'
// Opt-in browser regressions for the five Astra audit defects (quick task 261216-1os):
// F-004 assessment footer at root text 200%, F-002 reduced-motion Play demo, F-001 Shift Desk
// first paint, A-001 assessment first question, F-003 article reflow on a late display face.
//
// Not a *.test.cjs file, so `node --test tests/*.test.cjs` never loads it. Run from the site root:
//   node tests/browser/audit-fixes.cjs --out=DIR [--only=CHECK,...] [--baseline=DIR] [--red]
//        [--expect-fail=ID,...] [--provisional=ID,...] [--isolate=F003 --runs=N] [--f003-branch=B]
// Exit: 2 on any ERROR; 0 when every --expect-fail ID is FAIL, every other gated assertion is
// PASS and every --provisional ID is PASS or PROVISIONAL; otherwise 1. Writes DIR/run.log,
// DIR/summary.json and DIR/<CHECK>.json. Uses the installed Chrome via playwright-core; it
// downloads nothing and aborts every request that is not for 127.0.0.1.
// "root text 200%" below always means the root font size, not browser zoom.

const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const crypto = require('node:crypto')
const {execFileSync} = require('node:child_process')

const ROOT = process.cwd()
if (!fs.existsSync(path.join(ROOT, 'index.html')) || !fs.existsSync(path.join(ROOT, 'shift-desk/index.html'))) {
  console.error('audit-fixes: run from the site checkout root (index.html and shift-desk/index.html required)')
  process.exit(2)
}

// ---------- arguments ----------
const args = {}
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z0-9-]+)(?:=(.*))?$/.exec(a)
  if (!m) { console.error('audit-fixes: bad argument', a); process.exit(2) }
  args[m[1]] = m[2] === undefined ? true : m[2]
}
const list = v => (typeof v === 'string' && v ? v.split(',').map(s => s.trim()).filter(Boolean) : [])
const ONLY = list(args.only)
const EXPECT_FAIL = new Set(list(args['expect-fail']))
const PROV = new Set(list(args.provisional))
const RED = args.red === true
const ISOLATE = typeof args.isolate === 'string' ? args.isolate : null
const RUNS = Math.max(1, parseInt(args.runs || '3', 10) || 3)
const OUT = typeof args.out === 'string' ? args.out : null
const BASE = typeof args.baseline === 'string' ? args.baseline : null
const BRANCH = typeof args['f003-branch'] === 'string' ? args['f003-branch'] : null
const QDIR = '.planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence'
if (!OUT) { console.error('audit-fixes: --out=DIR is required'); process.exit(2) }
fs.mkdirSync(OUT, {recursive: true})
const LOG = path.join(OUT, 'run.log')
fs.writeFileSync(LOG, '')
function log(...parts) {
  const s = parts.join(' ')
  process.stdout.write(s + '\n')
  fs.appendFileSync(LOG, s + '\n')
}

// ---------- assertion store ----------
const ALL = {}
const CHECKS = {}
const C = check => (CHECKS[check] ||= {check, samples: {}, assertions: {}, baseline: {}})
function record(check, id, outcome, info = {}) {
  let o = outcome
  if (o === 'FAIL' && PROV.has(id) && info.provisionalEligible === true) o = 'PROVISIONAL'
  const a = {
    outcome: o, measured: info.measured === undefined ? null : info.measured,
    threshold: info.threshold === undefined ? null : info.threshold, reason: info.reason || '',
    provisionalEligible: info.provisionalEligible === true
  }
  if (info.wouldBe) a.wouldBe = info.wouldBe
  ALL[id] = a
  C(check).assertions[id] = a
  log(`${o.padEnd(11)} ${id}${a.reason ? '  - ' + a.reason : ''}`)
}
// mode: 'gated' (PASS/FAIL) or 'recorded' (RECORDED, with the would-be outcome kept)
function gate(check, id, ok, info = {}, mode = 'gated') {
  if (mode === 'recorded') return record(check, id, 'RECORDED', {...info, wouldBe: ok ? 'PASS' : 'FAIL'})
  record(check, id, ok ? 'PASS' : 'FAIL', info)
}
async function variant(check, ids, fn) {
  try { await fn() } catch (e) {
    const msg = String((e && e.message) || e).split('\n').slice(0, 3).join(' | ')
    log(`ERROR in ${check} [${ids.join(', ')}]: ${msg}`)
    for (const id of ids) if (!(id in ALL)) record(check, id, 'ERROR', {reason: msg})
  }
  for (const id of ids) if (!(id in ALL)) record(check, id, 'ERROR', {reason: 'assertion not evaluated'})
}
const precondition = (ok, what) => { if (!ok) throw new Error('precondition not met: ' + what) }
function baselineFor(check) {
  if (RED) return null
  if (!BASE) throw new Error(`no --baseline for guard ${check}`)
  const f = path.join(BASE, check + '.json')
  if (!fs.existsSync(f)) throw new Error('missing baseline ' + f)
  return JSON.parse(fs.readFileSync(f, 'utf8')).baseline || {}
}
const near = (a, b, tol) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol

// ---------- playwright-core ----------
function resolvePlaywright() {
  if (process.env.PLAYWRIGHT_CORE) return require(process.env.PLAYWRIGHT_CORE)
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {encoding: 'utf8'}).trim()
  return require(path.join(path.dirname(common), '.planning/shift-desk-site/test-deps/node_modules/playwright-core'))
}

// ---------- loopback server: GET only, cwd-rooted, release-on-checkpoint holds ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.txt': 'text/plain', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json'
}
const server = {holds: new Map(), transform: null, url: ''}
function makeHold(pathname, cut = null) {
  let release, hitResolve
  const promise = new Promise(r => { release = r })
  const hitP = new Promise(r => { hitResolve = r })
  return {pathname, cut, promise, release, hitP, hitResolve, hit: false, startedAt: null, error: null}
}
function setServer({holds = [], transform = null} = {}) {
  for (const h of server.holds.values()) h.release()
  server.holds = new Map(holds.map(h => [h.pathname, h]))
  server.transform = transform
}
async function releaseAfter(h, ms, waitHitMs = 10000) {
  await Promise.race([h.hitP, new Promise(r => setTimeout(r, waitHitMs))])
  if (!h.hit) { h.release(); return {hit: false} }
  const wait = h.startedAt + ms - Date.now()
  if (wait > 0) await new Promise(r => setTimeout(r, wait))
  h.release()
  return {hit: true, heldMs: Date.now() - h.startedAt}
}
const httpServer = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') { res.writeHead(405).end(); return }
    let pathname
    try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname) } catch { res.writeHead(400).end(); return }
    let file = path.resolve(ROOT, '.' + pathname)
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return }
    const ext = path.extname(file)
    let body = fs.readFileSync(file)
    if (ext === '.html' && server.transform) body = Buffer.from(server.transform(pathname, body.toString('utf8')), 'utf8')
    const headers = {'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store'}
    const h = server.holds.get(pathname)
    if (h && !h.hit) {
      h.hit = true
      h.startedAt = Date.now()
      h.hitResolve()
      res.writeHead(200, headers)
      if (h.cut) {
        const s = body.toString('utf8')
        const i = h.cut(s)
        if (!(i > 0)) { h.error = 'hold marker not found'; res.end(s); return }
        res.write(s.slice(0, i))
        await h.promise
        res.end(s.slice(i))
      } else {
        res.flushHeaders()
        await h.promise
        res.end(body)
      }
      return
    }
    headers['Content-Length'] = body.length
    res.writeHead(200, headers)
    res.end(body)
  } catch (e) {
    try { res.destroy(e) } catch {}
  }
})
const U = p => server.url + p
const injectRoot200 = (p, s) => s.replace('<head>', '<head><style id="audit-root-200">html{font-size:200%!important}</style>')

// ---------- in-page helpers ----------
const INIT = `(() => {
  const R = Element.prototype.getBoundingClientRect
  Object.defineProperty(window, '__auditRect', {value: e => R.call(e)})
  const desc = n => { if (!n) return null; if (n.nodeType !== 1) return n.nodeName; let s = n.tagName; if (n.id) s += '#' + n.id; if (n.classList && n.classList.length) s += '.' + [...n.classList].join('.'); return s }
  const rect = r => r ? {x: r.x, y: r.y, width: r.width, height: r.height} : null
  window.__ls = []
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        window.__ls.push({startTime: e.startTime, value: e.value, hadRecentInput: e.hadRecentInput,
          sources: (e.sources || []).map(s => { const chain = []; for (let n = s.node; n && chain.length < 14; n = n.parentNode) if (n.nodeType === 1 || n.nodeType === 3) chain.push(desc(n)); return {node: desc(s.node), chain, prev: rect(s.previousRect), curr: rect(s.currentRect)} })})
      }
    }).observe({type: 'layout-shift', buffered: true})
  } catch (e) { window.__lsError = String(e) }
  try { document.fonts.ready.then(() => { window.__fontsReadyAt = performance.now() }) } catch {}
})();`
const LIB = `
const RECT = window.__auditRect || (e => e.getBoundingClientRect())
const raf2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
const sleep = ms => new Promise(r => setTimeout(r, ms))
const box = e => { const r = RECT(e); return {left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height} }
const docBox = e => { const b = box(e); return {...b, docTop: b.top + scrollY, docLeft: b.left + scrollX} }
const desc = n => { if (!n) return null; if (n.nodeType !== 1) return n.nodeName; let s = n.tagName; if (n.id) s += '#' + n.id; if (n.classList && n.classList.length) s += '.' + [...n.classList].join('.'); return s }
const hiddenBy = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).visibility !== 'visible') return desc(n); return null }
const intersects = b => b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth && b.width + b.height > 0
const classify = e => {
  if (!e || !e.isConnected) return {cls: 'absent'}
  const cs = getComputedStyle(e), b = docBox(e)
  if (cs.display === 'none' || (b.width === 0 && b.height === 0)) return {cls: 'absent', rect: b}
  const h = hiddenBy(e)
  if (h) return {cls: 'hidden-pending', rect: b, hiddenBy: h, inViewport: intersects(b)}
  return {cls: intersects(b) ? 'painted-in-viewport' : 'offscreen', rect: b, inViewport: intersects(b)}
}
const shown = e => { const c = classify(e).cls; return c === 'painted-in-viewport' || c === 'offscreen' }
const collect = specs => {
  const seen = new Set(), out = []
  for (const s of specs) {
    const els = s.all ? [...document.querySelectorAll(s.sel)] : [document.querySelector(s.sel)]
    els.forEach((e, i) => {
      if (e && seen.has(e)) return
      if (e) seen.add(e)
      out.push({key: s.label + (s.all ? '[' + i + ']' : ''), desc: e ? desc(e) : null, ...classify(e)})
    })
    if (s.all && !els.length) out.push({key: s.label, desc: null, cls: 'absent'})
  }
  return out
}
const lineBoxes = el => {
  if (!el) return []
  const r = document.createRange(); r.selectNodeContents(el)
  const lines = []
  for (const x of [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0)) {
    const mid = (x.top + x.bottom) / 2
    const L = lines.find(l => mid >= l.top && mid <= l.bottom)
    if (!L) lines.push({top: x.top, bottom: x.bottom, left: x.left, right: x.right})
    else { L.top = Math.min(L.top, x.top); L.bottom = Math.max(L.bottom, x.bottom); L.left = Math.min(L.left, x.left); L.right = Math.max(L.right, x.right) }
  }
  return lines.sort((a, b) => a.top - b.top).map(l => ({top: l.top + scrollY, height: l.bottom - l.top, left: l.left, right: l.right}))
}
`
function ev(page, fn, arg) {
  const a = arg === undefined ? 'undefined' : JSON.stringify(arg)
  return page.evaluate(`(async () => {${LIB}\nreturn (${fn.toString()})(${a})})()`)
}
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what + ' timed out after ' + ms + 'ms')), ms))])

let browser
async function withPage(opts, fn) {
  const ctx = await browser.newContext({
    viewport: opts.viewport || {width: 1366, height: 768}, deviceScaleFactor: 1, colorScheme: 'light',
    reducedMotion: opts.reducedMotion || 'no-preference', javaScriptEnabled: opts.js !== false
  })
  const abortPaths = new Set(opts.abort || [])
  await ctx.route(u => u.hostname !== '127.0.0.1' || abortPaths.has(u.pathname), r => r.abort())
  if (opts.js !== false) {
    await ctx.addInitScript(INIT)
    for (const s of opts.init || []) await ctx.addInitScript(s)
  }
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  page.setDefaultNavigationTimeout(20000)
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true})
  if (opts.cpu) await cdp.send('Emulation.setCPUThrottlingRate', {rate: opts.cpu})
  if (opts.net) await cdp.send('Network.emulateNetworkConditions', {offline: false, ...opts.net})
  const errors = []
  page.on('pageerror', e => errors.push(String((e && e.message) || e)))
  try { return await fn({ctx, page, cdp, errors}) } finally {
    for (const h of server.holds.values()) h.release()
    await ctx.close().catch(() => {})
  }
}
async function checkpoint(page, {targets = [], atLeast = 0} = {}) {
  const cp = await withTimeout(ev(page, async ({targets, atLeast}) => {
    const t0 = performance.now()
    while (!performance.getEntriesByName('first-contentful-paint').length) {
      if (performance.now() - t0 > 10000) return {error: 'no first-contentful-paint entry within 10s'}
      await sleep(10)
    }
    while (performance.now() < atLeast) await sleep(10)
    await raf2()
    const at = performance.now()
    const fcp = performance.getEntriesByName('first-contentful-paint')[0].startTime
    if (!(fcp < at)) return {error: 'first-contentful-paint does not start before the checkpoint'}
    return {at, fcp, scrollY, innerWidth, innerHeight, targets: collect(targets)}
  }, {targets, atLeast}), 15000, 'paint checkpoint')
  if (cp.error) throw new Error('checkpoint: ' + cp.error)
  return cp
}
async function settle(page, extra = 600) {
  await page.waitForLoadState('load', {timeout: 20000})
  await withTimeout(ev(page, async ms => { await document.fonts.ready; await raf2(); await sleep(ms); await raf2() }, extra), 15000, 'settle')
}
const shifts = page => page.evaluate(() => ({ls: (window.__ls || []).slice(), fontsReadyAt: window.__fontsReadyAt ?? null, lsError: window.__lsError || null,
  fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime ?? null, now: performance.now()}))
const sum = es => es.reduce((s, e) => s + e.value, 0)
const vsum = es => es.reduce((s, e) => s + e.v, 0) // rounded {t, v, src} rows
const postFcp = (ls, fcp) => ls.filter(e => !e.hadRecentInput && e.startTime >= fcp)
const r6 = x => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x)

// =====================================================================================
// F004: assessment footer at root text 200% (documentElement font-size set after load)
// =====================================================================================
const FOOT = async ({root200}) => {
  if (root200) document.documentElement.style.setProperty('font-size', '200%', 'important')
  await document.fonts.ready; await raf2()
  document.querySelector('.site-footer').scrollIntoView({block: 'end', behavior: 'instant'})
  await raf2()
  const fi = document.querySelector('.site-footer .foot-in'), cs = getComputedStyle(fi), b = box(fi)
  const content = {left: b.left + parseFloat(cs.paddingLeft), right: b.right - parseFloat(cs.paddingRight), top: b.top + parseFloat(cs.paddingTop), bottom: b.bottom - parseFloat(cs.paddingBottom)}
  const links = [...document.querySelectorAll('.site-footer .foot-links a')].map(a => {
    const r = document.createRange(); r.selectNodeContents(a)
    return {label: a.textContent.trim().replace(/\s+/g, ' '), border: box(a),
      frags: [...r.getClientRects()].filter(x => x.width > 0 || x.height > 0).map(x => ({left: x.left, top: x.top, right: x.right, bottom: x.bottom, width: x.width, height: x.height}))}
  })
  return {iw: innerWidth, ih: innerHeight, scrollX, scrollY, scrollWidth: document.documentElement.scrollWidth, rootFontSize: getComputedStyle(document.documentElement).fontSize,
    footer: box(document.querySelector('.site-footer')), content, links}
}
async function checkF004() {
  const T = 0.5
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
    const id = a => `F004.${w}-200.${a}`
    await variant('F004', ['containment', 'non-overlap', 'contact-visible', 'no-hscroll'].map(id), async () => {
      await withPage({viewport: {width: w, height: h}, reducedMotion: 'reduce'}, async ({page}) => {
        setServer()
        await page.goto(U('/automation-assessment/'), {waitUntil: 'load'})
        const m = await ev(page, FOOT, {root200: true})
        precondition(m.links.length > 0, 'footer links present')
        C('F004').samples[`${w}-200`] = {label: 'root text 200%, not browser zoom', ...m}
        const right = Math.min(m.content.right, m.iw)
        const failing = [...new Set(m.links.filter(l => l.frags.some(f => f.left < m.content.left - T || f.right > right + T)).map(l => l.label))].sort()
        gate('F004', id('containment'), failing.length === 0, {measured: {failing, contentLeft: m.content.left, contentRight: m.content.right, innerWidth: m.iw}, threshold: '0.5px', reason: failing.length ? 'outside .foot-in content box: ' + failing.join(', ') : ''})
        C('F004').assertions[id('containment')].failing = failing
        const pairs = []
        for (let i = 0; i < m.links.length; i++) for (let j = i + 1; j < m.links.length; j++) {
          let worst = 0
          for (const f of m.links[i].frags) for (const g of m.links[j].frags) {
            const ox = Math.min(f.right, g.right) - Math.max(f.left, g.left), oy = Math.min(f.bottom, g.bottom) - Math.max(f.top, g.top)
            if (ox > T && oy > T) worst = Math.max(worst, ox)
          }
          if (worst) pairs.push({a: m.links[i].label, b: m.links[j].label, overlapX: r6(worst)})
        }
        gate('F004', id('non-overlap'), pairs.length === 0, {measured: {pairs}, threshold: '0.5px', reason: pairs.map(p => `${p.a}~${p.b} ${p.overlapX}px`).join('; ')})
        C('F004').assertions[id('non-overlap')].pairs = pairs
        const contacts = m.links.filter(l => l.label === 'LinkedIn' || l.label === 'Email')
        precondition(contacts.length === 2, 'LinkedIn and Email links present')
        const clipped = contacts.filter(l => l.frags.some(f => f.left < -T || f.right > m.iw + T || f.top < -T || f.bottom > m.ih + T))
        gate('F004', id('contact-visible'), clipped.length === 0, {measured: {scrollY: m.scrollY, footer: m.footer, contacts: contacts.map(l => ({label: l.label, frags: l.frags}))}, threshold: 'inside 0..innerWidth x 0..innerHeight +-0.5px',
          reason: clipped.map(l => `${l.label} ${l.frags.map(f => `${r6(f.left)}-${r6(f.right)}`).join(',')} vs ${m.iw}x${m.ih}`).join('; ')})
        gate('F004', id('no-hscroll'), m.scrollWidth <= m.iw, {measured: {scrollWidth: m.scrollWidth, innerWidth: m.iw}})
      })
    })
  }
}
async function checkF004Ctrl() {
  for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
    const id = `F004-CTRL.${w}-100.exact`
    await variant('F004-CTRL', [id], async () => {
      const base = baselineFor('F004-CTRL')
      await withPage({viewport: {width: w, height: h}, reducedMotion: 'reduce'}, async ({page}) => {
        setServer()
        await page.goto(U('/automation-assessment/'), {waitUntil: 'load'})
        const m = await ev(page, FOOT, {root200: false})
        const doc = m.links.map(l => ({label: l.label, border: {left: l.border.left + m.scrollX, top: l.border.top + m.scrollY, right: l.border.right + m.scrollX, bottom: l.border.bottom + m.scrollY},
          frags: l.frags.map(f => ({left: f.left + m.scrollX, top: f.top + m.scrollY, right: f.right + m.scrollX, bottom: f.bottom + m.scrollY}))}))
        C('F004-CTRL').samples[`${w}-100`] = m
        C('F004-CTRL').baseline[`${w}-100`] = doc
        if (RED) return gate('F004-CTRL', id, true, {reason: 'baseline recorded'})
        const want = base[`${w}-100`]
        precondition(Array.isArray(want), 'baseline entry ' + w)
        const diffs = []
        const cmp = (a, b, where) => { for (const k of ['left', 'top', 'right', 'bottom']) if (!near(a[k], b[k], 0.5)) diffs.push(`${where}.${k} ${r6(b[k])}->${r6(a[k])}`) }
        if (want.length !== doc.length) diffs.push(`link count ${want.length}->${doc.length}`)
        doc.forEach((l, i) => {
          const b = want[i]
          if (!b || b.label !== l.label) { diffs.push(`link ${i} label`); return }
          cmp(l.border, b.border, l.label + '.border')
          if (b.frags.length !== l.frags.length) diffs.push(`${l.label} fragments ${b.frags.length}->${l.frags.length}`)
          else l.frags.forEach((f, k) => cmp(f, b.frags[k], `${l.label}.frag${k}`))
        })
        gate('F004-CTRL', id, diffs.length === 0, {measured: {diffs}, threshold: '0.5px vs RED baseline', reason: diffs.slice(0, 6).join('; ')})
      })
    })
  }
}

// =====================================================================================
// F002: homepage workflow demo under reduced motion
// =====================================================================================
const MAIN_NODES = ['trigger', 'validate', 'process', 'deliver', 'audit']
const F2_INSTALL = () => {
  const snap = () => ({
    nodes: Object.fromEntries([...document.querySelectorAll('#canvas .gnode')].map(n => [n.dataset.n, [...n.classList].sort().join(' ')])),
    wires: [...document.querySelectorAll('#wires path')].map(p => [...p.classList].sort().join(' ')),
    badges: [...document.querySelectorAll('#canvas .itembadge, #canvas .errlabel')].map(b => [...b.classList].sort().join(' '))
  })
  const st = window.__f2 = {pulses: 0, frames: [], sync: []}
  window.__f2snap = () => ({...snap(), pulses: st.pulses, live: document.querySelectorAll('#wires .pulse').length})
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('pulse')) st.pulses++ })
    .observe(document.getElementById('wires'), {childList: true, subtree: true})
  document.getElementById('run').addEventListener('click', () => {
    st.sync.push(window.__f2snap())
    requestAnimationFrame(() => st.frames.push({...window.__f2snap(), t: performance.now()}))
  })
  return true
}
const has = (s, k, c) => (s.nodes[k] || '').split(' ').includes(c)
const shownBadges = s => s.badges.filter(b => b.split(' ').includes('itembadge') && b.split(' ').includes('show')).length
const doneCount = s => Object.keys(s.nodes).filter(k => has(s, k, 'done')).length
function finished(s) {
  const nodesOk = MAIN_NODES.every(k => has(s, k, 'run') && has(s, k, 'done'))
  const fallbackIdle = !has(s, 'fallback', 'run') && !has(s, 'fallback', 'done')
  const badges = shownBadges(s)
  return {ok: nodesOk && badges === 4 && fallbackIdle && s.pulses === 0, nodesOk, badges, fallbackIdle, pulses: s.pulses}
}
const classSets = s => JSON.stringify({nodes: s.nodes, wires: s.wires, badges: s.badges})
const F2_ALIASES = [['home', '/'], ['index', '/index.html']]
const f2CtrlEnd = {}
async function checkF002Ctrl() {
  for (const [alias, p] of F2_ALIASES) {
    const id = `F002-CTRL.normal-${alias}.replay`
    await variant('F002-CTRL', [id], async () => {
      const base = baselineFor('F002-CTRL')
      await withPage({}, async ({page}) => {
        setServer()
        await page.goto(U(p), {waitUntil: 'load'})
        await ev(page, F2_INSTALL)
        await ev(page, () => { document.querySelector('.editor').scrollIntoView({block: 'center', behavior: 'instant'}) })
        let auto
        try {
          auto = await (await page.waitForFunction(() => { const s = window.__f2snap(); const d = Object.values(s.nodes).filter(c => c.split(' ').includes('done')).length; const b = s.badges.filter(c => c.split(' ').includes('itembadge') && c.split(' ').includes('show')).length; return d === 5 && b === 4 ? s : null }, undefined, {timeout: 12000, polling: 50})).jsonValue()
        } catch { throw new Error('precondition not met: auto-run did not complete within 12s with the editor in view') }
        const before = auto.pulses
        await page.click('#run')
        const sync = await (await page.waitForFunction(() => window.__f2.sync[0] || null, undefined, {timeout: 3000})).jsonValue()
        let end = null
        try {
          end = await (await page.waitForFunction(b => { const s = window.__f2snap(); const d = Object.values(s.nodes).filter(c => c.split(' ').includes('done')).length; const n = s.badges.filter(c => c.split(' ').includes('itembadge') && c.split(' ').includes('show')).length; return d === 5 && n === 4 && s.pulses > b && s.live === 0 ? s : null }, before, {timeout: 8000, polling: 50})).jsonValue()
        } catch {}
        const reasons = []
        if (shownBadges(sync) !== 0) reasons.push(`badges after click ${shownBadges(sync)}`)
        if (!end) reasons.push('did not return to 5 done and 4 badges with a pulse within 8s')
        if (end && base && base[alias] && classSets(end) !== base[alias]) reasons.push('end-state class sets differ from RED baseline')
        if (end) { f2CtrlEnd[alias] = classSets(end); C('F002-CTRL').baseline[alias] = classSets(end) }
        C('F002-CTRL').samples[alias] = {auto, sync, end}
        gate('F002-CTRL', id, reasons.length === 0, {measured: {badgesAfterClick: shownBadges(sync), end: end && {done: doneCount(end), badges: shownBadges(end), pulses: end.pulses - before}}, reason: reasons.join('; ')})
      })
    })
  }
}
async function f2FirstFrame(page, n, timeout = 3000) {
  return (await page.waitForFunction(n => window.__f2.frames[n] || null, n, {timeout})).jsonValue()
}
async function checkF002() {
  for (const [alias, p] of F2_ALIASES) {
    const id = a => `F002.reduced-${alias}.${a}`
    await variant('F002', ['first-frame-finished', 'stable', 'matches-normal-end'].map(id), async () => {
      let normalEnd = f2CtrlEnd[alias]
      if (!normalEnd) { const b = baselineFor('F002-CTRL'); normalEnd = b && b[alias] }
      await withPage({reducedMotion: 'reduce'}, async ({page}) => {
        setServer()
        await page.goto(U(p), {waitUntil: 'load'})
        await ev(page, F2_INSTALL)
        await page.click('#run')
        const first = await f2FirstFrame(page, 0)
        const f = finished(first)
        gate('F002', id('first-frame-finished'), f.ok, {measured: f, threshold: '5 main nodes run+done, 4 badges, fallback idle, 0 pulses', reason: f.ok ? '' : `first frame: ${f.badges} badges, nodes finished ${f.nodesOk}, fallback idle ${f.fallbackIdle}, pulses ${f.pulses}`})
        await page.waitForTimeout(1500)
        const later = await page.evaluate(() => window.__f2snap())
        await page.click('#run')
        const second = await f2FirstFrame(page, 1)
        const stable = classSets(later) === classSets(first) && later.pulses === first.pulses && classSets(second) === classSets(first) && second.pulses === first.pulses
        gate('F002', id('stable'), stable, {measured: {laterEqual: classSets(later) === classSets(first), secondEqual: classSets(second) === classSets(first), pulses: later.pulses}})
        C('F002').samples[alias] = {first, later, second}
        precondition(!!normalEnd, 'F002-CTRL normal end state available')
        gate('F002', id('matches-normal-end'), classSets(first) === normalEnd, {measured: {first: classSets(first), normalEnd}})
      })
    })
  }
}
const TIMER_INIT = `(() => { const ST = window.setTimeout; window.__timers = []; window.setTimeout = function (fn, d, ...rest) { if (typeof fn === 'function' && (fn.name === 'run' || fn.name === 'autoRun')) window.__timers.push({delay: d, at: performance.now(), name: fn.name}); return ST.call(window, fn, d, ...rest) } })();`
async function checkF002Live() {
  const ids = ['F002-LIVE.home.queued-timer-suppressed', 'F002-LIVE.home.click-finished']
  await variant('F002-LIVE', ids, async () => {
    await withPage({init: [TIMER_INIT]}, async ({page}) => {
      setServer()
      await page.goto(U('/'), {waitUntil: 'load'})
      await ev(page, F2_INSTALL)
      await ev(page, () => { document.querySelector('.editor').scrollIntoView({block: 'center', behavior: 'instant'}) })
      let timer
      try { timer = await (await page.waitForFunction(() => window.__timers[0] || null, undefined, {timeout: 8000, polling: 5})).jsonValue() } catch { throw new Error('precondition not met: no run/autoRun timer was queued within 8s') }
      await page.emulateMedia({reducedMotion: 'reduce'})
      const now = await page.evaluate(() => performance.now())
      precondition(now < timer.at + timer.delay, `switch happened before the queued ${timer.name} timer fired (${r6(now)} >= ${r6(timer.at + timer.delay)})`)
      await page.waitForFunction(t => performance.now() >= t, timer.at + timer.delay + 1500, {timeout: 10000, polling: 20})
      const s = await page.evaluate(() => window.__f2snap())
      const touched = Object.keys(s.nodes).filter(k => has(s, k, 'run') || has(s, k, 'done'))
      const ok = touched.length === 0 && shownBadges(s) === 0 && s.pulses === 0
      C('F002-LIVE').samples.timer = {timer, switchAt: now, after: s}
      gate('F002-LIVE', ids[0], ok, {measured: {timer, switchAt: r6(now), touched, badges: shownBadges(s), pulses: s.pulses}, reason: ok ? '' : `queued ${timer.name} ran after the switch: ${touched.join(',')}`})
      await page.click('#run')
      const first = await f2FirstFrame(page, 0)
      const f = finished(first)
      C('F002-LIVE').samples.click = first
      gate('F002-LIVE', ids[1], f.ok, {measured: f, reason: f.ok ? '' : `first frame: ${f.badges} badges`})
    })
  })
}

// =====================================================================================
// F001: Shift Desk first paint while the engine script is held
// =====================================================================================
const F1_TARGETS = [
  {label: '#supporting', sel: '#supporting'}, {label: '#studies', sel: '#studies'}, {label: '.study.frame', sel: '.study.frame'},
  {label: '.site-footer', sel: '.site-footer'}, {label: '.index-grid a', sel: '.study.frame .index-grid a', all: true},
  {label: '#desk~*', sel: '#main > #desk ~ *:not([hidden])', all: true}
]
const cutAfterFooter = s => { const i = s.indexOf('</footer><script>'); return i < 0 ? -1 : i + '</footer>'.length }
const F1_HELD = [
  ['held-1366-cpu5', {viewport: {width: 1366, height: 768}, cpu: 5, primary: true}],
  ['held-1366-reduced', {viewport: {width: 1366, height: 768}, reducedMotion: 'reduce'}],
  ['held-390', {viewport: {width: 390, height: 844}}],
  ['held-768', {viewport: {width: 768, height: 1024}}],
  ['held-1366-root200', {viewport: {width: 1366, height: 768}, root200: true}]
]
const F1_STATE = () => {
  const g = id => document.getElementById(id)
  return {deskHidden: g('desk') ? g('desk').hidden : null, queueHidden: g('queue-ticket') ? g('queue-ticket').hidden : null,
    minHeight: g('ticket-detail') ? g('ticket-detail').style.minHeight : null, clones: document.querySelectorAll('.walkthrough-wrap[aria-hidden="true"]').length,
    pending: document.documentElement.classList.contains('desk-pending'), late: document.documentElement.dataset.desk || null,
    shown: {supporting: shown(g('supporting')), study: shown(document.querySelector('.study.frame')), footer: shown(document.querySelector('.site-footer')), desk: shown(g('desk'))}}
}
async function f1Load(name, o, {hold = true, hash = '', recorded = false} = {}) {
  const h = hold ? makeHold('/shift-desk/', cutAfterFooter) : null
  setServer({holds: h ? [h] : [], transform: o.root200 ? injectRoot200 : null})
  return withPage({viewport: o.viewport, cpu: o.cpu, reducedMotion: o.reducedMotion}, async ({page}) => {
    await page.goto(U('/shift-desk/' + hash), {waitUntil: 'commit'})
    const cp = await checkpoint(page, {targets: F1_TARGETS})
    const st = await ev(page, F1_STATE)
    if (h && h.error) throw new Error(h.error)
    if (hold) {
      precondition(st.deskHidden === true, '#desk.hidden at the checkpoint')
      precondition(st.minHeight === '', '#ticket-detail min-height empty at the checkpoint')
    }
    if (o.primary) {
      const s = cp.targets.find(t => t.key === '#supporting')
      precondition(s && s.rect && s.cls !== 'absent' && s.inViewport, 'anchor #supporting layout box intersects the viewport')
    } else precondition(cp.targets.some(t => t.cls !== 'absent' && t.inViewport), 'a target layout box intersects the viewport')
    const rel = h ? await releaseAfter(h, 1200) : null
    await settle(page)
    const settled = await ev(page, specs => collect(specs), F1_TARGETS)
    const sh = await shifts(page)
    const usable = await ev(page, F1_STATE)
    let beginOk = true
    try { await page.locator('#begin').click({trial: true, timeout: 3000}) } catch { beginOk = false }
    return {cp, st, rel, settled, sh, usable, beginOk}
  })
}
function f1Premount(r) {
  const byKey = Object.fromEntries(r.settled.map(t => [t.key, t]))
  const painted = r.cp.targets.filter(t => t.cls === 'painted-in-viewport')
  const displaced = painted.map(t => ({key: t.key, at: r6(t.rect.docTop), settled: byKey[t.key] && byKey[t.key].rect ? r6(byKey[t.key].rect.docTop) : null}))
    .filter(d => d.settled === null || Math.abs(d.at - d.settled) > 1)
  return {displaced, classes: Object.fromEntries(r.cp.targets.map(t => [t.key, t.cls]))}
}
async function checkF001() {
  const pendingCls = []
  const premountOk = []
  for (const [name, o] of F1_HELD) {
    const id = a => `F001.${name}.${a}`
    await variant('F001', [id('premount-displaced'), id('settled-usable')], async () => {
      let r
      try { r = await f1Load(name, o) } catch (e) { pendingCls.push({id: id('cls'), error: e}); premountOk.push(false); throw e }
      const pm = f1Premount(r)
      const counted = postFcp(r.sh.ls, r.cp.fcp)
      C('F001').samples[name] = {label: o.root200 ? 'root text 200%, not browser zoom' : '', checkpoint: r.cp, state: r.st, release: r.rel, settled: r.settled, shifts: r.sh}
      const sup = r.cp.targets.find(t => t.key === '#supporting')
      gate('F001', id('premount-displaced'), pm.displaced.length === 0, {measured: {...pm, supporting: sup && {cls: sup.cls, top: r6(sup.rect && sup.rect.docTop)}}, threshold: '1px',
        reason: pm.displaced.map(d => `${d.key} painted at ${d.at} vs settled ${d.settled}`).join('; ')})
      premountOk.push(pm.displaced.length === 0)
      pendingCls.push({id: id('cls'), cls: sum(counted), entries: counted, fontsReadyAt: r.sh.fontsReadyAt, full: sum(r.sh.ls.filter(e => !e.hadRecentInput))})
      const u = r.usable.shown
      const ok = u.desk && u.supporting && u.study && u.footer && r.beginOk
      gate('F001', id('settled-usable'), ok, {measured: {...u, beginClickable: r.beginOk}})
    })
  }
  const allPremount = premountOk.length === F1_HELD.length && premountOk.every(Boolean)
  for (const p of pendingCls) {
    if (p.error) { record('F001', p.id, 'ERROR', {reason: String(p.error.message || p.error).slice(0, 200)}); continue }
    const eligible = allPremount && p.fontsReadyAt !== null && p.entries.every(e => e.startTime > p.fontsReadyAt)
    gate('F001', p.id, p.cls <= 0.01, {measured: {cls: r6(p.cls), fullCls: r6(p.full), entries: p.entries.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(s => s.node)}))}, threshold: 0.01, provisionalEligible: eligible})
  }
  for (let i = 1; i <= 3; i++) {
    const name = `natural-1366-cpu5-r${i}`, id = a => `F001.${name}.${a}`
    await variant('F001', [id('premount-displaced'), id('cls')], async () => {
      const r = await f1Load(name, {viewport: {width: 1366, height: 768}, cpu: 5}, {hold: false})
      const pm = f1Premount(r)
      const counted = postFcp(r.sh.ls, r.cp.fcp)
      C('F001').samples[name] = {checkpoint: r.cp, settled: r.settled, shifts: r.sh}
      gate('F001', id('premount-displaced'), pm.displaced.length === 0, {measured: pm}, 'recorded')
      gate('F001', id('cls'), sum(counted) <= 0.01, {measured: {cls: r6(sum(counted))}}, 'recorded')
    })
  }
}
async function checkF001Hash() {
  for (const [key, hash, target] of [['studies', '#studies', 'studies'], ['queue', '#queue-ticket', 'queue-ticket']]) {
    const id = `F001-HASH.held-1366-${key}.focus-visible`
    await variant('F001-HASH', [id], async () => {
      const h = makeHold('/shift-desk/', cutAfterFooter)
      setServer({holds: [h]})
      await withPage({viewport: {width: 1366, height: 768}}, async ({page}) => {
        await page.goto(U('/shift-desk/' + hash), {waitUntil: 'commit'})
        await checkpoint(page)
        await releaseAfter(h, 1200)
        await settle(page)
        const m = await ev(page, t => {
          const el = document.getElementById(t)
          const chain = []
          for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push({n: desc(n), v: getComputedStyle(n).visibility})
          return {active: document.activeElement === el, activeDesc: desc(document.activeElement), chainVisible: chain.every(c => c.v === 'visible'), chain, supportingOpen: document.getElementById('supporting').open}
        }, target)
        const ok = m.active && m.chainVisible && (key !== 'studies' || m.supportingOpen)
        gate('F001-HASH', id, ok, {measured: m})
      })
    })
  }
}
function f1Transform(kind) {
  const src = fs.readFileSync(path.join(ROOT, 'shift-desk/index.html'), 'utf8')
  if (kind === 'engine-missing') {
    const k = src.indexOf('function createDesk')
    const a = src.lastIndexOf('<script>', k), b = src.indexOf('</script>', k)
    if (k < 0 || a < 0 || b < 0) throw new Error('precondition not met: engine script not found')
    return src.slice(0, a) + src.slice(b + '</script>'.length)
  }
  if (kind === 'engine-throws') {
    const lit = 'mountDesk(createDesk(), root.document)'
    if (src.split(lit).length !== 2) throw new Error('precondition not met: mount literal not found exactly once')
    return src.replace(lit, "mountDesk(createDesk(), {getElementById(){throw new Error('audit-injected')}})")
  }
  return src
}
const RESERVE_INIT = `(() => {
  const R = Element.prototype.getBoundingClientRect
  let fired = false
  window.__reservePatch = {fired: false}
  Element.prototype.getBoundingClientRect = function () {
    if (!fired && this.classList && this.classList.contains('walkthrough-wrap')) {
      const d = document.getElementById('desk')
      if (d && d.hidden === false) { fired = true; window.__reservePatch = {fired: true, deskHidden: d.hidden}; throw new Error('audit-injected-reserve') }
    }
    return R.call(this)
  }
})();`
async function checkF001Fail() {
  const mode = RED ? 'recorded' : 'gated'
  for (const [name, kind, hash] of [['engine-missing', 'engine-missing', ''], ['engine-throws', 'engine-throws', ''], ['reserve-throws', 'reserve-throws', ''], ['reserve-throws-queue', 'reserve-throws', '#queue-ticket']]) {
    const ids = [`F001-FAIL.${name}.recovered`, `F001-FAIL.${name}.cls`]
    await variant('F001-FAIL', ids, async () => {
      const body = f1Transform(kind)
      setServer({transform: (p, s) => (p === '/shift-desk/' ? body : s)})
      await withPage({viewport: {width: 1366, height: 768}, init: kind === 'reserve-throws' ? [RESERVE_INIT] : []}, async ({page, errors}) => {
        await page.goto(U('/shift-desk/' + hash), {waitUntil: 'domcontentloaded'})
        const st = await withTimeout(ev(page, async () => {
          const nav = performance.getEntriesByType('navigation')[0]
          while (!nav.domContentLoadedEventStart) await sleep(5)
          while (performance.now() < nav.domContentLoadedEventStart + 500) await sleep(10)
          return {dcl: nav.domContentLoadedEventStart, at: performance.now(), patch: window.__reservePatch || null}
        }), 10000, 'DOMContentLoaded+500ms')
        const s500 = await ev(page, F1_STATE)
        await settle(page)
        const sh = await shifts(page)
        if (kind === 'engine-throws') precondition(errors.some(e => e.includes('audit-injected')), 'pageerror audit-injected observed')
        if (kind === 'reserve-throws') {
          precondition(errors.some(e => e.includes('audit-injected-reserve')), 'pageerror audit-injected-reserve observed')
          precondition(st.patch && st.patch.fired === true && st.patch.deskHidden === false, 'reserve patch fired with #desk.hidden===false')
        }
        const reasons = []
        if (!s500.shown.supporting) reasons.push('#supporting hidden')
        if (!s500.shown.study) reasons.push('.study.frame hidden')
        if (!s500.shown.footer) reasons.push('footer hidden')
        if (s500.deskHidden !== true) reasons.push('#desk visible')
        if (kind === 'reserve-throws') {
          if (s500.queueHidden !== true) reasons.push('#queue-ticket visible')
          if (s500.minHeight !== '') reasons.push('min-height ' + s500.minHeight)
          if (s500.clones) reasons.push('measurement clone left')
          if (s500.pending) reasons.push('desk-pending still set')
        }
        const cls = sum(postFcp(sh.ls, sh.fcp))
        C('F001-FAIL').samples[name] = {at500: s500, timing: st, errors, shifts: sh}
        gate('F001-FAIL', ids[0], reasons.length === 0, {measured: s500, reason: reasons.join('; ')}, mode)
        gate('F001-FAIL', ids[1], cls <= 0.01, {measured: {cls: r6(cls)}, threshold: 0.01}, mode)
      })
    })
  }
}
async function checkF001Late() {
  const mode = RED ? 'recorded' : 'gated'
  const ids = ['F001-LATE.held-4500.late-visible', 'F001-LATE.held-4500.no-insert', 'F001-LATE.held-4500.cls']
  await variant('F001-LATE', ids, async () => {
    const h = makeHold('/shift-desk/', cutAfterFooter)
    setServer({holds: [h]})
    await withPage({viewport: {width: 1366, height: 768}}, async ({page}) => {
      await page.goto(U('/shift-desk/'), {waitUntil: 'commit'})
      await checkpoint(page)
      const at4300 = await withTimeout(ev(page, async () => { while (performance.now() < 4300) await sleep(10); return {t: performance.now(), released: !!document.getElementById('desk') && false} }), 10000, '4300ms checkpoint')
      const s = await ev(page, F1_STATE)
      precondition(h.hit && Date.now() - h.startedAt < 4500, 'engine still held at the 4300ms checkpoint')
      const releaseAt = await page.evaluate(() => performance.now())
      await releaseAfter(h, 4500)
      await settle(page)
      const after = await ev(page, F1_STATE)
      const sh = await shifts(page)
      const lateShift = sh.ls.filter(e => !e.hadRecentInput && e.startTime > releaseAt)
      const cls = sum(postFcp(sh.ls, sh.fcp))
      C('F001-LATE').samples.run = {at4300, s, after, releaseAt, shifts: sh}
      gate('F001-LATE', ids[0], s.late === 'late' && s.shown.supporting && s.shown.study && s.shown.footer && !s.pending, {measured: s}, mode)
      gate('F001-LATE', ids[1], after.deskHidden === true && lateShift.length === 0, {measured: {deskHidden: after.deskHidden, entriesAfterRelease: lateShift.length}}, mode)
      gate('F001-LATE', ids[2], cls <= 0.01, {measured: {cls: r6(cls)}, threshold: 0.01}, mode)
    })
  })
}
async function checkF001Resize() {
  const ids = ['F001-RESIZE.1366.cold-excludes-resize', 'F001-RESIZE.1366.desk-visible', 'F001-RESIZE.1366.begin-clickable', 'F001-RESIZE.1366.postLoadResize']
  await variant('F001-RESIZE', ids, async () => {
    setServer()
    await withPage({viewport: {width: 1366, height: 768}}, async ({page}) => {
      await page.goto(U('/shift-desk/'), {waitUntil: 'load'})
      await settle(page)
      const before = await shifts(page)
      const r = await ev(page, async () => {
        const at = performance.now(), minBefore = document.getElementById('ticket-detail').style.minHeight
        document.documentElement.style.fontSize = '32px'
        await raf2(); await sleep(1000); await raf2()
        return {at, minBefore, minAfter: document.getElementById('ticket-detail').style.minHeight, deskShown: shown(document.getElementById('desk'))}
      })
      const after = await shifts(page)
      const cold = postFcp(after.ls, after.fcp).filter(e => e.startTime < r.at)
      const post = after.ls.filter(e => !e.hadRecentInput && e.startTime >= r.at)
      let beginOk = true
      try { await page.locator('#begin').click({trial: true, timeout: 3000}) } catch { beginOk = false }
      const coldCls = sum(cold)
      C('F001-RESIZE').samples.run = {r, before, after}
      gate('F001-RESIZE', ids[0], near(coldCls, sum(postFcp(before.ls, before.fcp)), 1e-9) && !cold.some(e => post.includes(e)), {measured: {coldCls: r6(coldCls), postLoadResize: r6(sum(post))}})
      gate('F001-RESIZE', ids[1], r.deskShown, {measured: {deskShown: r.deskShown}})
      gate('F001-RESIZE', ids[2], beginOk, {measured: {beginOk}})
      record('F001-RESIZE', ids[3], 'RECORDED', {measured: {postLoadResize: r6(sum(post)), minHeightBefore: r.minBefore, minHeightAfter: r.minAfter}, reason: 'diagnostic only'})
    })
  })
}
async function checkF001Ctrl() {
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const id = a => `F001-CTRL.${w}.${a}`
    const flow = ['begin-route', 'approve-completion', 'next-subject', 'reset-step1', 'supporting-opens'].map(id)
    await variant('F001-CTRL', flow, async () => {
      setServer()
      await withPage({viewport: {width: w, height: h}}, async ({page}) => {
        await page.goto(U('/shift-desk/'), {waitUntil: 'load'})
        await settle(page)
        const q = fn => page.evaluate(fn)
        await page.click('#begin')
        gate('F001-CTRL', id('begin-route'), await q(() => document.getElementById('route').hidden === false))
        await page.click('#approve')
        gate('F001-CTRL', id('approve-completion'), await q(() => document.getElementById('completion-actions').hidden === false))
        const subj = await q(() => document.getElementById('ticket-subject').textContent)
        await page.click('#next')
        const subj2 = await q(() => document.getElementById('ticket-subject').textContent)
        gate('F001-CTRL', id('next-subject'), subj2 !== subj, {measured: {before: subj, after: subj2}})
        await page.click('#begin'); await page.click('#approve'); await page.click('#reset')
        gate('F001-CTRL', id('reset-step1'), await q(() => document.getElementById('ticket-detail').dataset.step === '1'))
        await page.click('#supporting > summary')
        gate('F001-CTRL', id('supporting-opens'), await q(() => document.getElementById('supporting').open === true))
      })
    })
    await variant('F001-CTRL', [id('nojs')], async () => {
      setServer()
      await withPage({viewport: {width: w, height: h}, js: false}, async ({page}) => {
        await page.goto(U('/shift-desk/'), {waitUntil: 'load'})
        const m = await page.evaluate(`(() => {${LIB}
          const ns = document.querySelector('#main noscript')
          return {deskDisplay: getComputedStyle(document.getElementById('desk')).display, noscript: ns ? {text: ns.textContent.trim(), shown: shown(ns)} : null,
            supporting: shown(document.getElementById('supporting')), study: shown(document.querySelector('.study.frame')), footer: shown(document.querySelector('.site-footer')),
            pending: document.documentElement.classList.contains('desk-pending')}})()`)
        const ok = m.deskDisplay === 'none' && m.noscript && m.noscript.shown && /Enable JavaScript/.test(m.noscript.text) && m.supporting && m.study && m.footer && !m.pending
        gate('F001-CTRL', id('nojs'), ok, {measured: m})
      })
    })
  }
}

// =====================================================================================
// A001: assessment first question while only js/assessment.js is held
// =====================================================================================
const A1_HELD = [
  ['held-768', {viewport: {width: 768, height: 1024}}], ['held-390', {viewport: {width: 390, height: 844}}],
  ['held-1366', {viewport: {width: 1366, height: 768}}], ['held-768-root200', {viewport: {width: 768, height: 1024}, root200: true}]
]
const A1_CP = () => {
  const next = document.querySelector('[data-next]'), count = document.querySelector('.as-count'), body = document.querySelector('.as-body')
  const q = document.querySelector('.as-body > .as-q')
  const cb = docBox(count)
  const opts = q ? [...q.querySelectorAll('.as-opt')].map(o => ({inViewport: intersects(box(o)), rect: box(o)})) : []
  window.__nextS = []
  const f = () => { window.__nextS.push({t: performance.now(), top: RECT(next).top + scrollY}); if (!window.__stopS) requestAnimationFrame(f) }
  f()
  return {next: {disabled: next.disabled, text: next.textContent.trim(), top: box(next).top + scrollY}, count: {...cb, inViewport: intersects(cb), text: count.textContent.trim()},
    body: docBox(body), q: {...classify(q), ownIntersects: q ? intersects(box(q)) : false}, options: opts.length, optionsInViewport: opts.filter(o => o.inViewport).length, optionRects: opts.map(o => o.rect)}
}
async function a1Load(o, {hold = true, interact = null} = {}) {
  const h = hold ? makeHold('/js/assessment.js') : null
  setServer({holds: h ? [h] : [], transform: o.root200 ? injectRoot200 : null})
  return withPage({viewport: o.viewport, reducedMotion: 'reduce'}, async ({page}) => {
    await page.goto(U('/automation-assessment/'), {waitUntil: 'commit'})
    const cp = await checkpoint(page)
    const m = await ev(page, A1_CP)
    precondition(m.next.disabled === true && m.next.text === 'Next', '[data-next] disabled with the text Next')
    precondition(m.count.width > 0 && m.count.height > 0 && m.count.inViewport, '.as-count layout box non-zero and intersecting the viewport')
    const pre = interact ? await interact(page, m) : null
    const rel = h ? await releaseAfter(h, 1200) : null
    await settle(page)
    const settled = await page.evaluate(() => { window.__stopS = true; const n = document.querySelector('[data-next]'); return {samples: window.__nextS, nextTop: window.__auditRect(n).top + scrollY, q: !!document.querySelector('.as-body > .as-q')} })
    const sh = await shifts(page)
    const post = interact && interact.post ? await interact.post(page) : null
    return {cp, m, pre, rel, settled, sh, post}
  })
}
function a1Assert(name, r, mode) {
  const id = a => `A001.${name}.${a}`
  const q = r.m.q
  const painted = q.cls === 'painted-in-viewport' && q.ownIntersects && r.m.options === 7
  gate('A001', id('question-painted'), painted, {measured: {cls: q.cls, rect: q.rect || null, options: r.m.options, optionsInViewport: r.m.optionsInViewport, body: r.m.body},
    reason: painted ? '' : (q.cls === 'absent' ? 'absent' : `${q.cls}, ${r.m.options} options`)}, mode)
  const s = r.settled
  const tops = [r.m.next.top, ...s.samples.map(x => x.top)]
  const worst = Math.max(...tops.map(t => Math.abs(t - s.nextTop)))
  gate('A001', id('next-stable'), worst <= 1, {measured: {checkpointTop: r6(r.m.next.top), settledTop: r6(s.nextTop), worstDelta: r6(worst), samples: s.samples.length}, threshold: '1px',
    reason: worst <= 1 ? '' : `Next ${r6(r.m.next.top)} -> ${r6(s.nextTop)}`}, mode)
  const counted = postFcp(r.sh.ls, r.cp.fcp)
  gate('A001', id('cls'), sum(counted) <= 0.01, {measured: {cls: r6(sum(counted)), fullCls: r6(sum(r.sh.ls.filter(e => !e.hadRecentInput))), entries: counted.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(x => x.node)}))}, threshold: 0.01}, mode)
}
async function checkA001() {
  for (const [name, o] of A1_HELD) {
    await variant('A001', ['question-painted', 'next-stable', 'cls'].map(a => `A001.${name}.${a}`), async () => {
      const r = await a1Load(o)
      C('A001').samples[name] = {label: o.root200 ? 'root text 200%, not browser zoom' : '', checkpoint: r.cp, m: r.m, release: r.rel, settled: r.settled, shifts: r.sh}
      a1Assert(name, r, 'gated')
    })
  }
  for (let i = 1; i <= 3; i++) {
    const name = `natural-768-r${i}`
    await variant('A001', ['question-painted', 'next-stable', 'cls'].map(a => `A001.${name}.${a}`), async () => {
      const r = await a1Load({viewport: {width: 768, height: 1024}}, {hold: false})
      C('A001').samples[name] = {checkpoint: r.cp, m: r.m, settled: r.settled, shifts: r.sh}
      a1Assert(name, r, RED ? 'recorded' : 'gated')
    })
  }
}
async function checkA001Preinit() {
  const ids = ['A001-PREINIT.held-768.inert', 'A001-PREINIT.held-768.post-init-choice']
  await variant('A001-PREINIT', ids, async () => {
    const interact = async (page, m) => {
      if (!m.optionRects.length) return {notApplicable: true}
      const r = m.optionRects[0]
      await page.mouse.click(r.left + r.width / 2, r.top + r.height / 2)
      return ev(page, async () => {
        await raf2()
        const body = document.querySelector('.as-body'), first = body.querySelector('input')
        const checked = body.querySelectorAll('input:checked').length
        const activeInBody = body.contains(document.activeElement)
        const before = document.activeElement
        if (first) first.focus()
        return {checked, activeInBody, focusMoved: document.activeElement !== before, activeAfter: desc(document.activeElement), nextDisabled: document.querySelector('[data-next]').disabled}
      })
    }
    interact.post = async page => {
      const r = await ev(page, () => box(document.querySelector('.as-body .as-opt')))
      await page.mouse.click(r.left + r.width / 2, r.top + r.height / 2)
      return ev(page, async () => { await raf2(); const i = document.querySelector('.as-body input'); return {checked: i.checked, nextDisabled: document.querySelector('[data-next]').disabled} })
    }
    const r = await a1Load({viewport: {width: 768, height: 1024}}, {interact})
    C('A001-PREINIT').samples.run = {pre: r.pre, post: r.post, m: r.m}
    if (r.pre.notApplicable) {
      if (RED) record('A001-PREINIT', ids[0], 'RECORDED', {reason: 'not-applicable: no option exists before init'})
      else gate('A001-PREINIT', ids[0], false, {reason: 'no option exists before init'})
    } else {
      const p = r.pre
      gate('A001-PREINIT', ids[0], p.checked === 0 && !p.activeInBody && !p.focusMoved && p.nextDisabled, {measured: p})
    }
    gate('A001-PREINIT', ids[1], r.post.checked === true && r.post.nextDisabled === false, {measured: r.post})
  })
}
async function checkA001Ctrl() {
  const base = (() => { try { return baselineFor('A001-CTRL') } catch (e) { return {error: e} } })()
  for (const [w, h] of [[768, 1024], [390, 844]]) for (const motion of ['normal', 'reduced']) {
    const id = a => `A001-CTRL.${w}.${motion}.${a}`
    const rm = motion === 'reduced' ? 'reduce' : 'no-preference'
    await variant('A001-CTRL', ['choice-enables-next', 'next-q2', 'back-q1'].map(id), async () => {
      setServer()
      await withPage({viewport: {width: w, height: h}, reducedMotion: rm}, async ({page}) => {
        await page.goto(U('/automation-assessment/'), {waitUntil: 'load'})
        await settle(page)
        await page.locator('.as-body .as-opt').first().click()
        gate('A001-CTRL', id('choice-enables-next'), await page.evaluate(() => document.querySelector('[data-next]').disabled === false))
        await page.click('[data-next]')
        await page.waitForTimeout(150)
        const s2 = await page.evaluate(() => ({count: document.querySelector('.as-count').textContent.trim(), back: document.querySelector('[data-back]').hidden, legendFocused: document.activeElement === document.querySelector('.as-body legend')}))
        gate('A001-CTRL', id('next-q2'), s2.count === 'Question 2 of 11' && s2.back === false && s2.legendFocused, {measured: s2})
        await page.click('[data-back]')
        await page.waitForTimeout(150)
        const s1 = await page.evaluate(() => ({count: document.querySelector('.as-count').textContent.trim(), checked: document.querySelector('.as-body input').checked}))
        gate('A001-CTRL', id('back-q1'), s1.count === 'Question 1 of 11' && s1.checked, {measured: s1})
      })
    })
    await variant('A001-CTRL', [id('nojs')], async () => {
      if (base && base.error) throw base.error
      setServer()
      await withPage({viewport: {width: w, height: h}, reducedMotion: rm, js: false}, async ({page}) => {
        await page.goto(U('/automation-assessment/'), {waitUntil: 'load'})
        const m = await page.evaluate(`(() => {${LIB}
          const body = document.querySelector('.as-body'), mail = body.querySelector('a[href^="mailto:"]')
          const r = e => { const b = docBox(e); return {left: b.left, top: b.docTop, width: b.width, height: b.height} }
          const next = document.querySelector('[data-next]'), back = document.querySelector('[data-back]')
          return {message: /This assessment needs JavaScript/.test(body.innerText), mailShown: !!mail && shown(mail),
            qDisplayed: [...body.querySelectorAll('.as-q')].filter(q => getComputedStyle(q).display !== 'none').length,
            fixed: {count: {text: document.querySelector('.as-count').textContent.trim(), ...r(document.querySelector('.as-count'))}, bar: r(document.querySelector('.as-bar')),
              next: {disabled: next.disabled, text: next.textContent.trim(), ...r(next)}, back: {hidden: back.hidden, display: getComputedStyle(back).display}}}})()`)
        const key = `${w}.${motion}`
        C('A001-CTRL').baseline[key] = m.fixed
        const reasons = []
        if (!m.message) reasons.push('noscript message missing')
        if (!m.mailShown) reasons.push('mailto link not visible')
        if (m.qDisplayed) reasons.push(`${m.qDisplayed} .as-q displayed`)
        if (!RED) {
          const b = base[key]
          if (!b) reasons.push('no baseline ' + key)
          else {
            if (b.count.text !== m.fixed.count.text || b.next.text !== m.fixed.next.text || b.next.disabled !== m.fixed.next.disabled || b.back.hidden !== m.fixed.back.hidden || b.back.display !== m.fixed.back.display) reasons.push('state differs from RED baseline')
            for (const k of ['count', 'bar', 'next']) for (const e of ['left', 'top', 'width', 'height']) if (!near(b[k][e], m.fixed[k][e], 0.5)) reasons.push(`${k}.${e} ${r6(b[k][e])}->${r6(m.fixed[k][e])}`)
          }
        }
        gate('A001-CTRL', id('nojs'), reasons.length === 0, {measured: m, reason: reasons.join('; ')})
      })
    })
  }
}

// =====================================================================================
// F003: article reflow on a late display face
// =====================================================================================
const ARTICLE = '/blog/which-automations-mattered.html'
async function platformFont(cdp, sel) {
  await cdp.send('DOM.enable').catch(() => {})
  await cdp.send('CSS.enable').catch(() => {})
  const {root} = await cdp.send('DOM.getDocument', {depth: 0})
  const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector: sel})
  if (!nodeId) return null
  const {fonts} = await cdp.send('CSS.getPlatformFontsForNode', {nodeId})
  const top = [...fonts].sort((a, b) => b.glyphCount - a.glyphCount)[0] || {}
  return {familyName: top.familyName || null, postScriptName: top.postScriptName || null, isCustomFont: !!top.isCustomFont, fonts}
}
const F3M = (sel = '.lead-in h1') => {
  const h1 = document.querySelector(sel), li = document.querySelector('.lead-in'), main = document.getElementById('main')
  const fe = performance.getEntriesByType('resource').find(e => { try { return new URL(e.name).pathname === '/face0.woff2' } catch { return false } })
  const w = h1 ? getComputedStyle(h1).fontWeight : '700'
  return {h1Lines: lineBoxes(h1), h1Rect: h1 ? docBox(h1) : null, leadIn: li ? docBox(li) : null, mainTop: main ? box(main).top + scrollY : null,
    face0End: fe ? fe.responseEnd : null, fontsCheck: document.fonts.check(w + ' 1em "Bricolage Grotesque"'),
    bricolageLoaded: [...document.fonts].some(f => f.family.replace(/['"]/g, '') === 'Bricolage Grotesque' && f.status === 'loaded'),
    text: document.querySelector('.article-content') ? document.querySelector('.article-content').innerText : null}
}
const touchesLead = e => e.sources.some(s => s.chain.some(d => /#main(\.|$)/.test(d) || /\.lead-in(\.|$)/.test(d)))
function linesStable(a, b, tol) {
  if (!a || !b || a.length !== b.length) return false
  return a.every((l, i) => near(l.top, b[i].top, tol) && near(l.height, b[i].height, tol))
}
// One F003 article load. hold: pathname to hold, abort: pathname to abort, net: CDP network conditions.
async function f3Load({hold = null, abort = null, viewport = {width: 1366, height: 768}, transform = null, net = null, url = ARTICLE, sel = '.lead-in h1', requireFallback = false} = {}) {
  const h = hold ? makeHold(hold) : null
  setServer({holds: h ? [h] : [], transform})
  return withPage({viewport, abort: abort ? [abort] : [], net}, async ({page, cdp}) => {
    await page.goto(U(url), {waitUntil: 'commit'})
    const cp = await checkpoint(page)
    const cpM = await ev(page, F3M, sel)
    const cpFont = await platformFont(cdp, sel)
    if (requireFallback) precondition(cpM.fontsCheck === false, 'Bricolage Grotesque not yet available at the checkpoint (document.fonts.check false)')
    const rel = h ? await releaseAfter(h, 1200) : null
    await settle(page)
    const st = await ev(page, F3M, sel)
    const stFont = await platformFont(cdp, sel)
    const sh = await shifts(page)
    return {cp, cpM, cpFont, rel, st, stFont, sh}
  })
}
function f3Split(r) {
  const ls = r.sh.ls.filter(e => !e.hadRecentInput)
  const end = r.st.face0End
  const inWin = e => end !== null && e.startTime >= end - 50 && e.startTime <= end + 250
  const pre = ls.filter(e => e.startTime < r.cp.at)
  const face0 = ls.filter(e => e.startTime >= r.cp.at && inWin(e))
  const other = ls.filter(e => e.startTime >= r.cp.at && !inWin(e))
  return {pre, face0, other, full: sum(ls), postFcp: sum(postFcp(ls, r.cp.fcp)), face0Sum: sum(face0)}
}
const f3Mode = () => (RED || BRANCH === 'fallback' ? 'gated' : 'recorded')
async function checkF003() {
  const id = a => `F003.held-face0.${a}`
  const mode = f3Mode()
  await variant('F003', ['main-stable', 'lineboxes-stable', 'face0-shift', 'fallback-used', 'primary-settled', 'full-cls'].map(id), async () => {
    const r = await f3Load({hold: '/face0.woff2', requireFallback: true})
    precondition(r.st.face0End !== null, 'face0 Resource Timing entry present')
    const sp = f3Split(r)
    C('F003').samples.held = {checkpoint: r.cp, cpM: {...r.cpM, text: undefined}, cpFont: r.cpFont, release: r.rel, st: {...r.st, text: undefined}, stFont: r.stFont, split: sp}
    const move = Math.abs(r.st.mainTop - r.cpM.mainTop)
    gate('F003', id('main-stable'), move <= 1, {measured: {checkpoint: r6(r.cpM.mainTop), settled: r6(r.st.mainTop), move: r6(move)}, threshold: '1px', reason: move <= 1 ? '' : `#main moved ${r6(move)}px`}, mode)
    gate('F003', id('lineboxes-stable'), linesStable(r.cpM.h1Lines, r.st.h1Lines, 1), {measured: {checkpoint: r.cpM.h1Lines, settled: r.st.h1Lines}, threshold: '1px'}, mode)
    gate('F003', id('face0-shift'), sp.face0Sum <= 0.01, {measured: {face0Sum: r6(sp.face0Sum), face0End: r6(r.st.face0End), entries: sp.face0.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(s => s.node)}))}, threshold: 0.01}, mode)
    gate('F003', id('fallback-used'), /^Arial/.test(r.cpFont && r.cpFont.familyName || ''), {measured: r.cpFont && {familyName: r.cpFont.familyName, isCustomFont: r.cpFont.isCustomFont}, reason: `checkpoint font ${r.cpFont && r.cpFont.familyName}`}, mode)
    gate('F003', id('primary-settled'), /^Bricolage Grotesque/.test(r.stFont && r.stFont.familyName || '') && r.stFont.isCustomFont, {measured: r.stFont && {familyName: r.stFont.familyName, isCustomFont: r.stFont.isCustomFont}}, mode)
    record('F003', id('full-cls'), 'RECORDED', {measured: {fullCls: r6(sp.full), postFcpCls: r6(sp.postFcp), preCheckpoint: r6(sum(sp.pre)), face0: r6(sp.face0Sum), otherPost: r6(sum(sp.other))}})
  })
}
const OTHER_PAGES = ['/projects/', '/shift-desk/', '/automation-assessment/', '/law-firm-automation/']
async function checkF003Ctrl() {
  const base = (() => { try { return baselineFor('F003-CTRL') } catch (e) { return {error: e} } })()
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const id = `F003-CTRL.${w}.settled`
    await variant('F003-CTRL', [id], async () => {
      if (base && base.error) throw base.error
      setServer()
      await withPage({viewport: {width: w, height: h}}, async ({page, cdp}) => {
        await page.goto(U(ARTICLE), {waitUntil: 'load'})
        await settle(page)
        const m = await ev(page, F3M)
        const font = await platformFont(cdp, '.lead-in h1')
        const sha = crypto.createHash('sha256').update(m.text || '').digest('hex')
        const cur = {h1Lines: m.h1Lines, leadIn: m.leadIn && {left: m.leadIn.left, top: m.leadIn.docTop, width: m.leadIn.width, height: m.leadIn.height}, mainTop: m.mainTop, sha}
        C('F003-CTRL').baseline[w] = cur
        C('F003-CTRL').samples[w] = {...cur, font, fontsCheck: m.fontsCheck}
        const reasons = []
        if (!m.fontsCheck || !m.bricolageLoaded) reasons.push('Bricolage Grotesque not loaded')
        if (!/^Bricolage Grotesque/.test(font && font.familyName || '')) reasons.push('settled font ' + (font && font.familyName))
        if (!RED) {
          const b = base[w]
          if (!b) reasons.push('no baseline')
          else {
            if (!(b.h1Lines.length === cur.h1Lines.length && cur.h1Lines.every((l, i) => ['top', 'height', 'left', 'right'].every(k => near(l[k], b.h1Lines[i][k], 0.5))))) reasons.push('h1 line boxes differ')
            for (const k of ['left', 'top', 'width', 'height']) if (!near(cur.leadIn[k], b.leadIn[k], 0.5)) reasons.push(`.lead-in ${k} ${r6(b.leadIn[k])}->${r6(cur.leadIn[k])}`)
            if (!near(cur.mainTop, b.mainTop, 0.5)) reasons.push(`#main top ${r6(b.mainTop)}->${r6(cur.mainTop)}`)
            if (cur.sha !== b.sha) reasons.push('article text hash differs')
          }
        }
        gate('F003-CTRL', id, reasons.length === 0, {measured: {font: font && font.familyName, lines: cur.h1Lines.length, mainTop: r6(cur.mainTop), sha}, reason: reasons.join('; ')})
      })
    })
  }
  const id = 'F003-CTRL.other-pages.no-regress'
  await variant('F003-CTRL', [id], async () => {
    if (base && base.error) throw base.error
    const reasons = [], measured = {}
    for (const p of OTHER_PAGES) {
      const r = await f3Load({hold: '/face0.woff2', url: p, sel: 'h1'})
      const post = sum(r.sh.ls.filter(e => !e.hadRecentInput && e.startTime >= r.cp.at))
      measured[p] = {postCheckpointCls: r6(post), lines: r.st.h1Lines.length, held: r.rel}
      C('F003-CTRL').baseline['page:' + p] = {cls: post, h1Lines: r.st.h1Lines}
      if (!RED) {
        const b = base['page:' + p]
        if (!b) { reasons.push('no baseline ' + p); continue }
        if (post > b.cls + 0.005) reasons.push(`${p} cls ${r6(post)} > RED ${r6(b.cls)} + 0.005`)
        if (!(b.h1Lines.length === r.st.h1Lines.length && r.st.h1Lines.every((l, i) => near(l.top, b.h1Lines[i].top, 0.5) && near(l.height, b.h1Lines[i].height, 0.5)))) reasons.push(`${p} settled h1 line boxes differ`)
      }
    }
    gate('F003-CTRL', id, reasons.length === 0, {measured, reason: reasons.join('; ')})
  })
}
const stripPreload = (p, s) => (p === ARTICLE ? s.replace(/<link rel="preload" href="\/face0\.woff2"[^>]*>\n?/, '') : s)
const NET = {latency: 150, downloadThroughput: 200000, uploadThroughput: 100000}
function pairMetric(r) {
  const end = r.st.face0End
  const ls = r.sh.ls.filter(e => !e.hadRecentInput)
  const m = ls.filter(e => e.startTime >= r.cp.fcp && end !== null && e.startTime >= end - 50 && e.startTime <= end + 250 && touchesLead(e))
  return {metric: sum(m), fullCls: sum(ls), face0End: end, entries: m.length}
}
async function checkF003Paired(ctrlOk) {
  const id = 'F003-PAIRED.pairs.keep'
  await variant('F003-PAIRED', [id], async () => {
    const src = fs.readFileSync(path.join(ROOT, '.' + ARTICLE), 'utf8')
    precondition(src.includes('<link rel="preload" href="/face0.woff2"'), 'preload link present in the article')
    const pairs = []
    for (let i = 0; i < 5; i++) {
      const order = i % 2 === 0 ? ['preload', 'control'] : ['control', 'preload']
      const out = {}
      for (const arm of order) {
        const r = await f3Load({net: NET, transform: arm === 'control' ? stripPreload : null})
        precondition(r.st.face0End !== null, 'face0 Resource Timing entry present')
        out[arm] = pairMetric(r)
      }
      pairs.push({order, ...out, improvement: out.control.metric - out.preload.metric})
      log(`  pair ${i + 1}: control ${r6(out.control.metric)} (full ${r6(out.control.fullCls)}) preload ${r6(out.preload.metric)} (full ${r6(out.preload.fullCls)})`)
    }
    const imps = pairs.map(p => p.improvement).sort((a, b) => a - b)
    const wins = pairs.filter(p => p.improvement > 0).length
    const median = imps[2]
    const keep = wins >= 4 && median >= 0.005 && ctrlOk()
    const decision = {keep, wins, medianImprovement: r6(median)}
    fs.writeFileSync(path.join(OUT, 'decision.json'), JSON.stringify(decision) + '\n')
    C('F003-PAIRED').samples.pairs = pairs
    gate('F003-PAIRED', id, keep, {measured: {...decision, ctrlPassed: ctrlOk()}, threshold: '>=4 of 5 pairs improved, median >= 0.005, F003-CTRL passes'})
  })
}

// =====================================================================================
// F003 isolation: one variable per variant, N runs, writes ISOLATION.md and verdict.json
// =====================================================================================
async function isolateF003() {
  const variants = [['control', {}], ['hold-face0', {hold: '/face0.woff2'}], ['hold-face1', {hold: '/face1.woff2'}], ['hold-art-svg', {hold: '/art/value.svg'}], ['abort-face0', {abort: '/face0.woff2'}]]
  const runs = {}
  for (let i = 1; i <= RUNS; i++) for (const [name, o] of variants) {
    const rid = `F003-ISO.${name}.r${i}`
    await variant('F003-ISO', [rid], async () => {
      const r = await f3Load(o)
      if (name !== 'abort-face0') precondition(r.st.face0End !== null, 'face0 Resource Timing entry present')
      const sp = f3Split(r)
      const row = {
        cpFont: r.cpFont && r.cpFont.familyName, stFont: r.stFont && r.stFont.familyName, cpMain: r.cpM.mainTop, stMain: r.st.mainTop, mainMove: Math.abs(r.st.mainTop - r.cpM.mainTop),
        linesStable: linesStable(r.cpM.h1Lines, r.st.h1Lines, 1), cpLines: r.cpM.h1Lines, stLines: r.st.h1Lines, cpLeadIn: r.cpM.leadIn, stLeadIn: r.st.leadIn,
        h1Height: r.st.h1Rect && r.st.h1Rect.height, face0End: r.st.face0End, checkpointAt: r.cp.at, fcp: r.cp.fcp, held: r.rel,
        pre: sp.pre.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(s => s.node)})), face0: sp.face0.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(s => s.node), lead: touchesLead(e)})),
        other: sp.other.map(e => ({t: r6(e.startTime), v: r6(e.value), src: e.sources.map(s => s.node)})), face0Sum: sp.face0Sum, face0Lead: sp.face0.some(touchesLead), fullCls: sp.full
      }
      ;(runs[name] ||= []).push(row)
      record('F003-ISO', rid, 'RECORDED', {measured: {cpFont: row.cpFont, stFont: row.stFont, mainMove: r6(row.mainMove), face0Sum: r6(row.face0Sum), fullCls: r6(row.fullCls)}})
    })
  }
  C('F003-ISO').samples = runs
  const reasons = []
  const allRuns = name => (runs[name] || []).length === RUNS
  for (const [name] of variants) if (!allRuns(name)) reasons.push(`${name}: ${(runs[name] || []).length}/${RUNS} runs`)
  const hf = runs['hold-face0'] || []
  hf.forEach((r, i) => {
    if (/^Bricolage/.test(r.cpFont || '')) reasons.push(`hold-face0 r${i + 1} painted with Bricolage`)
    if (!(r.mainMove > 1)) reasons.push(`hold-face0 r${i + 1} #main moved ${r6(r.mainMove)}px`)
    if (!r.face0Lead) reasons.push(`hold-face0 r${i + 1} no face0-attributed #main/.lead-in source`)
    if (!(r.face0Sum > 0.01)) reasons.push(`hold-face0 r${i + 1} face0 sum ${r6(r.face0Sum)}`)
  })
  for (const name of ['control', 'hold-face1', 'hold-art-svg']) (runs[name] || []).forEach((r, i) => {
    if (r.mainMove > 1) reasons.push(`${name} r${i + 1} #main moved ${r6(r.mainMove)}px`)
    if (!r.linesStable) reasons.push(`${name} r${i + 1} h1 line boxes changed`)
    if (r.face0Sum > 0.005) reasons.push(`${name} r${i + 1} face0 sum ${r6(r.face0Sum)}`)
  })
  const ctrlH = Math.max(...(runs.control || []).map(r => r.h1Height || 0))
  ;(runs['abort-face0'] || []).forEach((r, i) => {
    if (/^Bricolage/.test(r.stFont || '')) reasons.push(`abort-face0 r${i + 1} settled with Bricolage`)
    if (!(r.h1Height > ctrlH)) reasons.push(`abort-face0 r${i + 1} h1 ${r6(r.h1Height)} not taller than control ${r6(ctrlH)}`)
  })
  const confirmed = reasons.length === 0
  const verdict = {branch: confirmed ? 'fallback' : 'preload-candidate', confirmed, runs: RUNS, reasons, head: gitHead(), chrome: browser.version()}
  fs.writeFileSync(path.join(OUT, 'verdict.json'), JSON.stringify(verdict, null, 2) + '\n')
  record('F003-ISO', 'F003-ISO.verdict', 'RECORDED', {measured: verdict, reason: confirmed ? 'mechanism CONFIRMED' : 'not confirmed: ' + reasons.slice(0, 4).join('; ')})
  const md = ['# F-003 isolation', '', `One variable per variant, ${RUNS} runs each, 1366x768, normal motion, cache disabled. Generated by tests/browser/audit-fixes.cjs --isolate=F003.`,
    `Checkpoint = FCP + 2 rAF. face0-attributed = non-input shift with startTime >= checkpoint and within [face0.responseEnd - 50, +250]. full-cls is reported, never used in the verdict.`, '',
    `**Verdict:** ${confirmed ? 'CONFIRMED' : 'NOT CONFIRMED'} -> branch \`${verdict.branch}\``, ...(reasons.length ? ['', 'Unmet:', ...reasons.map(r => '- ' + r)] : []), '']
  for (const [name] of variants) {
    md.push(`## ${name}`, '', '| run | checkpoint font | settled font | #main cp -> settled | move | h1 lines stable | h1 height | face0 responseEnd | checkpoint | pre-cp shift | face0 shift (sources) | other post-cp | full-cls |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    ;(runs[name] || []).forEach((r, i) => md.push(`| r${i + 1} | ${r.cpFont} | ${r.stFont} | ${r6(r.cpMain)} -> ${r6(r.stMain)} | ${r6(r.mainMove)} | ${r.linesStable} | ${r6(r.h1Height)} | ${r6(r.face0End)} | ${r6(r.checkpointAt)} | ${r6(vsum(r.pre))} | ${r6(r.face0Sum)} (${[...new Set(r.face0.flatMap(e => e.src))].join(', ')}) | ${r6(vsum(r.other))} | ${r6(r.fullCls)} |`))
    md.push('')
  }
  fs.writeFileSync(path.join(OUT, 'ISOLATION.md'), md.join('\n'))
}

// ---------- main ----------
const gitHead = () => { try { return execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim() } catch { return null } }
const ALL_CHECKS = ['F004', 'F004-CTRL', 'F002-CTRL', 'F002', 'F002-LIVE', 'F001', 'F001-HASH', 'F001-FAIL', 'F001-LATE', 'F001-RESIZE', 'F001-CTRL', 'A001', 'A001-PREINIT', 'A001-CTRL', 'F003', 'F003-CTRL', 'F003-PAIRED']
const RUNNERS = {
  'F004': checkF004, 'F004-CTRL': checkF004Ctrl, 'F002-CTRL': checkF002Ctrl, 'F002': checkF002, 'F002-LIVE': checkF002Live,
  'F001': checkF001, 'F001-HASH': checkF001Hash, 'F001-FAIL': checkF001Fail, 'F001-LATE': checkF001Late, 'F001-RESIZE': checkF001Resize, 'F001-CTRL': checkF001Ctrl,
  'A001': checkA001, 'A001-PREINIT': checkA001Preinit, 'A001-CTRL': checkA001Ctrl, 'F003': checkF003, 'F003-CTRL': checkF003Ctrl,
  'F003-PAIRED': () => checkF003Paired(() => Object.entries(ALL).filter(([k]) => k.startsWith('F003-CTRL.')).every(([, a]) => a.outcome === 'PASS') && Object.keys(ALL).some(k => k.startsWith('F003-CTRL.')))
}
async function main() {
  const unknown = ONLY.filter(c => !ALL_CHECKS.includes(c))
  if (unknown.length) { log('unknown check(s): ' + unknown.join(', ')); return 2 }
  const pw = resolvePlaywright()
  await new Promise(r => httpServer.listen(0, '127.0.0.1', r))
  server.url = 'http://127.0.0.1:' + httpServer.address().port
  browser = await pw.chromium.launch({channel: 'chrome', headless: true})
  const meta = {argv: process.argv.slice(2), head: gitHead(), chrome: browser.version(), f003Branch: BRANCH, red: RED, startedAt: new Date().toISOString()}
  log(`audit-fixes: HEAD ${meta.head} Chrome ${meta.chrome} out ${OUT}${RED ? ' (RED: baselines written here)' : ''}${BRANCH ? ' f003-branch ' + BRANCH : ''}`)
  try {
    if (ISOLATE) {
      if (ISOLATE !== 'F003') { record('HARNESS', 'HARNESS.isolate.valid', 'ERROR', {reason: 'only --isolate=F003 is supported'}) } else await isolateF003()
    } else {
      let selected = ONLY.length ? ALL_CHECKS.filter(c => ONLY.includes(c)) : ALL_CHECKS.filter(c => c !== 'F003-PAIRED' || ['preload', 'preload-candidate'].includes(BRANCH))
      if (RED) selected = selected.filter(c => c !== 'F003-PAIRED')
      const f3 = selected.filter(c => c.startsWith('F003'))
      if (f3.length && !RED) {
        let problem = null
        if (!['fallback', 'preload-candidate', 'preload', 'none'].includes(BRANCH)) problem = '--f003-branch must be fallback, preload-candidate, preload or none'
        else if (BRANCH === 'preload-candidate' && !(ONLY.length && ONLY.every(c => c === 'F003-PAIRED' || c === 'F003-CTRL'))) problem = 'preload-candidate requires --only within F003-PAIRED,F003-CTRL'
        else {
          let v = null
          try { v = JSON.parse(fs.readFileSync(path.join(QDIR, 'isolation/verdict.json'), 'utf8')).branch } catch (e) { problem = 'cannot read isolation/verdict.json: ' + e.message }
          if (!problem && v !== BRANCH) problem = `--f003-branch ${BRANCH} does not equal verdict.json branch ${v}`
        }
        if (problem) { record('HARNESS', 'HARNESS.f003-branch.valid', 'ERROR', {reason: problem}); selected = selected.filter(c => !c.startsWith('F003')) }
      }
      for (const c of selected) { log(`== ${c}`); await RUNNERS[c]() }
    }
  } finally {
    await browser.close().catch(() => {})
    httpServer.closeAllConnections()
    await new Promise(r => httpServer.close(r))
  }
  const code = exitCode()
  for (const [check, data] of Object.entries(CHECKS)) fs.writeFileSync(path.join(OUT, check + '.json'), JSON.stringify(data, null, 1) + '\n')
  const counts = {}
  for (const a of Object.values(ALL)) counts[a.outcome] = (counts[a.outcome] || 0) + 1
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({exitCode: code, ...meta, finishedAt: new Date().toISOString(), counts, expectFail: [...EXPECT_FAIL], provisional: [...PROV], assertions: ALL}, null, 1) + '\n')
  log(`audit-fixes: ${JSON.stringify(counts)} exit ${code}`)
  return code
}
function exitCode() {
  const entries = Object.entries(ALL)
  if (entries.some(([, a]) => a.outcome === 'ERROR')) return 2
  for (const id of EXPECT_FAIL) if (!ALL[id] || ALL[id].outcome !== 'FAIL') { log(`expect-fail ${id} is ${ALL[id] ? ALL[id].outcome : 'missing'}`); return 1 }
  for (const id of PROV) if (!ALL[id] || !['PASS', 'PROVISIONAL'].includes(ALL[id].outcome)) return 1
  for (const [id, a] of entries) if (!EXPECT_FAIL.has(id) && !PROV.has(id) && a.outcome !== 'PASS' && a.outcome !== 'RECORDED') return 1
  return 0
}
main().then(code => process.exit(code), e => {
  log('audit-fixes: fatal ' + ((e && e.stack) || e))
  try { fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({exitCode: 2, fatal: String(e), argv: process.argv.slice(2), assertions: ALL}, null, 1) + '\n') } catch {}
  process.exit(2)
})
