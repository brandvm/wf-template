# Lessons: Loader, release and CI

The three snippets, releases with jsDelivr tags, and the CI checks.

Harvested from client builds made from this template (`Scope:
template-candidate` entries in their `GOTCHAS.md`). Module and file names
refer to the project the lesson came from; Status is that project's.

### 2026-12-03 · A new first-paint state can break staging before the push
- Area: loader
- Symptom: none (avoided): the Webflow part of a new hero was about to go
  live before its code. The old bundle's rules for the same state class
  would have locked the page and hidden the nav for 6 s.
- Cause: Webflow publishes at once; the bundle only after a push.
- Fix: give a new first-paint state a class name the old bundle and
  stylesheet don't know, and test with the local `dist/` swapped in for
  the staging files before publishing.
- Status: fixed in that project

### 2026-12-02 · The pixel comparison counted the prototype's grid overlay
- Area: ci
- Symptom: a per-section pixel comparison of prototype and staging showed
  differences in sections that match.
- Cause: the prototype's layout grid overlay was on and was in its
  screenshots.
- Fix: before shooting, hide everything that isn't the section: the
  prototype's overlays, the fixed bars and the Webflow badge. Compare
  section by section (one height difference shifts everything below it).
  First compare the prototype with itself: anything but 0% is a fault in
  the method.
- Status: fixed in that project

### 2026-12-01 · Unquoted heredoc ate the Markdown code spans
- Area: ci
- Symptom: a docs edit written with `python3 - <<EOF` lost every backtick
  code span, with a "command not found" for each.
- Cause: the shell runs backticks inside an unquoted heredoc as commands.
- Fix: quote the delimiter (`<<'EOF'`) whenever the text holds Markdown.
- Status: documented

### 2026-11-30 · pnpm screens times out once a page has a looping video
- Area: ci
- Symptom: `pnpm screens` stopped with a 30 s TimeoutError after a page
  got an autoplaying, looping video.
- Cause: the script waits for `networkidle`, and a looping video keeps
  requesting pieces of its file, so the network never goes idle.
- Fix: in `prototype/scripts/`, change the wait to `waitUntil: 'load'`,
  then `await page.waitForLoadState('networkidle', { timeout: 5000
  }).catch(() => {})`. Same in `check-states.mjs` and `measure-type.mjs`.
- Status: fixed in that project; open in the prototype starter

### 2026-11-30 · The prototype lived outside the repo and was never versioned
- Area: ci
- Symptom: after weeks of work, the localhost prototype (the approved
  design reference, its style guide and motion pages, the modules later
  ported to the repo) existed on one laptop only. Nothing was committed,
  nobody else could run it, and "commit and push" left all of it behind.
- Cause: `new-project` copied the prototype starter into the workspace
  beside the repo (`<Client>/prototype/`), and the docs called it "Not in
  git".
- Fix: `new-project` puts it in the repo as `prototype/` (its own
  `package.json`, lockfile and `.gitignore`: node_modules, screenshots and
  decoded Figma files stay out) and writes `"prototypeDir": "prototype"`
  to the config. The scripts look for `prototype/` first, then
  `../prototype`, so existing projects keep working. To move an existing
  one: stop the dev server, `mv <Client>/prototype <Client>/<repo>/`, set
  `prototypeDir`, update the workspace `.claude/launch.json` and any hook
  paths, then commit. Client repos are public: scan the prototype for
  keys before the first commit.
- Status: fixed in the template (1.2.0)

### 2026-11-27 · Hero images bound to a component image prop publish `sizes="250px"`
- Area: perf, loader
- Symptom: every hero built from a component with an image prop looked
  soft: the `<img>` had a full `srcset` but `sizes="250px"`, so a 1440px
  screen at 2× loaded the 500px file. The same class on a plain Image
  published `sizes="100vw"`.
- Cause: Webflow works out `sizes` from the Image element; for an image
  bound to a component prop it falls back to 250px. A default image on the
  prop, the Image's width and height settings and a re-render in the
  Designer didn't change it, and `sizes` is refused as an attribute.
