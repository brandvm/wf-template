# Lessons from earlier builds

Things that cost time on earlier client builds, with the fix for each.
Read the file for the area you are about to work in; you don't need all
of them every session.

| File | Covers | Entries |
| --- | --- | --- |
| [mcp.md](mcp.md) | Webflow MCP and API: What the Webflow MCP tools (element and WHTML builders, styles, variables, components, CMS) do differently from what you would expect, and the workaround for each. | 130 |
| [designer.md](designer.md) | Designer and canvas: How the Designer, the canvas and publishing behave: combos, components, tag styles, forms, grids, empty elements. Ends with rules for images and video from Modern Web Guidance. | 70 |
| [css.md](css.md) | Repo CSS: Repo CSS against the Designer: cascade, focus, fixed children, overflow, pinned sections. Ends with CSS rules from Modern Web Guidance. | 42 |
| [js.md](js.md) | JavaScript modules: Modules, GSAP, Lenis, Barba, Finsweet and Webflow's own scripts. Ends with JS rules from Modern Web Guidance. | 65 |
| [loader-release-ci.md](loader-release-ci.md) | Loader, release and CI: The three snippets, releases with jsDelivr tags, and the CI checks. | 35 |

Webflow's own default stylesheet, what any unset property falls back
to, is in [../reference/](../reference/README.md).

## Titles

**Webflow MCP and API** ([mcp.md](mcp.md))

