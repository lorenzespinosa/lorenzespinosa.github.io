# lorenzespinosa.com

The personal site and blog. Static HTML, CSS, and JavaScript with no build
step. Served by GitHub Pages straight from `main` at https://lorenzespinosa.com
(the `CNAME` file sets the custom domain; the old `lorenzespinosa.github.io`
address redirects there).

- `index.html` is the landing page (about, work highlights, FAQ)
- `blog/` holds the long-form articles
- `styles/` holds the styles and `js/` holds the scripts. The homepage cursor
  animation in `js/swarm-motion.js` is plain, readable JavaScript.
- `sitemap.xml`, `robots.txt`, `blog/feed.xml`, and `llms.txt` describe the
  site to crawlers
- `og/` holds the 1200×630 share images; the favicon set and
  `site.webmanifest` sit at the root

## Working on it

Open `index.html` directly in a browser, or serve the folder locally so
root-absolute links resolve:

    python3 -m http.server

Pushing to `main` publishes. Every page carries its own meta description,
and internal links and anchors are checked before each change.

## Other work

Public projects live in separate repositories; the profile README at
github.com/lorenzespinosa lists what is worth inspecting.

## License

All rights reserved. The code, text, images, audio and design of this site are
not open source; see [LICENSE](LICENSE). The fonts stay under the SIL Open Font
License. Projects in other repositories have their own licenses.