- Fix: a small script in the site head code that watches the page with a
  MutationObserver while it is being parsed, sets `sizes="100vw"` on each
  full-width image class that has a `srcset`, and stops at
  `DOMContentLoaded`. Where the picture needn't be a prop, build a DOM
  `<img>` instead (mcp.md, "Webflow rewrites an Image's `sizes`"). Check
  `currentSrc` at 1440@2× and 390@3×, not the largest file in `srcset`.
  If it still looks soft, the source file is too small.
- Status: fixed in five sites

### 2026-11-25 · Staging deploy failed: "No artifacts named github-pages"
- Area: ci
- Symptom: staging runs built and uploaded `dist/`, then `deploy-pages`
  failed with "Found 0 artifact(s)". A plain re-run passed each time.
- Cause: upload and deploy were steps of one job; the deploy asked for the
  artifact 0.3 s after the upload, before GitHub listed it.
- Fix: two jobs, as GitHub's own Pages workflow has: one builds and
  uploads, the other deploys with `needs:`. The template's `staging.yml`
  is built this way; `pnpm update-skills` doesn't replace workflows, so
  copy it by hand into an older client repo.
- Status: fixed in the template

### 2026-11-24 · Lighthouse's "render-blocking" saving for the repo stylesheet isn't real
- Area: perf, loader
- Symptom: every page listed the repo's `styles.css` as render-blocking
  with about 750 ms to save, which pointed at inlining it or loading it
  async.
- Cause: the saving is an estimate. With that stylesheet's requests taken
  out of a saved run, the score didn't move (81 → 81, 78 → 78): Webflow's
  own stylesheet holds the first paint just as long.
- Fix: none needed. To test a change before making it: save a run
  (`lighthouse <url> -G=<dir>`), delete one URL's requests from
  `defaultPass.devtoolslog.json` and re-score (`lighthouse -A=<dir>`). See
  "Lighthouse counts anything that finishes before the first paint".
- Status: documented

### 2026-11-23 · `wf:parity` can't test inline custom code; strip the document instead
- Area: ci
- Symptom: `wf:parity` had nothing to swap on a site whose old code was
  all inline (footer scripts, page code, an Embed).
- Cause: `parity.oldAssets` matches requested files, not inline blocks.
- Fix: a Playwright route on the live page: fetch the HTML, cut the old
  inline scripts (one marker regex each), add `dist/styles.css` and
  `dist/index.js`, and compare with the untouched page. Render the
  untouched page twice first, for the noise level. Pass functions to
  `String.replace`: a minified bundle holds `$&` and `$'`, which a string
  replacement turns into copies of the page.
- Status: worked around; open in the template (an inline mode)

### 2026-11-23 · wf:parity reports minified custom-property text as differences
- Area: ci, css
- Symptom: `wf:parity --live` listed 200+ differences per page, all CSS
  custom properties (`0.54902` against `.54902`, spaces in `clamp()` and
  `color()`).
- Cause: a computed custom property keeps its source text, and the old and
  new sheets came from different minifiers. The styles that use them were
  the same. The script evens out only a leading zero after a space, comma
  or bracket, not the spaces.
- Fix: `"parity": { "ignore": "--[\\w-]+" }` in the config; every real
  property is still compared. `.w-container` auto margins can differ
  between two runs too: `--control` shows that noise.
- Status: worked around; open in the template

### 2026-11-23 · Staging changes don't reach the release domain
- Area: release
- Symptom: a cookie banner passed every check on staging, but on the live
  domain it would have stayed on screen, with Accept doing nothing and
  tracking loading without consent.
- Cause: with `RELEASE` set, the live domain loads the pinned tag, which
  was older than the consent module; staging always loads the newest
  build. The head code isn't versioned and already expected the new one.
- Fix: after any `src/` change that must ship, cut a release and set
  `RELEASE` to it in the pasted head code. Test the live behaviour before
  the publish: in Playwright, answer the live domain with the staging
  HTML (`page.route`), so the loader takes its release path.