- Sitemap indexing off adds noindex; the sitemap API publishes drafts
- Collection List conflicts: drafts, write order and the Designer route
- Webflow Form Blocks through the importer: names, ids, buttons and placeholders
- Importing buttons and form controls: `<i data-wftag>` stand-ins
- Webflow rewrites an Image's `sizes`; a DOM `<img>` keeps its own
- A desktop app session didn't load the repo's Webflow MCP server
- CMS field groups can be written through the API
- A phone link set to "tel:…" publishes as `tel:835:…`
- A publish from an old Designer tab left API style changes off staging
- Radios and checkboxes built through the MCP: native style, a lagging name, a label that won't go
- Page folders and duplicated pages through the API
- Tabs fade durations aren't in the data API
- Building a page in a slot: placeholders first, then builder elements
- Refresh the Webflow snapshot after every variables batch
- A CMS Image field can't bind to a text prop (video poster)
- CMS drafts stay live; unpublishing needs references cleared
- Redirects and robots.txt have no API below Enterprise
- A Block can't become a heading; build a DOM heading with DOM spans
- Form and field names set through the API never publish
- IX2 is invisible to the MCP; `data-w-id` is not an attribute
- Breakpoint auto-modes: link them in the Designer, never through the API
- The style API rejects `-webkit-box-orient` and drops `-webkit-line-clamp`
- The Body element takes no class through the API; imported images publish lazy
- Rich-text images publish eager; `loading="lazy"` written through the CMS API is kept
- Collection List query writes: intermittent conflicts, one key at a time
- Collection List date filters: the value shape, and a filter and a sort refuse each other
- Removing a Collection List's Empty State deletes the whole list
- Images without srcset: late variants, stale props and plain Images
- WHTML-imported Images and blocks refuse attributes; build them instead
- Imported form controls: build forms as DOM elements
- Section ids refused after import; import the id instead
- A list inside a component's rich-text prop can't get text through the API
- calc() with variables: one computed variable with a value per mode
- Gradients with variables: literal colours, and check every variant
- Fonts through the API: the upload, the second host, and the licence
- Bound CMS dates have one format; links to the current item are Designer-only
- A plain element in an empty slot without a person
- Component prop bindings: what binds where
- Large element batches time out half-applied; a new Rich Text has sample content
- A breakpoint mode without its own value reads back as Base's
- Style variable ids need their `variable-` prefix
- The WHTML importer drops a plain space between inline elements
- WHTML importer: images, icon classes and variant classes
- Component variant styles work through the variants tool
- The style guide page holds the starter's page inside its slot
- Rich text child styles through the MCP
- Turn a scroll interaction off at one breakpoint through the MCP
- The element builder silently drops a link and `li` text
- The style API refuses custom properties and fails the whole update
- All client repos shared one Webflow MCP sign-in
- Replacing a font through the API moves it to another host
- The MCP can't prove a CMS field is unused
- Upload a local file as an asset without a public URL
- `set_attributes` on Image elements: `loading` works, `crossorigin` and `sizes` fail
- `publish_site` wants custom domain IDs, and counts toward the 1/min limit
- Only one collection can take breakpoint auto-modes
- Style MCP rejects variables on row-gap / column-gap
- "Label" is a reserved class name
- Tag styles other than body are unreachable by MCP
- `mode_id: "base"` fails on variable updates
- Style values containing `var()` collapse to one variable
- "Form" is a reserved class name; outline-width takes no variable
- WHTML importer: classes, forms, images and limits
- Component props: what the MCP can and can't wire
- WHTML importer turns `<button>` into a link
- Sitemap indexing API is plan-gated
- Element builder: rejected actions can still leave an element
- TextBlock builder makes an uneditable Block; WHTML drops fs-* attributes
- CMS API: Number fields are integers; new collections need a site publish
- WHTML drops the whole class list if one class is missing
- Nested button components: what the MCP can't do
- `remove_style` only sees usages on the page in context
- Importer drops <img> attributes; Webflow drops valueless video booleans
- API gaps met building a home page
- Line breaks in headings drop the word space
- Variable writes hit a rate limit; breakpoint auto-modes work on a fresh collection
- Breakpoint variable modes don't read back; tag styles need the right site
- Filled slots read back empty
- Slots: the MCP can work beside a plain element, never start one
- Element snapshots can show stale styles
- WHTML importer turns inline styles into `inline-div-N` combos
- API-uploaded assets stay size 0 and don't render in components
- CMS image fields re-host an image from a public URL
- A box-shadow with a variable can't be set through the API
- WHTML import with `css` creates the classes too
- The importer drops section ids and new-tab targets; an element without an id can't be a link target
- No reorder for variables: swap names and values instead
- A collection's modes do nothing until a style sets them
- The Current state can be written, but only on a new class
- Sitemap exclusion is plan-gated; site SEO settings have no API
- Building nested components through the MCP: what works
- `set_text` fails on imported blocks; a property can't be removed and set in one update
- Element builder: a DOM element's attributes can't be set at creation; `query_elements` style and text filters find nothing
- Variant overrides on a combo element never apply
- CMS template: list sources, item roles and bound line breaks
- Restructuring a component copy: List Items and prop ids
- CMS images over 4 MB are dropped silently; updates need name and slug
- Month-only CMS dates display a month early
- Page SEO through the API: what sticks and where
- Unlinked instances lose conditional classes; link `rel` doesn't publish
- Three "manual" steps the API can do after all
- Collection List writes fail inside a slot or a component
- A section containing a Collection List can't become a component
- An imported combo can publish as a bare class
- Keep a CMS template off the site with its toggle, not with draft
- Bulk rich-text content: the Designer's CSV import, not the API
- Nested Collection Lists: Show defaults to 5, and the source shape
- Custom form messages: build inside the component, keep display off the class
- Imported divs reject conditional visibility; a Collection List can't sit in a Link Block
- A variable create can come back suffixed; `rename_variable` works
- Links in CMS copy: RichText companion fields; nested link styles are Designer-only

**Designer and canvas** ([designer.md](designer.md))

