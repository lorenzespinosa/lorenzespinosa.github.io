'use strict'
// The homepage links the shared font files, so they are cached across pages, and lists the newest post.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')

test('fonts are preloaded files, not base64 in the page', () => {
  assert.doesNotMatch(html, /data:font\//)
  for (const file of ['face0.woff2', 'face1.woff2']) {
    assert.ok(fs.existsSync(path.join(root, file)), file)
    assert.ok(html.includes(`<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>`), `${file} preload`)
    assert.ok(html.includes(`url(${file})`), `${file} @font-face`)
  }
})

test('the newest post in the feed is listed on the homepage', () => {
  const feed = fs.readFileSync(path.join(root, 'blog/feed.xml'), 'utf8')
  const newest = /<item>[\s\S]*?<link>https:\/\/lorenzespinosa\.com([^<]+)<\/link>/.exec(feed)[1]
  assert.ok(html.includes(`class="entry" href="${newest}"`), newest)
})