- Status: fixed in that project

### 2026-11-20 · `pnpm update-skills` replaces a customised `build.mjs`
- Area: ci, release
- Symptom: after an update, `pnpm build` deleted a second bundle from
  `dist/` and wrote fonts as separate files instead of inlining them.
  Tests and `pnpm check` still passed.
- Cause: `build.mjs` is template tooling and is replaced whole, with the
  project's extra entry point and font loader.
- Fix: mark project changes in `build.mjs` with a comment. After every
  `pnpm update-skills`, run `git diff build.mjs`, put them back, build,
  and check `git status dist` before committing. See css.md, "The
  template's base CSS would restyle a live site during a migration".
- Status: open in the template (no setting for extra entries or loaders)

### 2026-11-20 · `pnpm update-skills` seeds the full icon font next to a subset
- Area: ci, perf
- Symptom: an update added `src/phosphor.css`, the full 147 KB icon font
  and an `@import`, on a site that already ships its own small subset.
- Cause: the seed is added whenever `src/phosphor.css` is missing; it
  doesn't look for icon rules already in the stylesheet.
- Fix: `pnpm phosphor none`. It deletes the font and leaves an empty
  `src/phosphor.css`, so the seed isn't added again.
- Status: worked around; open in the template

### 2026-11-19 · Template tests assume the template's own state and fail in a client repo
- Area: ci
- Symptom: right after `pnpm new-project`, or once a build plan was
  running, `pnpm test` failed, and with it CI and the staging deploy:
  the loader tests expected `http://localhost:3000/index.js`, and the
  progress tests failed on the project's own `progress.json`.
- Cause: the loader tests (`tests/loader.check.mjs`,
  `tests/environment-switcher.spec.mjs`) hard-code
  `const local = 'http://localhost:3000/'`, while new-project writes the
  project's devPort into loader.html's DEV. The progress test copies the
  repo's `docs/handoff/progress.json` and asserts it is empty, which only
  holds in the template. Earlier versions also tested template-only
  files that new-project removes (the what's-new test read `CHANGELOG.md`).
  The module tests expect every starter module in the bundle: a live site
  moved onto the template without them failed three tests.
- Fix: read the dev origin back from loader.html (`var DEV = "…"`), as
  the tests already do for OWNER and SITE; seed the progress test repo
  with `serialize(empty())` instead of the project's file; skip tests of
  template-only files when the file is absent; skip a starter module's
  test when `src/index.ts` has no `run('<name>'` for it. `pnpm
  update-skills` doesn't copy `tests/`: take the fixed files by hand.
- Status: fixed in the template (1.0.0 and 1.0.1), except the module tests

### 2026-11-06 · A GitHub Pages outage leaves staging on the old bundle
- Area: release, ci
- Symptom: the staging deploy sat in `deployment_queued`, was cancelled
  twice on GitHub's side, and the test-browser install hung for minutes;
  staging kept serving the old bundle.
- Cause: a GitHub Pages outage. Staging has no other source, and while
  `RELEASE = null` neither does a custom domain.
- Fix: emergency only: in the head code point the staging URL at
  jsDelivr for the pushed commit
  (`https://cdn.jsdelivr.net/gh/<org>/<repo>@<full-sha>/dist/`, `dist/` is
  committed), keep `loader.html` matching, and revert once Pages is back.
  Don't publish Webflow after removing old interactions until the new
  bundle is live. Long term, cut a release early so production never
  depends on Pages.
- Status: worked around

### 2026-11-06 · A site duplicated from the starter runs the template's bundle
- Area: loader
- Symptom: staging loaded the template repo's `index.js` and `styles.css`;
  none of the project's modules ran, although its batches were pushed.
- Cause: the site was duplicated from the starter site with the head code
  and Embeds already pasted for the template repo. `pnpm new-project`
  fills in `loader.html` in the repo, but nothing re-pastes it into
  Webflow, and `wf:install` normalises `OWNER`, `SITE` and the github.io
  URL before comparing, so a loader pointing at another repo passes.
- Fix: re-paste all four pieces from `loader.html`. Head and footer code
  can be written through the MCP (`set_site_freeform_code`, read back
  with `get_site_freeform_code`) and Embeds through `set_settings` key
  `code` (mcp.md, "Three 'manual' steps the API can do after all"); only
  the publish needs the person. Check the network panel on staging for
  the project's own repo URL. Proposed: `wf:install` (or the staging
  check) fails when the published `OWNER`/`SITE` differ from the repo's.
