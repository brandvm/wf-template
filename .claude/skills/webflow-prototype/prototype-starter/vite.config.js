import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

// Pages, at the URLs they will have in Webflow (folder/index.html). A CMS
// template is built static from one real item, e.g.
// 'work/example-item/index.html'.
const pages = {
  home: 'index.html',
};

// The design system's pages (pnpm style-guide writes one per group:
// design/overview, design/foundations …), and any other design/ page.
for (const d of existsSync(resolve(root, 'design')) ? readdirSync(resolve(root, 'design')) : []) {
  const f = `design/${d}/index.html`;
  if (existsSync(resolve(root, f)) && !Object.values(pages).includes(f)) pages[d.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = f;
}

// <!-- @include partials/nav.html --> → that file's markup. Nav and Footer
// are one Webflow Component each; here they are one file each. A file may
// include others.
const expand = (html) => html.replace(/<!-- @include ([\w/.-]+) -->/g, (_, file) => expand(readFileSync(resolve(root, file), 'utf8')));
const includes = () => ({
  name: 'html-includes',
  transformIndexHtml: {
    order: 'pre',
    handler: expand,
  },
});

// Addresses that moved, and where to: the one-page style guide became the
// design system's pages (template 1.4.0).
const MOVED = { '/design/style-guide': '/design/overview' };

// Webflow URLs have no trailing slash: serve /about from about/index.html.
const cleanUrls = () => ({
  name: 'clean-urls',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query = ''] = req.url.split('?');
      const to = MOVED[path.replace(/\/$/, '')];
      if (to) { res.writeHead(302, { location: `${to}${query ? `?${query}` : ''}` }); res.end(); return; }
      if (path !== '/' && !path.includes('.') && existsSync(resolve(root, `.${path}/index.html`))) {
        req.url = `${path.replace(/\/$/, '')}/index.html${query ? `?${query}` : ''}`;
      }
      next();
    });
  },
});

export default defineConfig({
  plugins: [includes(), cleanUrls()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, resolve(root, v)])),
    },
  },
});
