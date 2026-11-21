# Changelog

Versions of the template itself. A repo created from it records the
version in `.wf-template.json` (`version`); `pnpm update-skills` brings its
skills up to a newer one and records that under `skills`. Template releases
are tagged `vX.Y.Z` in this repo (they have nothing to do with a client
repo's own release tags).

Releases are tagged from 0.2.0 on; `pnpm update-skills` follows the latest
tag (master only when there is none). Tag a commit whose CI passed, and
never move a pushed tag. Bump the version in `.wf-template.json` and add an
entry here in the same pull request as the change: patch for fixes and wording, minor for new
checks, scripts or lessons, major when a client repo has to change something
by hand to follow (e.g. the loader snippets).

## 1.5.0 — 2026-12-07

The prototype canvas: `/design/canvas` in the prototype starter shows the site at three breakpoints on a pannable, zoomable canvas, with Inspect, presence for Claude sessions and agents, and an All pages overview.

**For client repos:** new projects get it from `pnpm new-project`. `pnpm update-skills` doesn't touch an existing `prototype/`: copy `src/canvas/`, `design/canvas/`, `scripts/presence-hook.mjs`, `scripts/canvas-shots.mjs`, the `?static` script at the top of `partials/head.html` and the new parts of `vite.config.js`, `tsconfig.json` and `package.json` from the starter by hand, then `pnpm install`.

- **Needs kit:** the canvas is built from kit (Weftly's design system), which is private and not in this repo. It is read as source from a local checkout (`WEFTLY_KIT`); without it the prototype runs as before and `/design/canvas` explains. The canvas has its own type check (`pnpm check:canvas`), so `pnpm check` passes without kit.
- **Live, Full page and All pages:** All pages draws pictures of every page (`pnpm canvas:shots`) and runs a page live only where you zoom in, so it stays smooth.
- **Presence:** `pnpm new-project` writes the workspace's `.claude/settings.json` with the presence hook; the hook finds the dev server's port in the prototype's dev script.
- **`?static`:** a page loaded with it runs as for a visitor who prefers reduced motion; modules that pin or scrub must check reduced motion or they stretch the canvas's Full page frames.
- `pnpm dev:lan` serves the prototype on the local network; `new-project` now sets the project's port in both dev scripts.

## 1.4.0 — 2026-12-07

The style guide becomes a design system of several pages, from the Texada build.

**For client repos:** `pnpm update-skills`, then `pnpm style-guide`. It doesn't copy an existing `prototype/`: copy `src/modules/style-guide-demos.ts`, `style-guide-nav.ts` and `glide.ts` from the prototype starter, add `run('style-guide-demos', initStyleGuideDemos)` to `src/main.ts`, and take the `design/` page loop, nested includes and the `/design/style-guide` forward from the starter's `vite.config.js`. Delete the old `design/style-guide/index.html` once the new pages are written.

- **`webflow-style-guide`:** the guide is up to 7 pages under `/design/` (Overview, Foundations, Typography, Components, Page sections, How to edit, Other classes), one sidebar of pages and their sections. A project's `design/style-guide/config.json` can add a hero, a back link, a theme stylesheet, live demos and pages of its own (`pages`, placed under a group). Specimen files may include other files.
- **Prototype starter:** `style-guide-demos.ts`: demos can be used and never affect the page (links don't leave, forms don't send), framed live pages, copy buttons, a type tester and motion samples. `style-guide-nav.ts` follows the sections of the page being read and keeps a focused link in view. `glide.ts` lands a section's heading under the nav, aiming every frame (no Lenis needed).
- **Prototype starter:** `vite.config.js` serves every `design/<page>/` and forwards `/design/style-guide` to `/design/overview`; an included file may include others.
- **`webflow-build`, `webflow-launch`, handoff docs:** say style guide pages, at `/design/overview` and the pages after it; `starter-site.md` says how to split the Webflow starter's single page until it is rebuilt. `lib.mjs` expands includes inside includes. `measure-type` reads `/design/typography`.
- **Lessons:** loader-release-ci 36 entries (was 35): a new first-paint state can break staging before the push.

## 1.3.0 — 2026-12-03

Lessons harvested from ten client repos, rules for components a client can edit, and five small fixes those repos reported.

**For client repos:** `pnpm update-skills`. It doesn't copy `tests/` or an existing `prototype/`: copy `tests/modules.spec.mjs` by hand if a starter module is switched off, and `screens.mjs`, `check-states.mjs` and `measure-type.mjs` from the prototype starter if a page has a looping video.

- **Lessons:** mcp 130 entries (was 111), designer 70 (52), css 42 (35), js 65 (51), loader-release-ci 35 (24). New facts and corrections in older entries.
- **`conventions.md` §10, Built for the client's team:** page slots, open and closed sections, theme variants, separate heading level and size, and the new-page test. Learned from Lumos and Mast; neither is installed.
- **`reference/README.md`:** Modern Web Guidance is Apache 2.0; Webflow's own skills, and where this template differs from them.
- **Prototype starter:** `screens`, `check-states` and `measure-type` no longer time out on a page with a looping video.
- **`wf:parity`:** spaces a minifier drops in a custom property are not a difference.
- **`update-skills`:** a site with its own Phosphor rules (a subset) doesn't get the full icon font.
- **Finsweet recipe:** the pnpm overrides apply under `@finsweet/attributes` only, so a v1 package can be installed.
- **Tests:** a starter module switched off in `src/index.ts` skips its test.
- **Known, not fixed:** `--live` still measures staging in a11y, anchors, baseline, compare, html, links, load-film, pass and perf; `wf:overflow` misses text cut off by a clipping parent; `wf:styles` misses some classes.

## 1.2.0 — 2026-11-30

The localhost prototype now lives in the repo, as `prototype/`, and is committed with everything else. Before, `new-project` put it in the workspace beside the repo, where it was never versioned: the approved design reference existed on one machine only.

**For client repos:** nothing breaks: the scripts look for `prototype/` in the repo first, then `../prototype`. To move an existing prototype in, see the lesson "The prototype lived outside the repo and was never versioned" (lessons/loader-release-ci.md): move the folder, set `"prototypeDir": "prototype"` in `webflow-build.config.json`, update the workspace's `.claude/launch.json` and hook paths, scan it for keys (client repos are public), commit.

- **`scripts/new-project.mjs`:** copies the prototype starter to `prototype/` in the repo (also with `--no-workspace`) and writes `"prototypeDir": "prototype"`; the workspace `CLAUDE.md` points there.
- **`webflow-build/scripts/lib.mjs`** (`wf:preflight`, `wf:styles`) and **`scripts/progress.mjs`:** find `prototype/` in the repo, then `../prototype`.
- **Docs:** README, the webflow-prototype and webflow-build skills, `docs/progress.md`; a new lesson in `lessons/loader-release-ci.md`.

## 1.1.0 — 2026-12-01

Chrome's Modern Web Guidance as the recommended outside reference for agents, the rules from it that apply to these builds, a new prototype check for pinned sections (`pnpm ratios`) and three lessons about pinned sections.

**For client repos:** `pnpm update-skills`. To get `pnpm ratios` in an existing prototype, copy `scripts/ratio-audit.mjs` from `.claude/skills/webflow-prototype/prototype-starter/` into `prototype/scripts/` and add `"ratios": "node scripts/ratio-audit.mjs"` to the prototype's `package.json`. Installing the Modern Web Guidance plugin is optional: ask the person first.

- **Reference:** `webflow-build/reference/README.md` › Chrome's Modern Web Guidance: what it is, that it covers the repo's JS and CSS and the performance and accessibility checks (not Designer styles), and the install and lookup commands. Linked and summarised only; no guide is copied (no licence statement was found).
- **Lessons (rules from Modern Web Guidance):** a closing section in `css.md` (svh/dvh, reduced motion opt-in and final state, transform and opacity only, `content-visibility` with `contain-intrinsic-size`, text in em/rem), `js.md` (pause control for motion over 5 s, reduced-motion end state, requestAnimationFrame batching, splitting tasks over 50 ms with `scheduler.yield`) and `designer.md` (LCP image, lazy images and `sizes`, hero and below-the-fold video).
- **Lessons (css, 3 new):** a sticky child inside an `overflow: hidden` layer (use `overflow: clip`), a page class losing to `.section.is-hero`, pinned stages breaking on screen shapes the width checks never try (height-scaled font size, no min-height, unpin on short landscape phones).
- **Prototype starter:** `pnpm ratios` (`scripts/ratio-audit.mjs`) loads each page at 14 screen shapes and reports pinned (sticky, screen-tall) stages whose content spills past the screen, and sideways scroll. `[data-ratio-exempt]` marks media cut by the fold on purpose. Documented in the starter README, `webflow-prototype` › Order and the **Prototype page done** checklist.

## 1.0.2 — 2026-11-20

`wf:seo` no longer fails a page whose heading is drawn as an inline SVG with a `<title>`.

**For client repos:** `pnpm update-skills`. Nothing to change by hand.

- **`wf:seo`:** reads the page title from `<head>` only. An inline SVG's `<title>` (its accessible name, e.g. an H1 whose lettering is an SVG) was counted as a second `<title>`, and the page failed with "2 <title> tags". Two `<title>` tags in `<head>` still fail.
- **Tests:** `launch-checks.check.mjs` covers both cases.

## 1.0.1 — 2026-11-20

`pnpm test` passes in a client repo straight after `pnpm new-project`; before this, a new client repo's first push failed CI.

**For client repos:** `pnpm update-skills` doesn't copy `tests/`. If CI fails at `pnpm test` on the progress seed or the changelog, copy the two files below from this release.

- **`tests/progress.check.mjs`:** the throwaway repos start from an empty seed instead of copying this repo's `progress.json`. A client's file holds its plans, so a second `plan add` was refused. The empty-seed test runs in the template only.
- **`tests/update-skills.check.mjs`:** the what's-new test is skipped when there is no `CHANGELOG.md`, which `new-project` removes from client repos.
- The hard-coded `localhost:3000` in the loader tests, also found in a client repo, went away with dev mode in 1.0.0.

## 1.0.0 — 2026-11-20

Dev mode and the Dev / Staging switcher are gone. No page loads code from this machine any more: Webflow pages run the staging bundle on `*.webflow.io` and the pinned release elsewhere. Try code in the localhost prototype, then push.

**For client repos (by hand, once):**
1. `pnpm update-skills`, then `pnpm install`.
2. Delete `src/modules/environment-switcher.ts` and its import and `run()` line in `src/index.ts`; remove `dev` and `devBase` from `WFC` in `src/globals.d.ts`; delete the `"dev"` script from `package.json` (`build.mjs --dev` now stops with a message) and `devPort` from `webflow-build.config.json`. Run `pnpm build` and commit `src/` and `dist/`.
3. Re-paste the head code (keep the site's `RELEASE`), Embed 2b and the footer code from `loader.html`, remove any `wfc-css-dev` link, and publish. Embed 2a is unchanged. Either order works: an old switcher's buttons do nothing on the new snippets.

- **`loader.html`:** no `DEV`, no `?wfc-dev` flag or `localStorage`, no localhost stylesheet or bundle; `window.WFC` loses `dev` and `devBase`. The staging → release fallback stays.
- **Removed:** `src/modules/environment-switcher.ts`, `pnpm dev` (the esbuild dev server in `build.mjs`), `devPort` and `--dev-port` in `pnpm new-project`.
- **Tests:** `tests/environment-switcher.spec.mjs` becomes `tests/loader.spec.mjs` with the loader's browser checks and new ones: the staging → release fallback, and `?wfc-dev=1` doing nothing. `tests/loader.check.mjs` asserts no localhost or dev flag in the installed code.
- **Checks:** `wf:a11y` and `wf:parity` no longer skip `#wfc-environment`; `wf:install` no longer adds `wfc-dev=0`, and still reports a static localhost stylesheet.
- **Docs:** README (Daily, Verify the loader, How the files reach the page), AGENTS.md, CONTRIBUTING.md, the bug issue template and the barba recipe.

## 0.25.0 — 2026-11-20

57 new lessons harvested from the client repos' `GOTCHAS.md` (`pnpm harvest`), written generically, and new facts added to about 70 existing lessons.

**For client repos:** `pnpm update-skills`. Nothing to change by hand. After the update, the `template-candidate` entries collected here can be marked `harvested` in each repo's `GOTCHAS.md`.

- **Lessons (mcp, 19 new):** Collection List conflicts and write order, Form Blocks and form controls through the importer, `<i data-wftag>` stand-ins, an Image's `sizes`, CMS field groups, `tel:` links, publishing from an old Designer tab, page folders and duplicated pages, building a page in a slot, refreshing the snapshot, CMS drafts, redirects and robots.txt without an API, DOM headings, form names, the sitemap switch adding noindex. Corrections: `transition` can be written through the style API; pages can move into a folder.
- **Lessons (designer, 12 new):** icons, keyboard shortcuts after inserting, conditional visibility, semantic colours, component root link targets, renamed slugs, `display` beating `hidden`, the 404 page, copy and paste between pages, style guide specimens.
- **Lessons (js, 13 new):** WebGL on PageSpeed Insights, anchor focus rings, marquees, parallax jitter, custom dropdowns, before/after sliders, Finsweet "load all" and TOC, several sliders in one wrapper, canvas screenshots, form validation, starting after Webflow's own scripts.
- **Lessons (css, 8 new):** rich-text margin trims, embed class collisions, a decorative LCP image, backdrop blur on moving elements, cascade order across stylesheets, embedded-form breakpoints, focus rings, `mix-blend-mode`.
- **Lessons (loader-release-ci, 5 new):** template tests in a client repo, a GitHub Pages outage, a site duplicated from the starter, a tag name in an HTML comment, `wf:* --live`.
- **AGENTS.md › Webflow MCP limits** and `starter-site.md`: a Size variable takes `calc()` through the MCP as `value: {type: "custom", value}`.

## 0.24.1 — 2026-11-10

**For client repos:** nothing to do.

- **CONTRIBUTING.md:** lists all eight skills (the plan skills `webflow-seo`, `webflow-maintenance` and `webflow-optimization` were missing).

## 0.24.0 — 2026-11-09

Webflow's default stylesheet is kept in the template, so a style nobody set can be traced to the default it falls back to.

**For client repos:** `pnpm update-skills`. Nothing to change by hand.

- **`webflow-build/reference/webflow-default.css`:** what a new, empty Webflow project publishes (normalize, `.w-*`, the default site styles), saved unchanged. Reference only: never linked or bundled. Listed in `THIRD-PARTY-NOTICES.md`, as it is Webflow's, not MIT-0.
- **`reference/README.md`:** the defaults that most often cause trouble (`.w-layout-grid`, body type, heading, paragraph and list margins, form controls, `.w-button`, `.w-container`) and the Designer fix for each, plus how to refresh the copy.
- **Lesson (designer):** a Grid element whose class sets no columns or rows publishes `.w-layout-grid`'s two columns, two rows and 16px gaps.
- **AGENTS.md › Webflow canvas facts** and the webflow-build skill point to the reference.

## 0.23.0 — 2026-11-05

Bench is retired, so the template drops everything that was only there for it.

**For client repos:** `pnpm update-skills`. A repo Bench set up (a `bench` record in `.wf-template.json`) now updates from brandvm/wf-template like any other, and the record is replaced by `template`. A committed `.bench/` folder can be deleted.

- **Removed:** template packs (`pnpm pack-template`, `scripts/pack.mjs`), the template contract and its checker (`scripts/check-template.mjs`, `contract` in `.wf-template.json`), `docs/bench.md`, and their tests.
- **`pnpm new-project`:** no `--bench` record and no `.bench/site.json`.
- **`pnpm update-skills`:** no `--bench`, and no longer refuses to run in a repo with a `bench` record.
- **Task progress:** documented in `docs/progress.md`. The Prototype stage counts when the workspace has a `prototype/` folder (`new-project` makes one) or there's a Prototype tick, instead of Bench's `.bench/prototype-build.json`.
- **Skills and README:** the Bench-only steps are gone; the prototype-from-Figma steps are the same for everyone.

## 0.22.0 — 2026-11-05

Client repos keep up with the template on their own: a weekly pull request with what's new, and a report of who is behind.

**For client repos:** `pnpm update-skills` adds `.github/workflows/template-update.yml`. Turn on Settings › Actions › General › "Allow GitHub Actions to create and approve pull requests" so it can open its pull request; optionally add a `TEMPLATE_UPDATE_TOKEN` secret so that pull request runs the staging checks.

- **`template-update` workflow:** every Monday (or Run workflow), runs `pnpm update-skills` and, when anything changed, `pnpm build`, then opens or updates one "Template update to vX.Y.Z" pull request with the changes and the release notes. Nothing merges by itself. Seeded once by `update-skills` and then the site's own: a site that deletes it doesn't get it back.
- **`pnpm update-skills`:** lists what's new since the repo's version, each release with its **For client repos** line; `--notes <file>` writes those CHANGELOG entries in full.
- **`pnpm clients`** (template only): every client repo in the org with the version it was created from, its skills version, behind or up to date, its open update pull request, and its template-candidate lessons not harvested yet. Read only.
- **Docs:** README › Commands and the template-repo section, CONTRIBUTING step 5, AGENTS.md.

## 0.21.0 — 2026-11-05

The rest of the earlier site-checking app's launch checks: placeholder content, the privacy link and the favicon.

**For client repos:** `pnpm update-skills`. `wf:links` and `wf:seo` can now fail a site that passed before. Two Pre-launch QA items are reworded, so an old tick shows as "changed" once.

- **`wf:links`:** Webflow's default text ("This is some text inside of a div block", and elements whose whole text is "Heading", "Text Link", "Button Text" and the like), TODO or XXX notes in the copy (TBD is noted), placeholder images, http:// images, scripts, styles and frames on an https page, and no link to a privacy policy on any page crawled (no terms link is noted). Findings it only notes print as "(note)" and don't fail the run.
- **`wf:seo`:** no favicon, or Webflow's default one (its default webclip is noted), and with `--live` a site password (HTTP 401) named as such.
- **webflow-launch › Pre-launch QA:** the content, legal and SEO items say what the checks now find.
- Tests: both checks end to end against a local server.

## 0.20.0 — 2026-11-05

Each project has its own dev port, so two clients' `pnpm dev` can run at once.

**For client repos:** `pnpm update-skills` brings the new `build.mjs`; nothing changes until you choose a port. To move off 3000, add `"devPort": <port>` to `webflow-build.config.json` and set `DEV` in the Webflow head code to `http://localhost:<port>/`, then publish (optional).

- **`build.mjs`:** `pnpm dev` serves on `PORT`, else `devPort` in `webflow-build.config.json`, else 3000. A port already taken stops it with "Port 3417 is in use (another project's pnpm dev?)" instead of an esbuild error.
- **`pnpm new-project`:** picks `devPort` from the slug (3100–3899, like the prototype's 5200–5999), writes it to the config and to `DEV` in `loader.html`. `--dev-port N` chooses it.
- **Docs:** README, AGENTS.md, `loader.html` and the config example say where the port comes from. The lesson "port 3000 is shared across projects" is marked fixed.

## 0.19.0 — 2026-11-05

The prototype marks its components and CMS content with four neutral attributes, so a tool (Bench's element tree) can show a page as components and collections.

**For client repos:** `pnpm update-skills`. Copy the two attributes into `prototype/partials/nav.html` and `footer.html` by hand if the prototype already exists (optional).

- **`webflow-prototype` prototype-starter:** `data-component="<Component name>"` on a component instance's root, `data-prop="<Prop name>"` on what a component property sets, `data-collection="<Collection name>"` on a Collection List wrapper, `data-field="<Field name>"` on an element bound to a CMS field (in a list item or on a CMS template page). README › Component and CMS markers, with examples. They change nothing visible and are never recreated in Webflow, which has its own components and CMS bindings.
- **Partials:** `nav.html` and `footer.html` roots carry `data-component="G | Nav W"` and `data-component="G | Footer W"`.
- **`webflow-prototype` SKILL.md** and **`webflow-build` conventions.md** (§10 Components, §11 CMS, §13): the same convention, with short examples.

## 0.18.0 — 2026-11-04

The prototype is always built first, from the Figma design, in Bench (or by Claude in the terminal with the same steps), before the Webflow build.

**For client repos:** `pnpm update-skills`. A client already past its prototype keeps its stage; the Prototype stage counts only for a site Bench set up from Figma, or once one of its items is ticked.

- **`webflow-build` SKILL.md:** "The prototype, from Figma": frames with the same name across Desktop, Tablet and Mobile are one page; tokens as CSS custom properties from the file's variables and text styles; fonts; images to `prototype/images/` (photos as WebP, icons as SVG); only what's in the file, ask before inventing; each page at `prototype/<page>/index.html` and in `pages` in `vite.config.js`. The same steps Bench's AI follows. The Figma-only handoff (building from the frames with no prototype) is gone.
- **`webflow-build` checklists.md:** a Prototype stage before Before building, with the items of Bench's pack 2026.11.2 in the same words and order. Bench proves the first four.
- **`webflow-prototype`:** setup in Bench or from the one message; the design is always a Figma file; images exported to `prototype/images/`; review against the frames in Compare › With Figma; the client approves the prototype in writing.
- **`scripts/progress.mjs`:** the Prototype stage comes first for a site from Figma (`.bench/prototype-build.json` in the client folder, or a Prototype tick).
- **`docs/bench.md`:** "A new site, from Figma": how Bench sets up the repo and the prototype, builds and updates the pages.
- README, `HANDOFF.md`, the workspace `CLAUDE.md` from `new-project` and the prototype starter's README say the same.

## 0.17.0 — 2026-11-04

Checklist items that Bench's checks prove say only what the check tests.

**For client repos:** `pnpm update-skills`. These items get new ids, so an old tick shows as "changed" once; a check ticks its items again on its next run.

- Checklist items that Bench's checks prove are in plain words and say only what the check tests, with the script in brackets at the end (`docs/bench.md` › Items a Bench check proves). Page done: matching the prototype, accessibility and broken links are separate items, and explaining differences is Claude's. Build handoff: speed (Home on a phone, 90 or more) and SEO basics are split from the key-page numbers and the rest of the SEO report. Pre-launch QA: the accessibility scan, the keyboard walkthrough and the screen reader check are three items, and the SEO basics are split from OG tags, JSON-LD and noindex. SEO plan: the staging SEO check is split from duplicates, the 404 and schema.

## 0.16.0 — 2026-11-04

`pnpm new-project` writes `.bench/site.json`: Bench's answers about the site
(which Webflow site, how it runs, what the published site loads from the
repo, how code reaches staging and live), the same ones Bench works out from
`loader.html` and `webflow-build.config.json`. Bench now works with repos that
aren't made from this template too; for template repos the file only writes
down what it already knew.

**For client repos:** nothing to do. A repo without `.bench/site.json` works as
before; Bench › Client settings › Code can save one.

- **`scripts/new-project.mjs`:** writes `.bench/site.json` (the staging branch
  is the one the repo is on); keeps one that's already there unless `--force`.
- **`docs/bench.md`:** "Bench's answers about the site", with the file's shape.
- **`tests/new-project.check.mjs`:** checks the file.

## 0.15.0 — 2026-11-03

Harvested from four client builds (2026-10-29 to 11-02): two fixes in the
prototype starter, one in `wf:install`, 24 lessons and eight existing ones
extended. One new agent rule: never create breakpoint auto-modes through the
API.

**For client repos:** `pnpm update-skills`. No loader snippet changed. A
project with a prototype already copied from the starter can add
`src/css/repo.css` and its `<link>` in `partials/head.html` by hand.

- **Prototype starter:** `src/css/repo.css` holds a library's own CSS
  (Lenis, Swiper…), linked after the new classes and moved to the repo's
  `styles.css` as is. In `new-classes.css` those classes failed
  `check:style-guide`, which reads every class there as one to create in
  Webflow. `proposed.css` says a breakpoint value goes in every breakpoint
  block below the one it starts at, since each smaller block redeclares
  the variables on `body`.
- **`wf:install`:** ignores quote style and the spacing around
  punctuation. The Embed editor's Format action rewrites pasted code (double
  quotes to single, one-line bodies split), which was reported as drift
  right after a correct paste.
- **AGENTS.md › Webflow MCP limits:** `create_variable_mode` with
  `breakpoint_id` can lock Body's mode slots for good; create modes without
  it and link them in the Designer.
- **Lessons (mcp):** breakpoint auto-modes (and the earlier "one
  collection" lessons corrected); IX2 is invisible to the MCP; line clamp
  through the style API; Body takes no class and imported images publish
  lazy; lazy rich-text images through the CMS API. Extended: `srcset` after
  `compress_assets`, binding a CMS date and its default format, moving
  content into empty slots, Link Blocks in component definitions,
  Collection Lists in components.
- **Lessons (loader, release):** Lighthouse bills anything that finishes
  before the first paint (the bundle, swap fonts) to it; the dev port shared
  across projects and staging pages that can't read localhost; the Embed
  editor's reformatting; captures that miss runtime ES module imports;
  staging baselines when live is older.
- **Lessons (js):** module first states in CSS once the bundle starts after
  the first paint; SplitText pieces left inline; line splits cutting
  unsplit headings; nested Collection Lists and Finsweet's late pages; CSS
  fades in a Dropdown List; a mobile menu's close as one motion; Lenis and
  sideways scrollers.
- **Lessons (css, designer):** calibrated font fallback metrics; Figma
  sizes on classes with their own type size; library CSS and the style
  guide check; base CSS during a live-site migration; style guide rows for
  states, whole sections and out-of-flow classes.

## 0.14.0 — 2026-11-02

Plans get their own checklists: SEO, Maintenance and Optimization each have a skill (`webflow-seo`, `webflow-maintenance`, `webflow-optimization`) with a SKILL.md for the cycle and a `checklists.md` that Bench's Tasks panel and `pnpm progress` read, in the same tagged format as the build lists.

**For client repos:** `pnpm update-skills` brings the three skills. Nothing else changes; a client without those plans doesn't see their lists.

- SEO: Baseline (once), Every cycle, Content and links, Monthly report.
- Maintenance: Monthly health check, Updates, Monthly note. Requests stay in the progress file's `todos`.
- Optimization: Baseline, Fixes, Before and after; the plan ends when its `targets` are met.
- `pnpm progress tick` picks from the checklists of the plans that are running (`--plan` to say which, as SEO and Optimization both have a Baseline), and `show` lists each plan's checklists. New test in `tests/progress.check.mjs`.

## 0.13.0 — 2026-11-02

Task progress lives in the repo, by plan: `docs/handoff/progress.json` (format 2) records the client's plans (New build, Migration, Optimization, SEO, Maintenance), which checklist items are done and who did them (you, Claude or a check), each plan's stage, and the requests. Bench's Tasks panel, Claude and CI share it, and Sync carries it between Macs. Format and ids: `docs/bench.md` › Task progress (an optional part of contract 1, so the contract number stays 1).

**For client repos:** `pnpm update-skills` brings `scripts/progress.mjs`, the `progress` script and an empty `docs/handoff/progress.json`. Commit the file. Ticks from Bench's earlier per-Mac store move into it the next time Bench opens the project.

- `pnpm progress tick "<checklist>" "<start of the item>"` (`--page`, `--component`, `--by check`, `--plan`), `untick`, `todo`, `todo-done`, `stage`, `plan list|add <kind>|end <id>`, and `show` for each plan's stage, open checklists and the requests. A fresh project has no plan; the first build tick starts the build plan. A format 1 file (from a pre-release of this change) reads as one build plan, with the same item ids. It parses the checklists with the same rules as Bench, so both compute the same item ids, and writes one tick per line so two Macs merge cleanly.
- `webflow-build`: session start runs `pnpm progress show`; checklists.md › How to record progress says when and how to tick, and never to tick a [Person] item. `webflow-launch` records items the same way instead of copying the lists into `LAUNCH.md`.
- `new-project` writes an empty file when the template has none; `update-skills` seeds it. New test: `tests/progress.check.mjs`.

## 0.12.0 — 2026-10-30

The check widths cover all four of Webflow's default breakpoints: **667 × 375** (Mobile landscape, 767 px and down) joins 1440 × 900 (Desktop), 820 × 1180 (Tablet) and 390 × 844 (Mobile). The new width is 667 because a phone on its side is often wider: 844 px falls in Webflow's Tablet range, so it would check the Tablet layout again.

**For client repos:** `pnpm update-skills` brings the wording. To check mobile landscape too, add `[667, 375]` to `widths` in `webflow-build.config.json`, between the 820 and 390 entries. The config belongs to the site, so the update doesn't change it. Every `wf:*` check that runs at each width then also runs at 667, and the ones that take a `--width` accept 667.

- `new-project`, `webflow-build.config.example.json` and both `lib.mjs` defaults (the build checks and the prototype's) list the four widths.
- The skills, checklists and `docs/handoff/REVIEW.md` say "four widths" and name 667 next to 1440, 820 and 390.

## 0.11.0 — 2026-10-30

Launch and SEO checks moved in from an earlier site-checking app, so
Claude, CI and Bench's Tasks run one implementation: three new scripts, a
heading plan for the SEO plan, and site-wide checks in `wf:seo`. (Numbered
after 0.10.0, the template packs release.)

**For client repos:** `pnpm update-skills` (it adds the three `wf:*`
shortcuts). No loader snippet changed. `wf:seo` can now fail a site that
passed before: on duplicate titles or descriptions, or a missing page that
answers 200.

- **`wf:tracking`:** which analytics and ad tags load on which pages, page
  views counted twice, what tracks before the cookie choice and after
  Reject, Google consent mode, gclid and UTM through the http, www and
  trailing-slash redirects, and the third-party services the pages load
  (for the handoff). Every request that sends tag data is blocked.
- **`wf:redirects`:** `map` matches the old site's pages to the new ones
  (path, slug, then slug and title words) and writes
  `docs/seo/redirects.csv` in Webflow's 301 import format, merged with the
  site's own export (`--existing`) because an import replaces them all;
  hand edits survive a re-run. `test` follows every row (or a Search
  Console list with `--file`) and names loops, chains, temporary and
  wrong redirects, dead ends and URLs sent to the home page.
- **`wf:domain`:** the `liveUrl` certificate (trusted, not near its end),
  the domain's renewal date and registrar (RDAP), the DNS host, and http
  and www redirects to the canonical host.
- **`wf:seo`:** duplicate titles and descriptions across pages, a made-up
  path answering 200, `X-Robots-Tag: noindex` headers, and with `--live`
  a robots.txt that blocks every page.
- **webflow-launch:** `headings.md` (the H1–H6 rules); SEO plan steps for
  the heading plan and the redirect map; pre-launch, launch day, handoff
  and 30-day items use the new checks.
- **webflow-audit:** the read-only audit runs `wf:tracking`, `wf:domain`
  and `wf:redirects test` on Search Console's not-found URLs.
- Config: optional `redirects.oldUrl` and `redirects.file`.

## 0.10.0 — 2026-10-30

The template can be used from Bench, a desktop workspace for Webflow builds. Bench carries signed **template packs**, so its users never need this repo. It can also use a customized copy of this template, or a template a user brings, as long as that meets the template contract. `docs/bench.md` describes the pack format, the project record and the contract.

**For client repos:** nothing to do. `pnpm update-skills` works as before for projects outside Bench.

- **Template packs:** `pnpm pack-template` turns a version into a pack for Bench. A pack is a `tar.gz`, a manifest with its checksum and changelog notes, and an Ed25519 signature of the manifest. `--keygen` makes the signing key pair once. Packs and keys are git-ignored.
- **Template contract 1:** `.wf-template.json` now says which contract the template meets (`"contract": 1`). `node scripts/check-template.mjs <folder>` checks a template against it, and Bench runs it on templates users bring.
- **`--bench '<json>'`** on `new-project` and `update-skills` records which Bench template a project uses and at which version. A project with that record updates from Bench: `update-skills` without `--from` (or `--repo`) stops instead of pulling a version Bench doesn't know about.
- **`update-skills --from`** no longer replaces `template` (the GitHub repo) with `local`.
- **Template only:** `scripts/pack.mjs`, `scripts/check-template.mjs`, `docs/bench.md` and the `pack-template` script are removed by `new-project` and never added by `update-skills`.

## 0.9.0 — 2026-10-29

Harvested from four client builds (2026-10-26 to 10-29). Three prototype
fixes and 43 lessons, mostly on the Webflow MCP: Collection List query
writes, imported images, forms and attributes, image `srcset`, fonts,
component variants and slots.

**For client repos:** `pnpm update-skills`. No loader snippet changed. A
project with a prototype already copied from the starter can take the
fixes by hand: the §01 stand-in at the top of
`prototype/src/css/prototype.css` (with the project's ideal/min/max),
`check-drift.mjs` and `check-states.mjs`.

- **Prototype starter:** `prototype.css` has a stand-in of the repo's
  fluid scaling (`src/styles.css` §01), so prototype and staging render at
  the same scale at desktop widths (at 1440: 16px against 13.7px before).
  The prototype checklist says to set ideal/min/max in both.
  `proposed.css` says breakpoint proposals go on `:root, body`: the
  starter's Body tag modes redeclare the variables on `body`.
- **`check:drift`:** splits Webflow's unspaced shorthands
  (`var(--_a)var(--_b)`, `var(--_a).625em`); an untouched starter site
  reported 12 false differences.
- **`check:states`:** clears `localStorage` and `sessionStorage` before
  every load, so a control that removes itself (a dismissible bar) no
  longer shifts later controls onto other elements and reports missing
  pressed states.
- **Lessons (mcp):** intermittent Collection List query conflicts and the
  one-key-at-a-time rebuild; date filter value shapes; removing an Empty
  State deletes its list; images without `srcset` (late variants, stale
  props, plain Images); imported Images and blocks refusing attributes;
  forms as DOM elements; section ids after import; lists in a rich-text
  prop; `calc()` and gradients with variables; fonts through the API (the
  upload, the second host, licences); bound date formats; a plain element
  in an empty slot without a person; prop bindings; batch timeouts and
  Rich Text sample content; mode values reading back as Base; the
  `variable-` id prefix; the importer's dropped spaces, image assets and
  stray classes; variant styles through the variants tool; the style
  guide page's hidden starter content; rich-text child styles; scroll
  interactions off per breakpoint; the element builder dropping links and
  `li` text; custom properties failing a style update; CMS images copied
  from site assets.
- **Lessons (designer):** `display: contents` drops the box; Collection
  List gaps; lazy images without dimensions; empty CMS fields in component
  props; grid placement ID rules; variant styles losing to base
  breakpoints; per-instance mobile variants; a theme at one breakpoint;
  interactive content in a `pointer-events: none` layer; the canvas grid
  and nested type entries extended.
- **Lessons (css):** the body size variable as the text components' 1em,
  and the three prototype fixes above.
- **Lessons (js):** never start the LCP element from opacity 0; Finsweet
  List 2.7 markup; Webflow Dropdown accordions closing each other;
  scroll-snap rows with reordered and tall cards.

## 0.8.1 — 2026-10-27

**For client repos:** `pnpm update-skills`. No loader snippet changed.

- **`wf:a11y`** leaves out the Dev / Staging switcher (`#wfc-environment`).
  It renders on `*.webflow.io` only, never for visitors, and its faded idle
  state (65% opacity) failed `color-contrast` on every staging page, so
  every site reported one serious failure that wasn't its own.

## 0.8.0 — 2026-10-27

Harvested from a live-site optimization (a site taken from mobile 60 to 93
and desktop 86 to 96 on its home page). One loader fix, one recipe change,
one script fix and eleven lessons. Released after 0.7.2 and includes it:
coming from 0.7.1, do 0.7.2's client-repo steps too.

**For client repos:** `pnpm update-skills`. To take the loader fix,
re-paste piece 1 (head code) from `loader.html` with your `RELEASE`, and
publish; pieces 2a, 2b and 3 are unchanged. Copy the Finsweet recipe's
`finsweet.ts` into `src/modules/` if the project uses it.

- **Loader (piece 1):** on a release domain the head code writes the
  pinned stylesheet into `<head>` and re-points Embed 2a at it as the
  parser inserts it. Production no longer waits for the staging sheet on
  GitHub Pages and then swaps (closes the 2026-10-09 lesson). New test:
  first paint waits for the release sheet (delayed 1 s) and not for
  GitHub Pages (delayed 3 s); it fails on 0.7.1's loader and on a version
  that only re-points 2a, which painted before the CSS (CLS 0.17–0.31).
  If the release sheet fails (jsDelivr down or blocked), 2a goes back to
  its staging sheet, so the page stays styled as it did on 0.7.1 (new
  test). The head code uses `document.write` on purpose; Lighthouse lists
  it under Best Practices.
- **Finsweet recipe:** each attribute starts when one of its elements is
  within two screens of the viewport, or on first input, instead of at
  load (a list nest fetched seven item pages at load). `resetFinsweet()`
  cancels any still waiting, so a page transition never starts one late.
  An attribute used only inside a hidden element starts on first input
  (Known issues in the recipe).
- **`wf:baseline compare`:** compares the new screenshot's PNG height
  with the saved one, not the pre-scroll `scrollHeight` (every page that
  grows as it loads was reported as changed).
- **Lessons:** IX3 replay corrected (no `position` = 0, not append; empty
  actions skipped; default 0.5 s; hidden actions left out of the
  published chunk); bundled GSAP plugins registering on Webflow's
  `window.gsap`; lazy ScrollTrigger builds with hidden and re-rendered
  triggers; reserving space for an async form; Finsweet list nesting;
  deferring GTM (and its cost); the `0fr` grid row padding; replacing a
  font through the API (another host; don't preload it); proving a CMS
  field unused; `set_attributes` on Images (`loading` works, `sizes` and
  `crossorigin` fail); the Embed 2a lesson closed with the shipped fix.
## 0.7.2 — 2026-10-26

**For client repos:** rename the server key in the repo's and the
workspace's `.mcp.json` from `webflow` to `webflow-<slug>`, add
`- Webflow MCP server: \`webflow-<slug>\` (\`.mcp.json\`)` to `AGENTS.md` ›
Project facts, copy the **Webflow MCP connection** section into
`AGENTS.md`, and sign in once with `/mcp` (tick only that client's site).

- **One Webflow sign-in per client repo:** `pnpm new-project` names the MCP
  server `webflow-<slug>`. Claude Code keeps sign-ins per server name, so
  every client repo had shared one: signing in for one client replaced the
  other's. The token stays on the machine, never in the repo.
- **AGENTS.md:** use only the project's server, and check the site ID it
  reaches before the first write.

## 0.7.1 — 2026-10-19

A check of 0.6.0 and 0.7.0: every harvested source was confirmed committed
(or, for the unversioned prototype folders, finished and documented), and
every recipe was run in a browser against the real libraries (gsap 3.15,
lenis 1.3, @barba/core 2.10), not only type-checked.

**For client repos:** `pnpm update-skills`. Copy the `:where(button)` rule
from §02 of `src/styles.css`, and `scripts/measure-type.mjs` plus its
package script into `../prototype`, if wanted.

- **Barba recipe fix:** Barba 2.10 removes the leaving container only
  after `afterEnter`, so page modules started there bound the old page's
  elements (and its ScrollTriggers). `afterEnter` now removes it first.
  Navigation, head sync, current links, focus, `dataLayer`, teardown,
  Webflow re-init, hash and `prevent` all checked in a browser.
- **Removed:** the before/after report template added to webflow-audit in
  0.7.0. Its source was an interim draft not yet committed in the project
  it came from; the Close step is back to its 0.6.0 text.
- **Starter CSS §02:** `:where(button)` inherits `letter-spacing` and
  `word-spacing`. Text in a button no longer loses its parent's tracking.
  A Designer tag style or class still wins: zero specificity.
- **`pnpm measure:type`** (prototype): the style guide's type as rendered
  at 1440 and 390 (size, line height, tracking, weight, case, family).
  The style-guide generator now writes `data-sg-type` on each typography
  specimen; the starter's style guide is regenerated with it.

## 0.7.0 — 2026-10-19

Tier 2 and 3 of the 2026-10-19 harvest from client builds.

**For client repos:** run `pnpm update-skills` (it brings `build.mjs`,
`scripts/phosphor.mjs`, the `subset-font` devDependency and the new `wf:*`
scripts; run `pnpm install` after). No loader snippet changed. An existing
`../prototype` is a copy: take the new files from
`.claude/skills/webflow-prototype/prototype-starter/scripts/` and its
package.json scripts by hand. §04 of `src/styles.css` changed (scroll lock
on `html` only): copy that rule if the repo still locks `body`.

- **`pnpm wf:overflow`:** loads each page at 13 widths from 2560 to 360
  (`overflow.widths`). Reports sideways scroll and every element whose
  visible right edge passes the viewport, named by class chain. Skips
  clipped content, off-canvas menus and hidden elements; `--why` lists
  what was skipped, `overflow.ignore` adds selectors. Clean on two client
  sites at all widths.
- **`tests/loader.check.mjs`:** the loader pieces run in `node:vm` with no
  browser: host detection, blocked storage, missing config, RELEASE null
  or set, preconnect origin, fallbacks. Part of `pnpm test`.
- **`pnpm phosphor --subset`:** keeps only the icons used (`src/**`,
  `phosphor.icons`, `--icons`, or the published pages with
  `--from <url>`). The font is cut to those glyphs with `subset-font`
  (hundreds of bytes instead of ~150 KB) and inlined as a data URL. Names
  that aren't icons are reported. The full font stays the default; a new
  icon needs a re-run.
- **`build.mjs`:**
  - accepts `{ in, out }` entry points (the dev log no longer breaks);
  - defines `__WFC_VERSION__` from `package.json`;
  - writes `dist/version.json` (a content `hash`, and the version when
    `package.json` has one; `--stamp` adds `commit` and `built`).
- **Prototype:**
  - `pnpm css:published` builds the CSS and a stand-in snapshot from a
    site's published CSS when there is no connector (GET only, per-page CSS
    merged), and lists what it can't recover;
  - `pnpm screens` takes screenshots at the check widths and reports
    overflow and errors from 2560 to 360;
  - `pnpm check:states` checks keyboard focus, the mouse focus ring and the
    pressed state of every control, with no selectors to list;
  - `check-drift` shares the published-CSS parser;
  - `check:style-guide` fails when a combo doesn't sit on one element.
- **Recipes:**
  - `barba`: page-transition skeleton. Syncs head and current links,
    re-inits Turnstile and Webflow, announces the title and moves focus,
    sends a GTM page view, and tears modules down per page with
    `ScrollTrigger.sort()`.
  - `smooth-scroll`: one shared GSAP + Lenis setup. Off under reduced
    motion, handles nested scrollers, and passes the instance rather than
    reading `window.lenis`.
  - `modal`: portal, inert, focus trap, `#hash` openers, scroll lock on
    `html` only.
  - `snippets`: count-up, marquee, FAQ, CMS tabs, dropdown close,
    resize-reload, page-loader backstop, IX3 fallback.

  All are linked from webflow-build SKILL.md.
- **conventions.md:**
  - §16 Motion and Webflow interactions: CSS first, then a module; never
    hide first-screen content waiting for JS; the IX3 fallback; the
    page-loader failsafe.
  - §17: an optional split stylesheet.
- **Starter CSS:** the loading scroll lock is on `html` only. A locked
  `body` became the scroll container and un-stuck sticky headers.
- **Handoff and docs:**
  - new `docs/handoff/REVIEW.md` and `SEO-PLAN.md`;
  - an SEO plan section in webflow-launch;
  - the `data-manual-todo` marker for manual steps;
  - a looping background video section in `media.md`;
  - a plain-language before/after report template in webflow-audit
    (removed again in 0.7.1: its source was an interim draft).
- **`wf:perf`:** extra Chrome flags from `WF_PERF_CHROME_FLAGS`.
- **AGENTS.md:** `rename_variable` works; a create can come back suffixed.
- **Lessons:** 15 new entries and 7 updated ones from seven more client
  builds. Topics include:
  - WHTML imports: conditional visibility, section ids, new-tab links;
  - links and nested link styles in CMS rich text;
  - template JSON-LD;
  - component variant classes;
  - capped bleeds;
  - Finsweet List counts and filters;
  - scroll locks on `html` only;
  - consent managers blocking the bundle;
  - HubSpot CAPTCHA forms;
  - WebGL before first paint;
  - local Lighthouse network flags.

## 0.6.0 — 2026-10-19

Harvested from five client builds and the org's other repos.

**Manual step for client repos, once:** run `pnpm update-skills`, then
re-paste all three loader snippets (head code, Embed 2b, footer code) into
Webflow and publish. Embed 2a is unchanged. The new starter modules and
recipes are not copied by `update-skills`: copy `src/modules/aria-roles.ts`,
`placeholders.ts` and `unique-form-ids.ts` if the site needs them.

- **Loader.** On staging, 2b keeps the stylesheet 2a already fetched and
  swaps in a cache-busted copy only after `load`. The second,
  render-blocking request before first paint is gone; CLS on staging
  went from ~0.18 to 0.005 on the site it came from. The footer loader
  re-points the sheet only when the bundle comes from another origin.
  The head code preconnects to the bundle's own origin instead of a fixed
  jsDelivr pair. It also treats `*.canvas.webflow.com` (the Designer's
  custom-code preview) as staging. New tests in
  `environment-switcher.spec.mjs`.
- **`pnpm wf:seo`:** checks every page in the sitemap (or crawled from
  `pages`), on staging or `--live`. Fails on:
  - a missing title, meta description or OG tag;
  - not exactly one H1;
  - JSON-LD that doesn't parse or contains an HTML entity (`&#39;`);
  - with `--canonical`, a missing canonical.

  Indexable pages only; it tells an empty tag (a blank CMS field) from a
  missing one. Lists noindex pages; with `--live` they fail unless
  `seo.noindexOk` allows them, and so does a noindex page listed in
  `sitemap.xml`.
- **`pnpm wf:install`:** compares the snippets Webflow publishes with
  `loader.html`, ignoring `RELEASE` and the org and repo. Fails on drift, a
  jsDelivr URL pinned to a version other than `RELEASE`, a
  second viewport meta, duplicate Finsweet Attributes tags, or any request
  to localhost.
- **`pnpm wf:parity`** and a "Migrating a live site" section in
  webflow-build: renders each page as published and again with the old
  custom-code assets (`parity.oldAssets`) served from `dist/`, then
  compares every element's computed style and box at each width. Reach
  parity first, improve after. Adds a "Migration parity" gate in
  `checklists.md`.
- **Starter modules:**
  - `aria-roles` (`data-aria-role`);
  - `placeholders` (`data-placeholder`);
  - `unique-form-ids` (radios and checkboxes in a CMS list publish the same
    id; labels' `for` follows).

  The conventions already described them, but the template didn't ship
  them. Tested in `tests/modules.spec.mjs`.
- **Video recipe (`recipes/video/`):** autoplay video that loads late,
  plays only on screen, honours reduced motion and the visitor's pause,
  and retries on the first tap after a refused autoplay. Also an optional
  failed state, a WCAG 2.2.2 `data-video-toggle` button, and CSS that
  hides Safari's Low Power Mode play glyph.
- **Anchor-scroll recipe (`recipes/anchor-scroll/`):** replaces
  webflow.js's `click.wf-scroll` so in-page links clear sticky and fixed
  bars, with an optional Lenis instance.
- **Prototype port per project:** `pnpm new-project` picks a port from the
  slug (5200–5999) and writes it to `prototypeUrl` and the prototype's
  `dev` script, which now uses `--strictPort`. Two clients' prototypes no
  longer collide on 5173, and a busy port can't move silently.
- **Lessons:** 33 new entries and 4 corrected ones. Topics include:
  - Barba forms and head tags after a page change;
  - pin order;
  - `window.lenis`;
  - iOS Low Power Mode video;
  - CMS list and template limits through the API;
  - page SEO tokens;
  - bulk CSV import;
  - variable modes and inherited text colour;
  - duplicate ids;
  - the two loader fixes above.

  `figma.md` covers video fills and clipped layer screenshots.

## 0.5.1 — 2026-10-16

- **Licensed MIT No Attribution (`LICENSE`).** Anyone may use, change,
  share and sell the template, for client work or anything else, with no
  attribution required. The licence covers every earlier version too.
- **`THIRD-PARTY-NOTICES.md`:** the ISC notice of Finsweet's
  developer-starter, which the template began from, and where the Phosphor
  (MIT) and Geist (OFL) licences are. Keep it in every repo made from the
  template; `pnpm update-skills` adds it to repos that lack it (on the run
  after the script has updated itself).
- `pnpm new-project` removes `LICENSE` from a client repo and sets its
  `package.json` licence to `UNLICENSED`, so the client's own code is not
  released under MIT-0.
- `CONTRIBUTING.md` and the pull request template: contributions are
  accepted under the same licence.

## 0.5.0 — 2026-10-13

**Manual step for client repos, once:** replace `scripts/update-skills.mjs`
with this version (copy it from the template), then run
`pnpm update-skills`. From then on the script updates itself.

- **`pnpm update-skills` brings the tooling too.** Besides the skills it
  now replaces the template's own files (`build.mjs`,
  `scripts/update-skills.mjs`, `scripts/phosphor.mjs`,
  `scripts/check-repo.mjs`), adds the package scripts and devDependencies
  a repo lacks, and seeds the icon font (`src/phosphor.css`,
  `src/phosphor/`, the import in `src/styles.css`) when it is missing.
  It lists every change first; `--skills-only` keeps the old behaviour;
  `--from <folder>` reads a local copy of the template. The Phosphor
  parts of 0.4.0 no longer need copying by hand.
- **`pnpm check:drift`** (prototype): compares the snapshot with the
  stylesheet the staging site publishes and lists variables and classes
  that exist on one side only and every value that differs, per
  breakpoint, state and mode. Taking the snapshot is still done through
  the connector; this is what tells you it is right and when it has gone
  stale. Its first run found a stale class in the starter's own snapshot.
- **`pnpm fig <file.fig>`** (prototype): reads a saved Figma file when
  there is no connector: pages, frames, layers, auto layout, text, fonts,
  colours, images (`webflow-prototype` › figma.md).
- **Starter site:** status colours get an `On Dark` twin and the Dark
  mode of `Status/*` points at it (the base colours were 3.4–3.8:1 on the
  dark background); the utility set is filled in (Weight Regular and
  Bold, Leading Snug and Normal, Tracking Tight, Text Accent, Center and
  Balance); Form Input is documented as the one class for inputs, selects
  and textareas, with the combo Is Textarea; C | Video takes an optional
  WebM source (props WebM and Has WebM).
- Style guide generator: a specimen name may contain a pipe
  (`name=C | Button` was read as "C").

## 0.4.5 — 2026-10-13

No manual step for client repos.

- One icon component: **Icon** (the colour layer, the one to insert) wraps
  **Icon Size** (was Icon). Color variants gain Success, Warning and Error.
- New variables: `Colors` › `Status/Success`, `Warning`, `Error` and the
  semantic `Status/*` roles that point at them. Starter site, snapshot,
  specimens and docs updated.

## 0.4.4 — 2026-10-13

No manual step for client repos.

- Icon sizes are named by pixel size at 16px text (12px, 16px, 20px, 24px,
  32px, 48px, 64px) and valued in em, replacing Small … XXL.
- New **Icon Color** component: wraps Icon with Inherit, Primary,
  Secondary and Accent variants bound to the semantic text colours.
  Starter site, snapshot, specimens and docs updated.

## 0.4.3 — 2026-10-13

No manual step for client repos.

- Icon alignment: Webflow publishes the space inside the icon glyph as a
  non-breaking space, which shifted the glyph when its box centred its
  content. Icon Glyph now aligns to flex-start (starter site, snapshot,
  specimens); the recipe, canvas hygiene and a lesson explain why.

## 0.4.2 — 2026-10-13

No manual step for client repos.

- Finsweet recipe: `searchable-select.md`, a searchable select on a
  Webflow Dropdown with Combo Box. Element by element structure, the same
  as prototype markup, the Designer values that cancel Webflow's form and
  dropdown defaults, how it behaves (sorted by value, drives List Sort)
  and what to check. It is a recipe, not a starter component.

## 0.4.1 — 2026-10-13

No manual step for client repos.

- The Icon glyph holds a single space as its text, as Phosphor's own
  Webflow component does, so the Designer canvas doesn't show it as an
  empty element. Canvas hygiene, the Phosphor recipe and the prototype
  specimens say so.

## 0.4.0 — 2026-10-13

No manual step for client repos (`pnpm update-skills` brings the recipe
and the lessons). A client repo that wants the icon font copies
`scripts/phosphor.mjs`, the `phosphor` script, the `loader` and
`assetNames` lines of `build.mjs` and the `@import` at the top of
`src/styles.css`, then runs `pnpm phosphor`.

- **Phosphor Icons in the bundle.** `styles.css` ships the regular weight
  as an icon font (about 75 KB of CSS before compression, plus one 144 KB
  font that loads only where an icon shows). `pnpm phosphor regular bold`
  picks the weights per site, `pnpm phosphor none` removes it. Nothing is
  installed: the script downloads the pinned version's two files per
  weight. Recipe: `webflow-build/recipes/phosphor/`.
- **Control components on the starter site** (`starter-site.md` §D2):
  Icon (a 1em glyph box with size variants), C | Button as four
  single-class layers (Button › Button Color › Button Size › Button
  Content) with icon before or after the label, C | Icon Button, C | Video
  and Section Head. The old Button class is now the plain outer wrapper;
  its Is Secondary combo is the Secondary variant of Button Color. Forms
  get Form Field and Form Input classes with focus states.
- The prototype starter mirrors them: snapshot, generated CSS, style guide
  specimens (a Components section), and the pinned Phosphor stylesheet as a
  prototype-only stand-in. `wf:preflight` knows the icon font's classes.
- Conventions §10: start from the starter's components; searchable
  selects, accordions, sliders and lightboxes are built when needed.
- Two lessons: building nested components through the MCP; `set_text` on
  imported blocks and remove-then-set in one style update.

## 0.3.2 — 2026-10-13

No manual step for client repos.

- The Current state of a class can be written through the WHTML importer
  (`.class.w--current` in its `css`), on a new class only; the style
  guide skill and a lesson say how. The starter's Sg Sidebar Link has it.
- Starter site SEO settings are written down (`starter-site.md` §G):
  subdomain indexing off, auto-generated sitemap on. Excluding the design
  pages from the sitemap needs a site plan; `webflow-launch` checks it
  before launch.

## 0.3.1 — 2026-10-13

No manual step for client repos. Changes that came out of building the
style guide on the starter Webflow site.

- **Style guide layout:** no monospace font (every label uses the site's
  font; a system monospace brings its own slashed zero); the theme frame
  has no maximum height, so a section shows with its full padding; colour
  dots in tables are a wrapper (**Sg Dot**) around a swatch, not a
  three-class combo; the Forms section is anchored as `form-elements`
  (Webflow refuses `forms` as an element id; items still use
  `section=forms`).
- **Two h1s are allowed on the style guide** (it is `noindex`): the
  Typography section shows a real h1 for the All H1 Headings tag style, and
  specimens keep their h1.
- **Type scale:** every weight from `Weight/Thin` (100) to
  `Weight/Black` (900) is a variable, in order. No new classes; roles
  still use Regular, Medium and Bold.
- **Starter Webflow site** (done, `starter-site.md` §A, §E, §F): Geist
  uploaded as a custom font with `ss03` and `ss08` on the Body style;
  the weights; the style guide page in the fixed layout with all Sg
  classes and variable combos; a media page shell; and the Layout modes
  set on Body at each breakpoint (they were missing, so layout values
  never changed with the breakpoint).
- Four new lessons in `lessons/mcp.md`: importing with `css` creates
  classes; `id="forms"` is dropped; reordering variables by swapping
  slots; a collection's modes do nothing until a style sets them.

## 0.3.0 — 2026-10-13

The workflow is now one skill per phase, with the style guide first, new
gates and five new checks.

**For a client repo already in use** (two steps by hand, once; a repo
created from this version needs neither):

1. Copy `scripts/update-skills.mjs` from the template, then run
   `pnpm update-skills`. The new script also adds the new `wf:*`
   shortcuts to `package.json` and links the new skills in the workspace
   folder; the old one copies the skills only.
2. A prototype folder made before this version keeps its own copies of
   the old style guide scripts. To move it to the fixed layout, copy
   `scripts/skill.mjs`, `scripts/check-snapshot.mjs`,
   `src/modules/style-guide-nav.ts` and the `style-guide`,
   `check:style-guide` and `check:snapshot` scripts in `package.json`
   from the prototype starter, then move what was in
   `design/style-guide/components.html` into items or page blocks.

Skills:

- **`webflow-prototype` (new, split out of `webflow-build`):** project
  setup, the inputs, the localhost prototype and the handoff pack. It never
  writes to Webflow. `prototype-starter/` and `figma.md` moved into it;
  `pnpm new-project` copies the starter from there. It ends with a
  **Prototype handoff** gate and the message that starts the build session.
- **`webflow-build`** now covers the Webflow build only. The rules every
  skill shares (standing rules, wrap-up, handing work over, contributing)
  are one file, `webflow-build/rules.md`.
- **`webflow-audit` (new):** a site that is already live. Read-only audit
  (baselines with a noise floor, speed medians, accessibility, links,
  published HTML, SEO, inventory), a tracker in the client's wording, a
  rollback point, a parity release, then small batches: staging, verify,
  "what else would go live", the person types "publish", verify
  production. Also the short procedure for a one-off fix.

Order and gates:

- **Build order:** variables → tag styles → classes → CMS → repo port and
  loader → the style guide page → the media page (when a page plays a
  video) → components from real page markup → pages → style guide final
  check. In the prototype the style guide is also the first page.
- **New gates:** Prototype page done (tablet and phone, states, outline,
  keyboard, every way of arriving, pre-flight), Prototype handoff,
  Foundation done, Media done, Component done. **Before the prototype**
  gains the component plan and the video list; **Build handoff** gains the
  style guide final check and the speed numbers.
- **Media page** (`webflow-build/media.md`): `/design/media`, where a
  person uploads each video as a Background Video so Webflow converts and
  hosts it; the real pages play the hosted files through the Video
  component.
- **Rules:** publishing is split (new build: staging is fine; live site: a
  publish is site-wide, wait for the word "publish"); after every Webflow
  write batch say "reload the Designer" and what is not published; scripts
  live in the repo; the wrap-up report has a fixed short shape.
- `docs/handoff/MANUAL-TODO.md` opens with the seven kinds of step to
  expect, so they are found at the start and not at the end.

Checks (`pnpm wf:*`, in `webflow-build/scripts/`):

- `wf:preflight`: reads the prototype's markup and reports what the
  importer or the publisher will change, as FIX (change the markup now) or
  PLAN (a known extra build step). `--strict` gates the handoff.
- `wf:styles`: sorts every declaration of the new classes into what the
  connector can create, what a person sets by hand in the Designer, and
  what goes to repo CSS, in creation order. It replaces a converter that
  was written in a session's scratch folder on an earlier build and lost.
- `wf:html`: the published page against what the build expects: default
  field names, links standing in for buttons, a variant whose class is on
  no element, classes no stylesheet defines, script hooks the prototype has
  and the published page lost.
- `wf:perf`: Lighthouse as the median of several runs, mobile and
  desktop, with the range (Lighthouse is fetched by npx, not a dependency).
- `pnpm check:snapshot` (prototype): the hand-written snapshot is
  consistent (every alias and binding resolves, modes exist) and the
  generated CSS matches it.
- `pnpm update-skills` also adds new `wf:*` shortcuts to `package.json`
  and links new skills in the workspace.
- Prototype starter: the nav partial is a plain placeholder (its made-up
  classes had no CSS), so a new project passes the pre-flight.

Not in this version: an automatic export of the Webflow snapshot (it is
still written from the connector's output; `check:snapshot` checks it),
and reading a `.fig` file without the Figma connector.

Style guide:

- New skill `webflow-style-guide`: the style guide page has one layout on
  every site. A sticky sidebar lists the sections; each section is a list of
  rows (name, class and note on the left, the live specimen on the right).
  Eleven sections in a fixed order (`scripts/sections.mjs`); a section with
  no content is left out, nothing can be added. The page's own layout is the
  skill's `sg.css` (Sg classes only, no project class in the frame).
- The generator and the check moved from the prototype starter into the
  skill (`scripts/gen-style-guide.mjs`, `check-style-guide.mjs`), so
  `pnpm update-skills` updates them for every project. The prototype runs
  them through `scripts/skill.mjs`.
- Specimens replace the hand-written `components.html`: items in
  `design/style-guide/items/*.html`, or `<!-- sg:start … -->` blocks taken
  from the real pages, which stay in step with them. Specimens lose their
  ids and script hooks and are `inert`. Page sections show at half size.
- Colour and radius swatches use one generated combo per variable instead
  of inline styles, so the prototype page and the Webflow page are built
  the same way (the importer turned each inline style into a junk combo).
- `pnpm check:style-guide` also fails on an unknown or out-of-order
  section, a sidebar that doesn't match the sections, a section without
  rows, more than one h1, or an inline style.
- The style guide is the first page built, in the prototype and in Webflow;
  every later class or component adds its row in the same piece of work.
  `webflow-build/style-guide.md` is removed; `conventions.md` §12,
  `starter-site.md` §E and the prototype starter README point at the skill.
- The style guide follows whatever variables a site has: the template's
  collections, names and values are a standard, not a limit
  (`conventions.md` §4, `starter-site.md` §A). Collections named
  differently are mapped in `design/style-guide/config.json`; collections
  the generator doesn't know are shown as tables. The Typography section
  also shows the native tag styles (headings, paragraphs, links).
- The layout is written for someone new to the site: Overview explains how
  to use the page (four cards), then shows counts, fonts, variable
  collections and breakpoints; every section opens with its number, title
  and one line on what it is for; specimens sit on a panel, class names
  read as code, a row's name stays in view beside a long table, and each
  spacing variable has a bar of its size (one more generated combo family,
  Sg Bar + Is …).
- Default font: **Geist** (`Typography Scale` › `Family/Base`), with
  `font-feature-settings: "ss03" on, "ss08" on` on the Body
  tag style. The font is the official variable file, shipped in the
  prototype starter's `public/fonts/` with its licence and uploaded to
  Webflow as a custom font: Google Fonts' build of Geist has no stylistic
  sets. A project with its own typeface replaces it. This also fixes the starter
  snapshot, whose `Family/Base` held a whole font stack: a font variable
  holds one family name, so the generated CSS quoted the stack as a single
  (invalid) family and pages fell back to a serif. **The starter Webflow
  site still needs the same change** (upload Geist in Site settings › Fonts,
  set `Family/Base` and the Body style's font features), and the style guide frame (`starter-site.md` §E).
- Prototype starter: default button and form specimens, and
  `style-guide-nav.ts` (the sidebar's current-section highlight; Webflow
  does this with the link's Current state).

## 0.2.0 — 2026-10-09

Client repos must re-paste loader pieces 2b and 3 (footer code) into
Webflow and publish to get the stylesheet swap fix; nothing else needs a
manual step.

- Loader: piece 2b swaps the stylesheet without an unstyled gap
  (`WFC.setCSS`: the target loads next to the current sheet, the old one
  goes on load and stays on error, the id moves at once, an unchanged URL
  is a no-op); piece 3 uses it, with a plain-href fallback. Assigning a
  new href caused a full-page layout shift (desktop CLS 0.2–0.5, back to
  ~0.001). New `tests/css-swap.spec.mjs`.
- `AGENTS.md` › Snippets are not versioned and README › Release:
  `loader.html` matches what is installed except `RELEASE`, which stays
  `null` in the repo. `AGENTS.md` › Webflow MCP limits: the WHTML importer
  turns `style` attributes into `inline-div-N` combos.
- Prototype starter: `gen-webflow-css.mjs` emits the `large`/`xl`/`xxl`
  (min-width) breakpoints and `.w--current` / `.w--redirected-*` states;
  `gen-style-guide.mjs` fixes (`.sg-grid` stretch, `.sg-tile` max-height,
  `.sg-bar` max-width, `Radius/` group in the Radius section, `nameOf` on
  `---` slugs); `prototype.css` element stand-ins in `:where()` so a
  site's real tag styles win.
- Lessons: loader/release (stylesheet swap CLS, RELEASE stays null, the
  render-blocking staging link in Embed 2a — open, with a proposed fix,
  parity checks vs Lighthouse CLS, Lighthouse and reduced motion); mcp
  (`inline-div-N` combos, API uploads stuck at size 0, CMS image URL
  re-hosting, box-shadow with a variable); designer (image Load setting
  and preload); css (the two prototype starter fixes).
- Lessons from adopting the template on a live site: mcp (asset upload
  without a public URL, `set_attributes` on Image elements, `publish_site`
  domain ids and rate limit), designer (CMS bindings in JSON-LD, phone hero
  video framing), css (measure preloads), js (moving off IX3, Finsweet
  outside index.js). Merged with the loader entries above: one entry for
  the Embed 2a staging link (render-blocking and a second download), one
  for RELEASE in the repo.
- `style-guide.md`: swatches are built with one combo per colour role;
  never import `style=""` markup (it becomes `inline-div-N` combos).

## 0.1.0 — 2026-10-08 (not tagged)

- Toolchain: esbuild bundle and stylesheet, module manifest with `run()`,
  three-snippet loader with a single `RELEASE`, environment switcher,
  Playwright checks, staging workflow with the `dist/` check.
- `pnpm new-project` fills a new repo in; `pnpm update-skills` updates its
  skills from the template.
- `docs/handoff/`: HANDOFF, MANUAL-TODO and BUILD-NOTES templates.
- Skills: `webflow-build` (workflow, checklists, conventions, lessons by
  area, prototype starter with a style-guide generator, `pnpm wf:*`
  checks including accessibility, links and visual baselines) and
  `webflow-launch`.
- `CONTRIBUTING.md`, pull request and issue templates; `pnpm harvest`
  collects lessons from client repos.
- Fluid scaling (Osmo Scaling System) on by default in `src/styles.css` §01.
- `recipes/finsweet/`: Finsweet Attributes as a bundled module, never a
  Webflow script tag.
- Project start: `pnpm new-project` sets up the workspace around the repo
  (`CLAUDE.md` importing the agent rules and handoff, `.mcp.json`, skill
  links, `prototype/`, `Assets/`; `--no-workspace` skips it) and lists the
  person's steps in order. README › Starting a project gives the one
  kickoff message.
- `webflow-build`: `figma.md` (designs from a Figma link through the Figma
  connector, a frame per breakpoint), `starter-site.md` (the starter
  Webflow site projects duplicate), Project setup from the Webflow site
  name, a **Before the prototype** gate in `checklists.md`, and a Working
  rhythm section (one page per session, a go-ahead per Webflow batch).
  MCP lessons from building the starter site (rate limits, breakpoint
  modes, slots, stale snapshots). The prototype starter ships with the
  starter site's snapshot (`breakpointModes` added to the format).
- `style-guide.md`: how to make a project's style guide page (prototype
  first). The starter site ships without one, only a page that keeps the
  reserved Label and Form classes alive.