- Status: fixed in that project; open in the template (check)

### 2026-11-03 · A tag name in an HTML comment: crawlers report "Missing body"
- Area: loader
- Symptom: Screaming Frog (25.0) listed "Validation: Missing `<body>` Tag"
  (Issue, High) on every HTML page, though every page has a body.
- Cause: an HTML comment in the pasted head code contained the literal
  text `<style>`. Browsers ignore comments; the crawler's validator treats
  the text as a tag. Bisected on local copies of a live page: changing
  only that word cleared it. Tag text inside `<script>` (JS comments,
  strings) does not trigger it.
- Fix: never write a tag name in angle brackets in an HTML comment in
  anything pasted into Webflow (head code, footer code, Embeds); write
  "the style tag" instead. JS comments inside a script are fine.
- Status: fixed in that project

### 2026-10-19 · `wf:* --live` measures staging, not the live domain
- Area: ci, perf
- Symptom: the webflow-audit skill runs every check with `--live`, but
  only `seo`, `parity`, `install`, `overflow`, `tracking`, `redirects` and
  `domain` read `liveUrl`. `perf`, `baseline`, `outline`, `a11y`, `links`,
  `html`, `film` and the rest build URLs from `stagingUrl`; with `--live`
  they only stop swapping in the local bundle, so they check
  `*.webflow.io`, not the custom domain. On one project `wf:baseline save
  --live` and then `compare` said "same" everywhere: both had shot
  staging.
- Cause: in `lib.mjs`, `--live` meant "the deployed bundle" (written
  before sites had a custom domain), while the audit skill means "the
  live domain".
- Fix: one project changed `loadConfig()` to point `stagingUrl` at
  `liveUrl` when `--live` is passed and `liveUrl` is set, so every script
  follows, and `perf.mjs` to use `liveUrl`. Until the template does the
  same, keep a second config in its own folder, e.g.
  `.webflow-build/live/webflow-build.config.json`: a copy with
  `stagingUrl` set to the live domain and `"repoDir": "../.."`. Run the
  scripts from that folder with `node` (`pnpm wf:…` always runs from the
  repo root and reads the root config); for `wf:baseline`, point `--dir`
  at the shared baselines. Check the URLs a script prints.
- Status: open in the template (`lib.mjs` `loadConfig()` and `perf.mjs`
  still use `stagingUrl`)

### 2026-10-30 · A staging page can't load a localhost bundle; port 3000 is shared across projects
- Area: loader
- Symptom: checking unpushed code on webflow.io, the dev flag
  (`?wfc-dev=1`) loaded `http://localhost:3000`, which another project's
  `pnpm dev` was holding. Injecting a local stylesheet and script into the
  https staging page loaded nothing ("Failed to fetch"): Chrome's local
  network access blocks a public page from reading localhost. A preview
  server in the desktop app couldn't read the repo's `dist/` under
  `~/Documents` (macOS privacy: "getcwd: Operation not permitted").
- Cause: one fixed dev port for every template project; the browser's
  local-network protection; sandboxed preview processes.
- Fix: stop the other project's `pnpm dev` first. For a check, copy
  `dist/` and a static build of the prototype (`vite build --base
  /proto/`) to a scratch folder, save the published staging HTML there
  with the loader's staging URL rewritten to the local server, and serve
  it all from one local origin. Simpler, without a dev server: after
  `pnpm build`, open staging in headless Playwright and answer the bundle
  requests from `dist/` (`page.route(/<org>\.github\.io\/<repo>\/(.+)/)`
  fulfilled from `dist/<file>`); it also avoids a hidden browser pane's
  frozen animations. A launch config that runs `pnpm dev` from the
  workspace root needs `"cwd": "<repo folder>"`: `pnpm --dir` there runs
  the global pnpm against the repo's pinned version and fails
  (ERR_PNPM_BAD_PM_VERSION).