- Icons rebuilt as SVG instead of the Icon component
- Typing right after inserting an element goes to keyboard shortcuts
- Conditional visibility can match the CMS item itself
- The style guide generator ignores specimens inside included partials
- Changing one semantic colour: add a primitive, don't edit a shared one
- A `target` attribute on a component's root link opens every instance in a new tab
- Renaming a page or CMS slug breaks typed links
- A class that sets `display` beats the `hidden` attribute
- Clicking a row in the Components panel inserts an instance
- A component used on the 404 page can't hold a Collection List
- Copy and paste between pages: switch pages in the Designer, never reload
- Nested `sg:start` markers cut a style guide specimen short
- A Grid element publishes Webflow's 2×2 template when the class sets none
- Style guide specimens can't show hover or focus
- A style guide row that wraps a whole section squeezes the component
- Style guide rows empty or floating for fixed, absolute and desktop-hidden classes
- `display: contents` drops the box's own styling
- A Collection List inside a flex or grid wrapper loses the wrapper's gap
- A lazy image with no width/height takes no space until it loads
- Empty CMS fields: bound elements are marked, component props aren't
- A grid child's placement is an ID rule that beats class `order`
- Component variant styles lose to the base class's breakpoint rules
- A mobile-only difference in one instance of a shared variant
- Switching a section's theme at one breakpoint
- Interactive content in a `pointer-events: none` fixed layer
- CMS text bindings inside JSON-LD can break the schema
- Phone hero video: serve what `object-fit: cover` actually shows
- A two-class combo can't be edited from a three-class element
- Gradient layers have no size/tile in the Designer
- Webflow form and dropdown defaults leak through our classes
- Webflow rewrites roles and drops attributes on publish
- Native `<button type="submit">` in Webflow forms
- Inter Variable narrows large type (optical size)
- Designer canvas draws a templateless grid as 2×2
- Canvas `.wf-empty`: empty elements show as 75px boxes or vanish
- Split text in Webflow Spans flattens when edited
- Conditional classes are typed slugs, not linked styles
- em spacing moved from a button to its wrapper changes size
- Removing a rule locally does not remove it on the canvas
- An Embed with a script hides its stylesheet link on the canvas
- Image Load (lazy/eager) is per instance; preload doesn't fix render delay
- A space as an element's only text publishes as `&nbsp;` and shifts an icon
- Webflow writes stale size attributes on `<canvas>`
- A variable mode on a class doesn't recolour inherited text
- Duplicate ids in CMS lists and component instances
- Typography classes nest in em
- A Link Block's `max-width: 100%` caps a negative-margin bleed
- A variant's class is compound per element; a border with no colour fades from currentColor
- Empty slots take cut and paste; date formats and "exclude current item" in the Designer
- A capped bleed sticks to the left on wide screens; Finsweet's filtered count is `results-count`
- An IX3 entrance's hidden start state has no fallback
- A page loader with no exit except a Webflow interaction

**Repo CSS** ([css.md](css.md))

- A sticky child inside an overflow: hidden layer never sticks
- A page class loses to `.section.is-hero` (two classes)
- Pinned stages break on screen shapes the width checks never try
- Rich-text margin trims flatten designed embeds
- Embed markup collides with the site's own class names
- A decorative image behind a canvas became the LCP and a flicker
- Backdrop blur on a moving element stutters
- A later stylesheet's base rule beats an earlier breakpoint rule
- Inside an embedded form's iframe, breakpoints read the iframe's width
- Double, missing and clipped focus rings on wrapped controls
- `mix-blend-mode` stops blending inside S Wrapper
- Font fallback metrics: calibrate `size-adjust` on the site's own text
- Figma sizes come out small on classes with their own type size
- Library CSS in new-classes.css fails the style guide check
- The template's base CSS would restyle a live site during a migration
- Webflow's body size variable is the text components' 1em
- Prototype breakpoint proposals on `:root` lose to the Body tag's modes
- The prototype had no fluid scaling
- check:drift read Webflow's unspaced shorthands as drift
- check:states reported a pressed state missing after a control removed itself
- A `0fr` grid row still holds its item's padding
- Measure preloads; font preloads can make it worse
- Horizontal scrollers drag vertically
- Template focus rule overrides Designer focus states on inputs
- backdrop-filter traps fixed children (floating nav)
- Element resets in §02 beat Designer tag styles
- Neutralizers in §03 override Designer styles
- Root font-size scale drifts from Designer tokens
- Renaming a Webflow variable silently breaks repo CSS
- Prototype generators lose large breakpoints and `.w--` states
- Prototype stand-ins override an existing site's tag styles
- `<button>` drops the inherited letter-spacing
- A script-hidden overlay blocks the Designer canvas
- A scroll lock belongs on `html` only: locking `body` un-sticks the header
- Finsweet filters: style `.is-list-active`, and the operator is `contain`

**JavaScript modules** ([js.md](js.md))