- Status: fixed in template 0.20.0 (a dev port per project: `devPort`)
- Found by: claude

### 2026-10-29 · Lighthouse counts anything that finishes before the first paint
- Area: perf, loader
- Symptom: the same page scored 84 one run and 94 the next on mobile.
  Blocking the repo CSS, jQuery, Webflow's JS or the hero image one at a
  time changed nothing.
- Cause: Lighthouse's simulated FCP and LCP average a graph of
  render-blocking requests with one of every request that finished before
  the first paint in the real, unthrottled load. The footer loader
  appended `index.js` at parse time, and `font-display: swap` fonts start
  as soon as the CSS is parsed; whenever either finished a few ms before
  the paint, it was billed to the paint. Fonts uploaded through the API
  come from a host that serves HTTP/1.1 (see mcp.md, "Fonts through the
  API"), so each is also simulated as a new connection, and a preload made
  the font finish first in every run.
- Fix: the footer requests the bundle two animation frames after it runs
  (at once in a hidden tab, with a 3 s fallback) and records the bundle
  source at once, so Embed 2b's after-`load` refresh still runs; no font
  preload. Mobile medians rose 5–14 points; CLS rose to 0.02–0.03 from the
  later font swap (see css.md, "Font fallback metrics"), and the modules
  needed their first state in CSS (js.md, "Once the bundle starts after
  first paint…"). To diagnose, list the requests in the saved report whose
  `networkEndTime` is before `metrics.observedFirstContentfulPaint`;
  `--blocked-url-patterns` doesn't show the gain, since the blocked request
  still opens its connection in the simulation.
- Status: open in the template (the footer loader starts the bundle at
  once)
- Found by: claude

### 2026-10-29 · The Embed editor reformats pasted loader code
- Area: loader
- Symptom: `wf:install` reported "Embed 2b differs from loader.html" right
  after a correct paste.
- Cause: the Designer's code editor (its Format action) rewrote the
  script: double quotes to single, a one-line function body split over
  three lines. Same behaviour, different text.
- Fix: `wf:install` ignores quote style and the spacing around punctuation
  (wf-template 0.15.0).
- Status: fixed in wf-template 0.15.0
- Found by: claude

### 2026-10-29 · A page capture misses scripts loaded at runtime
- Area: loader
- Symptom: a local copy of a live page logged failed requests for
  Finsweet Attributes `chunk-*.js` files; every other page was clean.
- Cause: Finsweet Attributes v2 is an ES module that imports its features
  by relative path when it needs them, so they're in no `<script src>` a
  capture reads.
- Fix: a capture script follows relative `import` / `from` specifiers in
  every captured script until nothing new turns up.
- Status: fixed in that project
- Found by: claude

### 2026-10-29 · Staging screenshots can't isolate a batch when live is older
- Area: release
- Symptom: after a batch of changes, `wf:baseline compare` of staging
  against the live baselines showed 3–55% pixel changes on every page.
- Cause: the live domain hadn't been published for two weeks, staging
  had; staging carried those edits plus the batch, and scroll reveals,
  slideshow frames and lazy map tiles differ per capture.
- Fix: take staging baselines right before a batch, not only live ones;
  to compare with live, check behaviour and computed sizes instead of
  pixels.
- Status: documented
- Found by: claude

### 2026-10-02 · Filling in REPO in loader.html breaks the browser tests
- Area: ci
- Symptom: The first push after setup fails `pnpm test` with
  `Expected: "https://<org>.github.io/wf-example/"`, `Received:
  ".../<repo>/"`, so staging never deploys.
- Cause: `tests/environment-switcher.spec.mjs` replaced the `REPO`
  placeholder with `wf-example` and hardcoded that name in `stage` and
  `release`. The README checklist tells every project to fill in `REPO`,
  so the replacement no longer happens and the hardcoded URLs no longer
  match the bundle's.
- Fix: the test reads the repo name back from `var SITE = "…"` in the
  loader and builds `stage`/`release` from it. That works whether or not
  REPO has been filled in.
- Status: fixed in this repo (same commit as this entry); not upstreamed
- Found by: claude

<!-- Add new entries here, newest first. -->

### 2026-10-13 · Local Lighthouse adds a second to some hosts on some networks
- Area: ci, perf
- Symptom: every local Lighthouse run showed the staging stylesheet and
  Webflow's jQuery taking ~1.1 s each, which put mobile at 82 for a page
  that scored 96 elsewhere. `curl` and Playwright fetched the same files
  in 70 ms.
- Cause: the newer DNS and connection path in the Chrome that Lighthouse
  launches, on that network; not the site.
- Fix: run local Lighthouse with
  `--chrome-flags="--headless=new --disable-features=HappyEyeballsV3,AsyncDns"`
  (`wf:perf` passes them from `WF_PERF_CHROME_FLAGS`), and check
  the request list for a host that is slow only there before believing a
  score. The keyless PageSpeed API quota is usually spent; the PageSpeed
  website is the reference.
- Status: workaround confirmed
- Found by: claude

### 2026-10-16 · Staging fetched its stylesheet twice before first paint
- Area: loader, perf
- Symptom: on `*.webflow.io`, `styles.css` was requested twice before
  first paint (`?v=1` from Embed 2a, then `?v=<timestamp>` from 2b), the
  second render-blocking; Lighthouse CLS on staging was ~0.18. PageSpeed
  also flagged the fixed jsDelivr preconnect as unused on staging.
- Cause: 2b cache-busted the staging sheet straight away, so a page that
  already had the sheet parsed waited for a second copy.
- Fix: on staging 2b keeps the 2a sheet and swaps in a cache-busted copy
  through `setCSS` only after `load` (skipped when dev mode or a fallback
  has taken the bundle elsewhere); the footer loader re-points the sheet
  only when the bundle comes from another origin. The head code
  preconnects to the bundle's own origin (Pages, jsDelivr or localhost)
  instead of a fixed jsDelivr pair. CLS on staging 0.005.
- Status: fixed in the template's loader.html, 0.6.0 (all three snippets
  must be re-pasted into Webflow)
- Found by: claude

### 2026-09-11 · The Designer's custom-code preview isn't staging
- Area: loader
- Symptom: `?wfc-dev=1` on the Designer URL or the staging site does not
  put the custom-code preview into dev mode; the preview loads the
  production path.
- Cause: the preview runs on `*.canvas.webflow.com`, a separate origin
  with its own URL and localStorage, and the head code only treated
  `*.webflow.io` as staging.
- Fix: the head code treats `*.canvas.webflow.com` as staging too. Set
  the flag on the frame's own URL or storage, or check on published
  staging.
- Status: fixed in the template's loader.html, 0.6.0 (head code must be
  re-pasted)
- Found by: codex

### 2026-10-09 · Swapping the stylesheet href in 2b causes a full-page layout shift
- Area: loader
- Symptom: after a site was cut over to the template's loader, Lighthouse
  CLS on desktop rose from ~0.001 to 0.2–0.5 (0.52, 0.28 and 0.22 on three
  page types). The parity check missed it (see the parity entry below).
- Cause: Embed 2b set `base.href` from the staging URL to the release URL,
  and the footer loader set it again. Assigning a new href to a `<link>`
  drops its rules until the new file arrives. Repo CSS scales the type, so
  the page rendered at the wrong scale, then jumped. The 2b comment said
  the href was "settled before first paint"; it isn't, the staging sheet
  from 2a is already in flight.
- Fix: `WFC.setCSS` in 2b loads the target next to the current sheet and
  removes the old one on `load` (keeps it on `error`); the id moves at
  once and an unchanged URL is a no-op. The footer loader calls it, with
  a plain-href fallback for an older 2b. `tests/css-swap.spec.mjs` covers
  it. CLS back to 0.001–0.003 on the same pages.
- Status: fixed in the template's loader.html (2b and footer code must be
  re-pasted into Webflow)
- Found by: claude

### 2026-10-09 · Setting RELEASE in loader.html breaks CI
- Area: release, ci
- Symptom: two projects hit it. On a new project, every push after the
  first release failed CI with "loader.html must ship with
  `var RELEASE = null;`", so staging stopped deploying (production was
  unaffected; it is pinned to the tag). On a site adopting the template
  while already live, the tests threw from the start, because a live site
  always has a release set.