- WebGL scores fine locally and badly on PageSpeed Insights
- Anchor links draw a focus ring around the target section
- Motion on a live site that isn't in Webflow: ask the browser
- Finsweet TOC highlights a link its scrolling box never shows
- A marquee paused for good when one set was wider than its strip
- A GSAP `scale` tween on a parallax image jitters
- A custom dropdown over a native select: what bites
- A before/after slider selects or drags the photo on press
- Finsweet "load all" skips a hidden list; Lenis keeps its boot height
- Several sliders in one wrapper all take the first one's arrows
- A screenshot of a canvas includes what sits on top of it
- Form validation must not toggle Webflow's disabled submit
- Modules must start after Webflow wires tabs and dropdowns
- SplitText with `tag: 'span'` leaves pieces inline (IX3 did not)
- A line split cuts a not-yet-split heading into several headings
- Nested Collection Lists and Finsweet's late pages
- Once the bundle starts after first paint, every layout a module sets is a visible shift
- A CSS fade inside a Webflow Dropdown List never plays on open
- Closing a mobile menu played its transitions one after another
- A sideways carousel caught the page's vertical wheel under Lenis
- Never start the LCP element from opacity 0
- Finsweet List 2.7: what the markup needs on Webflow
- Webflow Dropdown accordions close each other page-wide
- Scroll-snap rows: markup order isn't screen order, and the row is as tall as its tallest card
- Bundled GSAP plugins register themselves on Webflow's `window.gsap`
- Lazy ScrollTrigger builds: hidden and re-rendered trigger elements
- Reserving space for an async form: when to let go
- Finsweet list nesting fetches every item's page at load
- Deferring GTM: what it buys and what it costs
- Barba: forms dead after a page change; stale head and current links
- Pins created out of page order are measured in the wrong place
- Barba ignores a root `custom` rule when `to` or `from` is set
- iOS Low Power Mode refuses autoplay and Safari paints a play glyph
- Testing local code in the built-in browser pane
- Moving off IX3: decode the published interactions, then replay them
- Finsweet recipe: keep it out of index.js
- Finsweet Combo Box 2.7.1 differs from its docs
- Webflow images publish with srcset; swapping src does nothing
- Arriving at /#section lands short of the section
- gsap.from() start state reverts on load: hero flickers
- Barba: first-load hooks, lost hash, missing types
- Page modules torn down per Barba page
- Anchors to pinned sections land at the end of the pin
- One throwing module leaves the page scroll-locked
- CDN `defer` scripts cannot be ordered against the bundle
- Webflow's anchor scroll ignores a sticky header
- `window.lenis` is a version marker, not the instance
- GSAP `.from()` animates to the current value: items stranded at 0
- A consent manager blocks the dynamically inserted bundle
- HubSpot forms with CAPTCHA must use the embed
- A WebGL context created before the first paint delays it

**Loader, release and CI** ([loader-release-ci.md](loader-release-ci.md))

- The prototype lived outside the repo and was never versioned
- Template tests assume the template's own state and fail in a client repo
- A GitHub Pages outage leaves staging on the old bundle
- A site duplicated from the starter runs the template's bundle
- A tag name in an HTML comment: crawlers report "Missing body"
- `wf:* --live` measures staging, not the live domain
- A staging page can't load a localhost bundle; port 3000 is shared across projects
- Lighthouse counts anything that finishes before the first paint
- The Embed editor reformats pasted loader code
- A page capture misses scripts loaded at runtime
- Staging screenshots can't isolate a batch when live is older
- Filling in REPO in loader.html breaks the browser tests
- Local Lighthouse adds a second to some hosts on some networks
- Staging fetched its stylesheet twice before first paint
- The Designer's custom-code preview isn't staging
- Swapping the stylesheet href in 2b causes a full-page layout shift
- Setting RELEASE in loader.html breaks CI
- The staging link in Embed 2a costs production a render-blocking request and a second CSS download
- A parity check on settled pages misses layout shifts
- Lighthouse and PageSpeed don't emulate prefers-reduced-motion
- Body Embed stylesheet: page paints unscaled, then jumps
- Static localhost link is requested by public visitors
- VER lives in two snippets and a placeholder 404s at launch
- The add -f dist / untrack release ritual is error-prone

## Adding a lesson

A project logs a surprise in its own `GOTCHAS.md` and tags it
`template-candidate` when it would recur on any project. Those entries are
collected into these files (see the template README › AI agents), with client
names, copy and project-only details made generic. Keep the entry format of
`GOTCHAS.md`, without the Scope line.