- Cause: AGENTS.md said to keep `loader.html` "identical to what is
  installed", so the release value was committed. The repo copy must keep
  `null`; the browser tests enforce it. The installed version exists only
  in the head code pasted into Webflow.
- Fix: `loader.html` keeps `RELEASE = null`; the installed release is
  recorded in AGENTS.md › Project facts and set only in the pasted
  snippet. AGENTS.md › Snippets are not versioned and README › Release
  now say "identical except RELEASE".
- Status: fixed in the template's AGENTS.md and README
- Found by: claude

### 2026-10-09 · The staging link in Embed 2a costs production a render-blocking request and a second CSS download
- Area: loader, perf
- Symptom: on production pages of two sites, `styles.css` came from
  github.io (staging) **and** jsDelivr (the release): 3 of 3 Chromium runs
  fetched both, and Lighthouse lists the staging sheet as render-blocking
  (~1.4 s on simulated slow 4G), although 2b swaps in the release sheet.
- Cause: 2a is a static `<link>` to the staging sheet so the Designer
  canvas can show repo CSS. The preload scanner requests it as soon as it
  sees the Embed, and a stylesheet in the body blocks rendering of the
  content after it until it has loaded, even once the swap has removed it.
- Fix: not in the template yet. Proposed: the head code writes the release
  `<link id="wfc-css">` itself when `RELEASE` is set and the page is not on
  `*.webflow.io`; 2b then removes the 2a link (the canvas never runs 2b, so
  it keeps showing staging). Needs a test that public pages never request
  the staging sheet once a release is set. A per-project workaround that
  worked: put the pinned release URL in 2a's static href, have 2b rewrite
  only when the URL differs (staging, dev) and log an error when 2a's
  `@x.y.z` ≠ `RELEASE`. Its cost: a release changes two strings, and the
  canvas shows the release CSS. Hiding `body` until the CSS loads delays
  LCP, so don't use it on a site where PageSpeed matters.
- Status: fixed in the template's loader.html, 0.8.0 (piece 1 must be
  re-pasted). Shipped fix: on a release domain piece 1 `document.write`s the
  release `<link>` into `<head>` (parser-inserted, so it holds first paint
  in every browser) and a MutationObserver re-points `#wfc-css` (2a) at the
  same file as the parser inserts it — before 2b runs, so 2b's swap is a
  no-op. A first version that only re-pointed 2a was live for an hour on
  one site and regressed: once its href changes, 2a no longer holds the
  parser, so pages painted before the repo CSS and re-laid out when the
  type scale arrived (CLS 0.17 phone, 0.31 desktop). Chrome reports a
  `<body>` stylesheet as `renderBlockingStatus: "non-blocking"` either
  way, so test with paint timing: `tests/environment-switcher.spec.mjs`
  delays the release sheet 1 s and requires first paint after it. The
  look-ahead scanner may still request the 2a staging sheet; it no longer
  holds the page. Re-pointing 2a removed the old jsDelivr fallback (a
  failed swap kept the staging sheet), so the written link's `onerror`
  puts 2a back on staging; a second test blocks jsDelivr.
- Found by: claude

### 2026-10-09 · A parity check on settled pages misses layout shifts
- Area: ci
- Symptom: after a loader change, a check comparing computed styles and
  boxes between the old and new install passed 1:1, while Lighthouse CLS
  had gone from ~0.001 to 0.2–0.5.
- Cause: the check waits for the page to settle, so a transient state
  (no stylesheet for a few hundred ms) is never seen.
- Fix: after any change to the loader snippets or how CSS reaches the
  page, also run Lighthouse (or PageSpeed) CLS on a few page types, before
  and after, on the same host. Compare like with like (mobile/desktop,
  same throttling).
- Status: documented
- Found by: claude

### 2026-10-09 · Lighthouse and PageSpeed don't emulate prefers-reduced-motion
- Area: ci
- Symptom: after the page loader was skipped under
  `prefers-reduced-motion: reduce`, Lighthouse and PageSpeed runs still
  showed it, so the change could not be verified there.
- Cause: Lighthouse and PageSpeed run with the default `no-preference`;
  neither has a setting for the media feature.
- Fix: measure reduced-motion behaviour separately (Playwright
  `page.emulateMedia({ reducedMotion: 'reduce' })` or Chrome DevTools
  Rendering › Emulate CSS media feature). Don't count a reduced-motion
  change as a score improvement: the score reflects the full-motion path.
- Status: documented
- Found by: claude

### 2026-10-06 · Body Embed stylesheet: page paints unscaled, then jumps
- Area: loader
- Symptom: the designer saw the hero (and every page) flash. A filmstrip showed
  the first paint at Webflow's 16px with a fallback font, then a jump to
  the repo's fluid scale once repo CSS arrived; `styles.css` was fetched three times.
- Cause: repo CSS comes from a `<link>` in a body Embed, which doesn't block
  rendering like a head stylesheet; the Embed script and the footer loader
  each rewrote its href with a new `Date.now()`, and every href change
  drops the sheet and fetches it again (the cancelled fetch also fires
  `error`); Inter (`font-display: swap`) loaded late.
- Fix: loader.html — head code preloads the Inter woff2, adds
  `html.wfc-css-wait body { visibility: hidden }` (3 s fallback) and one
  shared `WFC.v` cache-buster; the Embed script leaves the static link for
  the canvas and appends a fresh `#wfc-css` link with the final URL, whose
  load/error lifts the wait; the footer loader only sets the href when the
  URL really differs. Verified by serving staging with the patched snippets.
- Status: fixed in loader.html; the snippets had to be re-pasted
- Found by: human + claude

### 2026-10-02 · Static localhost link is requested by public visitors
- Area: loader
- Symptom: Published pages request `http://localhost:3000/styles.css`; can
  block render and trigger Chrome's local-network-access prompt.
- Cause: The canvas Embed carries a static localhost `<link>` so the
  Designer can see local CSS; the script that removes it runs after the
  browser has already started the request.
- Fix: two projects removed the static link independently and create it from script only in dev mode. Trade-off: the
  canvas then shows staging CSS only.
- Status: fixed in the template — the Embed has no static localhost link; the dev link is created by script in dev mode only
- Found by: human

### 2026-10-02 · VER lives in two snippets and a placeholder 404s at launch
- Area: release
- Symptom: Prod CSS and JS both 404 the moment a custom domain is attached.
- Cause: `VER = "X.Y.Z"` is never exercised on `*.webflow.io`, and a release
  must bump VER in both the Embed and the footer snippet.
- Fix: one project kept a single `RELEASE` value in the head config (`null` until the
  first tag) that the other snippets read.
- Status: fixed in the template — one RELEASE in head code; null serves staging with a console error instead of 404ing
- Found by: human

### 2026-10-02 · The add -f dist / untrack release ritual is error-prone
- Area: release
- Symptom: Empty release tags, re-cut versions, `dist/` swept into unrelated
  commits.
- Cause: `dist/` is gitignored except in release commits. One project re-cut
  v1.1.1 with a tree identical to v1.1.0.
- Fix: three projects committed `dist/` permanently and fail CI on
  `git diff --exit-code -- dist`.
- Status: fixed in the template — dist/ is committed; CI fails on drift; dev builds stay in memory
- Found by: human
