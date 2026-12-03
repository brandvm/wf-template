# Lessons: Designer and canvas

How the Designer, the canvas and publishing behave: combos, components, tag styles, forms, grids, empty elements.

Harvested from client builds made from this template (`Scope:
template-candidate` entries in their `GOTCHAS.md`). Module and file names
refer to the project the lesson came from; Status is that project's.

### 2026-12-02 · Chrome does not count a full-screen picture as LCP
- Area: perf, designer
- Symptom: a hero picture painted first, but LCP waited for the headline.
- Cause: Chrome treats an image that covers the whole viewport as a
  background.
- Fix: end the picture 2px above the hero's bottom edge.
- Status: fixed in that project

### 2026-12-02 · A combo's desktop gradient beat the base class's phone gradient
- Area: designer
- Symptom: on phones a hero photo ended in a hard line: the phone gradient
  set on its shade class never showed.
- Cause: the desktop gradient had been set on a combo of two classes. A
  two-class selector beats a one-class rule, even when the one-class rule
  is in a phone breakpoint.
- Fix: set the phone gradient on the same combo. After setting or binding
  a value on a combo, check every breakpoint where the base class sets
  the same property. Stops in em let the fade end at the photo's bottom
  when the photo's height is in em.
- Status: fixed in that project

### 2026-12-02 · Filled buttons kept the light theme's colour on dark sections
- Area: designer
- Symptom: a filled button on a dark section had the light theme's fill,
  the same colour as the section, so only its label showed.
- Cause: the button's background variable (in a Button collection) is an
  alias of a Colors Semantic variable, and it was declared only on
  `:root`. It resolved there, before the dark section changes the
  semantic colours.
- Fix: add a mode to the Button collection (e.g. Primary) with the same
  aliases as the base, and set that mode on the button's class. The alias
  is then declared, and resolved, on the button itself. Any collection
  that aliases themed variables needs a mode set on the class that uses
  it, for its default look too.
- Status: fixed in that project

### 2026-12-02 · Typing calc(var(--…)) in a Designer padding field wrote 0 on all four sides
- Area: designer
- Symptom: `calc(var(--…) / 0.75)` typed into a class's right padding
  turned all four paddings into 0px, including a top value that was
  correct.
- Cause: not confirmed; the typed variable name was not accepted.
- Fix: insert variables with the picker, never by typing `var(--…)`. Read
  the class back (all sides) after every Designer edit. To restore, set
  the values through the API as plain em.
- Status: worked around

### 2026-12-02 · A drag on the Designer canvas moves elements
- Area: designer
- Symptom: browser automation dragged where the canvas scrollbar should
  be, and the page's hero moved inside a paragraph.
- Cause: the pointer was over the page, not the scrollbar. A drag there
  is an edit, and it saves at once.
- Fix: scroll the canvas with the wheel only; never drag on it. If it
  happens, undo with Cmd+Z and read the page's elements back through the
  API before publishing.
- Status: fixed in that project (same session)

### 2026-12-01 · `wf:styles` misses classes that only hold by-hand values, and motion.css
- Area: designer, mcp
- Symptom: after a class batch, four planned classes were missing from
  the published CSS, and a combo could not be created because its parent
  class was never planned.
- Cause: a class whose every value is a by-hand step (a calc with
  variables, a custom property) has no connector rule, so nothing creates
  it. `wf:styles` reads only `src/css/new-classes*.css`, so a class that
  lives in another file (motion components' `motion.css`) isn't in the
  plan.
- Fix: create by-hand-only classes empty, so the Designer steps have a
  target. Plan classes from other stylesheets as their own batch, and
  create every parent the plan marks "its parent combo is in no file".
  After each batch, compare every planned selector with the published
  CSS.
- Status: open in the template

### 2026-11-27 · An empty CMS Image binding publishes a hidden placeholder that 403s, eager on the Featured lead
- Area: perf, designer
- Symptom: an item without a cover requested a broken image (403), at
  high priority where the Image was eager.
- Cause: Webflow publishes the design-time placeholder hidden
  (`w-dyn-bind-empty`), at a URL the CDN refuses. The Image's loading
  settings still apply.
- Fix: give every item a cover, set a tiny placeholder, or make that
  Image lazy. Check other eager CMS images.
- Status: open

### 2026-11-27 · A cut-out layered over its photo shows a ghost when the two exports differ
- Area: designer (images)
- Symptom: a layered scene (photo, smoke, then a cut-out of a person on
  top so text passes behind them) showed a second outline just below the
  person's, at every width.
- Cause: the cut-out came from another copy of the photo, graded
  differently, a few pixels higher and 0.6% larger. The sizes on the page
  matched, so nothing looked wrong in the layout. Comparing colours can't
  find the offset (the grading differs everywhere); comparing edges
  inside the mask can.
- Fix: rebuild the cut-out from the photo itself: move the old alpha mask
  onto the photo's pixel grid and put the photo's own RGB under it. Then
  shrink the mask by about 4 px and feather it 1.5 px, or sky pixels in
  its soft edge show as a light rim over the layer below. Check a layered
  scene by compositing the files yourself and looking at the edges at 2×,
  not only on the page.
- Status: fixed in that project

### 2026-11-24 · A component instance takes no conditional visibility; wrap it in a div
- Area: designer, mcp
- Symptom: a card component on a CMS template had to hide when a field is
  empty. The instance's panel shows only Properties and Interactions, no
  Visibility; `set_visibility` answered "Element does not support
  setVisibility"; `data_element_builder` refused `before` the instance.
- Cause: an instance's visibility is only a visibility prop bound inside
  the component. Conditional visibility on a CMS field is set on plain
  elements.
- Fix: build a plain DivBlock `after` the instance's previous sibling,
  `move_element` the instance into it (append) and name the div for its
  job. Then in the Designer select the div (use the breadcrumb): Settings
  › Visibility › the dot › Create conditional › the field › "is set" →
  Visible, else Hidden. Items without the field publish neither the div
  nor the card.
- Status: worked around

### 2026-11-24 · Rich-text prop links in the Designer: the first confirm stores `#`
- Area: designer
- Symptom: a new link made in a rich-text prop's Edit Rich Text dialog
  read back as `href="#"` after its ✓, although the URL had been typed.
  Opening the link options (⚙) before ✓ also lost the typed URL.
- Cause: the first ✓ on a new link seems to save the link before the URL
  field's value. The toolbar also appears only after a real mouse
  selection; a DOM Range set by script brings up none.
- Fix: double-click the word (or click before it and shift+click after
  it), click the toolbar's link button, triple-click the URL field, type,
  ✓. Select the link again: if the field shows the URL, ✓ once more; if
  not, retype it. For a new tab, tick ⚙ › Open in a new tab and go back
  with ← before ✓. Read the editor's `<a>` with JS before closing the
  dialog, and the published HTML after publishing.
- Status: worked around

### 2026-11-24 · A list in a rich-text prop: paste it as HTML; Edit Rich Text greyed out after an API select
- Area: designer
- Symptom: paragraphs in a rich-text prop had to become a bulleted list.
  The Edit Rich Text dialog has no list button, and `* ` or `- ` at a
  line start stays plain text. Separately, the Edit Rich Text button was
  disabled after the instance was selected with `designer_tool ›
  select_element`.
- Cause: the dialog's editor has no list command, but its paste handler
  keeps HTML lists. The disabled button seems to be a panel state left by
  the API select.
- Fix:
  - list: select the paragraphs in the dialog and dispatch a `paste`
    ClipboardEvent whose DataTransfer holds `text/html` =
    `<ul><li>…</li></ul>`. The list goes in but the old paragraphs stay:
    select them again and press Backspace twice (the second removes the
    empty paragraph left behind). Check `[...editor.children]` before
    closing;
  - disabled button: click another element in the Navigator, then the
    instance again;
  - a link inside a plain Paragraph: double-click it on the canvas,
    select the words with the mouse, then the toolbar's link button.
    `set_link` can't reach that inline link ("Element not found"), so
    select it under the paragraph in the Navigator and set its type and
    target in Settings.
- Status: worked around

### 2026-11-23 · Designer: binding a variable on the Current state, and linking a nested variant
- Area: designer
- Symptom: (1) a nav link's Current state published the right variable,
  but the Designer showed no link to it, and the component opened from
  the Components panel offered no Current state. (2) A nested instance's
  Variant had to become a prop of the outer component.
- Cause: (1) the Current state only appears on a page where the link is
  current. The WHTML importer had stored the value as a Custom value,
  which is not a binding. The variable dot shows only while the field has
  focus. (2) The API can't create a variant prop.
- Fix:
  - (1) open the page the link points to, double-click into the
    components down to the link (the selector reads the class + Current).
    Option-click the property's label to clear the custom value, Reset
    value in the field's popup, click into the text field, then click the
    purple dot and pick the variable. Keys typed while a dropdown has
    focus set values (an "S" set Position: Static); Option-click the
    label to clear one;
  - (2) in the outer component, in the Base variant, select the inner
    instance, click the dot beside its Variant › New Variant property,
    name it and pick the group and default. Instances can then be set
    through the API (`string_value` = the variant id).
- Status: worked around

### 2026-11-23 · An absolutely centred nav menu overlaps the logo just above the tablet breakpoint
- Area: designer
- Symptom: from 992 to about 1130px wide, a centred nav menu sat on top
  of the logo (by 67px at 992). Checks at 1440, 820 and 390 never saw it.
- Cause: the menu was `position: absolute; left: 50%` with a -50%
  translate, so it takes no room in the bar and nothing pushes it off the
  logo when the bar gets narrow.
- Fix: make the bar a grid, `minmax(max-content, 1fr) auto
  minmax(max-content, 1fr)`, with the menu in the flow, the logo at
  justify-self start and the actions at end; back to flex at Tablet. The
  menu is centred while it fits and slides right when it doesn't; wider
  screens don't change. The style API takes the `minmax()` value as
  typed. Check a centred nav between 992 and 1200 as well as at the usual
  widths.
- Status: fixed in that project

### 2026-11-23 · Fonts uploaded in Site settings: asset CDN, variable range kept, fallback list doesn't publish
- Area: designer, perf
- Symptom: fonts uploaded through the API publish from a second host
  (mcp.md, "Replacing a font through the API moves it to another host").
  The Designer route looked too limited: Site settings › Fonts › Upload
  takes one weight, lists no WOFF2, and stays disabled until a Fallback
  is picked from named fonts (no generic sans-serif or monospace).
- Cause: the form says less than it does.
- Fix: WOFF2 is accepted. Upload one font first, publish, and check its
  host before deleting anything: it published from
  `cdn.prod.website-files.com`. Webflow read the weight range from the
  file (`font-weight: 300 700` although the form said 500), so one upload
  per variable font keeps every weight. Type the exact family name the
  typography variables use: the upload joins that family; then delete the
  API copy (the row that says "Size unavailable"). The Fallback is only a
  label; the variables carry the real fallbacks. Last, remove the
  preconnect to the old font host from the head code. Before starting,
  list the (family, weight) pairs the pages really use, from computed
  styles.
- Status: done in that project

### 2026-11-23 · A lazy image outside a clipped box never loads
- Area: designer, perf
- Symptom: a decorative image hanging past its section's edge stayed
  blank (`complete: false`, no `currentSrc`), even in view. Two sites hit
  it. A pixel comparison showed no difference, because its script forced
  every image to load.
- Cause: the image is `loading="lazy"`, has no width/height attributes
  and `height: auto`, so it is 0px tall until it loads. It is placed
  absolutely past the edge of a section that clips (`overflow: clip` or
  `hidden`), so its empty box is never on screen and the browser never
  requests it.
- Fix: set `aspect-ratio` on the image's class (the file's own size, e.g.
  `546 / 1024`), so its box has its real height before loading and
  reaches into view. See "A lazy image with no width/height takes no
  space until it loads". Check images by scrolling normally, without
  forcing them to load.
- Status: fixed in two projects

### 2026-11-23 · Date formats the preset list lacks: split the binding
- Area: designer
- Symptom: a design's date, "Fri, 5 March 2027", is not among Webflow's
  date format presets.
- Cause: bound dates take presets only, no custom format.
- Fix: three spans: one bound to the date with format `ddd`, one with the
  static text ", ", one bound to the same date with `D MMMM YYYY`. In the
  Designer, select the bound span, Cmd+D twice and set the formats; turn
  the middle copy into static text through the API (`set_settings` key
  `text`, `static_text`). If the list's filter hides every item, loosen
  it while editing (see "Empty slots take cut and paste; date formats and
  "exclude current item" in the Designer").
- Status: worked around

### 2026-11-20 · A heading drawn as an SVG: wrap it in a DOM h1 with an SVG title
- Area: designer, mcp
- Symptom: a hero title was an inline SVG in a Div Block, so the page had
  no H1. `set_tag` can't make a Block an `h1`, and a Heading element
  can't hold a DOM `svg`.
- Cause: the lettering was exported as an SVG instead of live text.
- Fix: `data_element_builder` › `DOM` with `dom_tag: "h1"` inside the old
  wrapper, `move_element` the SVG into it, `role="img"` and `aria-label`
  on the SVG, and a `BY_CUSTOM_TAG` `title` child of the SVG with
  `set_text` (real text, so `wf:outline` and crawlers read the words).
  Give the h1 a class with `font-size`, `line-height` and `font-weight:
  inherit`, or Webflow's `h1` tag style changes the SVG's line box.
  Measure the SVG's box before and after: position and height should not
  change.
- Status: fixed in that project

### 2026-11-20 · Making a hero heading the H1 can create a level skip below it
- Area: designer
- Symptom: a page's hero H2 became the H1, and the cards below (H3) then
  sat directly under it: `wf:outline` flagged "skipped a level".
- Cause: the cards' level had been chosen for a hero that was an H2.
- Fix: move the cards up one level (H3 → H2). When the card title's class
  sets size, line height and weight, the look doesn't change. Run
  `wf:outline` after every H1 change, not only `wf:seo`.
- Status: fixed in that project

### 2026-11-19 · Icons rebuilt as SVG instead of the Icon component
- Area: designer
- Symptom: UI icons from Figma were exported as SVG or built as custom
  elements, although the starter site has a Phosphor Icon component.
- Cause: the prototype skill's asset steps say "icons as SVG", and
  nothing said to check the site's components first.
- Fix: query the site's components before making anything. Every UI icon
  is an Icon instance (`ph ph-<name>`); SVG only for logos and
  illustrations.
- Status: open

### 2026-11-17 · Typing right after inserting an element goes to keyboard shortcuts
- Area: designer, mcp
- Symptom: after inserting an element from the Add panel, typing a class
  name into the style selector triggered single-key shortcuts (a panel
  opened, the selection changed); the element had landed inside the
  selected Section.
- Cause: the new element wasn't selected yet when the selector was
  clicked, so focus stayed on the canvas.
- Fix: check the selection (breadcrumb) and that the selector field has
  focus before typing. Insert temporary elements with a top-level
  component instance selected (they go beside it), not a Section (they go
  inside). Also: `set_link` with `linkType: page` works on links inside
  components, and the Designer's "Use alt text from asset" is stored as
  `altText: "inherit"`, which the API refuses to write.
- Status: workaround confirmed

### 2026-11-13 · Conditional visibility can match the CMS item itself
- Area: designer
- Symptom: per-item icons in a CMS list were driven by an extra Option
  field, because a condition on the Name breaks when an editor renames an
  item.
- Cause: missed that the Visibility condition's field list starts with
  "Current <Item>".
- Fix: `Current <Item> is any [item]` matches by item, not by text, and
  keeps matching after a rename. No helper Option field is needed.
- Status: fixed in that project

### 2026-11-12 · The style guide generator ignores specimens inside included partials
- Area: designer
- Symptom: a section moved into a shared partial (used on several pages)
  dropped out of the style guide, so its classes failed the class check.
- Cause: `gen-style-guide.mjs` reads each page raw and matches
  `sg:start`/`sg:end` before `<!-- @include -->` is expanded.
- Fix: match on `expand(read(f))`; keep the `sg:` markers on one page
  around the include, so a partial used on several pages is one specimen.
- Status: fixed in that project; open in the template

### 2026-11-11 · Changing one semantic colour: add a primitive, don't edit a shared one
- Area: designer
- Symptom: raising the contrast of muted text by editing the tint
  primitive it aliased would also have changed other roles (a form
  placeholder) that alias the same step; editing the next step's value
  would have made its name wrong.
- Cause: semantic variables alias steps of a shared primitive scale, and
  several roles point at the same step.
- Fix: add a new primitive step with an honest name (e.g. White 55) and
  repoint only the semantic variable that has to change, in only the mode
  that has to change. Never edit a primitive's value to fix one role.
- Status: fixed in that project

### 2026-11-10 · A `target` attribute on a component's root link opens every instance in a new tab
- Area: designer
- Symptom: every button instance, internal links and same-page anchors
  included, opened in a new tab; turning "open in new tab" off on an
  instance changed nothing.
- Cause: the Button component's root Link carried a hard-coded custom
  attribute `target="_blank"`, which applies to every instance whatever
  the link prop says.
- Fix: bind the attribute's value to a string prop (Link Target) and
  expose it on the components that nest the button; set `_self` on
  internal links. Better: no custom `target` attribute on a component
  root; use the link setting's new-tab option per instance. Check
  component roots for custom `target`/`rel` attributes.
- Status: fixed in that project

### 2026-11-09 · Renaming a page or CMS slug breaks typed links
- Area: designer, mcp
- Symptom: after page and collection slugs were renamed, a dozen nav,
  footer and home links returned 404.
- Cause: those links were typed URLs, not page or CMS links, so Webflow
  did not rewrite them. For links on button component props the API only
  accepts typed URLs, so links set through the API are often typed.
- Fix: before renaming a slug, list every link to the old path (published
  HTML or the element tree); set them as page links in the Designer, then
  rename. After the rename, crawl the site for 404s (`pnpm wf:links`).
- Status: fixed in that project

### 2026-11-09 · A class that sets `display` beats the `hidden` attribute
- Area: designer, js
- Symptom: every tab panel showed at once; the tabs module had set
  `hidden` on all but the first and they still computed `display: flex`.
- Cause: a class's `display` outranks the browser's
  `[hidden] { display: none }`. A page with one panel never shows the
  problem.
- Fix: keep the first-paint state in Designer styles: the panel class is
  `display: none`, a combo (Is Active) sets `display: flex`, the open
  panel carries it in the markup, and the module toggles the combo as
  well as `hidden`. Any class that sets `display` on an element a module
  hides with `hidden` needs the same; a class without `display` can rely
  on `hidden`. Make sure the markup has one panel per tab.
- Status: fixed in that project

### 2026-11-09 · Clicking a row in the Components panel inserts an instance
- Area: designer
- Symptom: clicking a component's row in the Components panel (to edit
  it) added a new instance at the end of the page body.
- Cause: a click on a panel row inserts the component; editing is the
  row's hover icon (Edit component) or a double-click on an instance.
- Fix: undo (Cmd+Z) and check the Navigator. Open a definition only with
  the row's Edit icon, never by clicking the row.
- Status: worked around

### 2026-11-09 · A component used on the 404 page can't hold a Collection List
- Area: designer
- Symptom: adding a Collection List to the nav component (for a
  CMS-driven mega menu) failed: "you can't add a Collection List to a
  Component that's used on 404 page". The page shell holding the nav is
  on the 404 utility page.
- Cause: utility pages allow no CMS, so no component used there can hold
  a Collection List.
- Fix: on the 404 page, unlink the shell instance and then the nav
  instance inside it (right-click › Unlink instance); the 404 keeps a
  static copy that must be updated by hand when the nav changes. Then add
  the lists to the component. Build one list, bind it, copy it (Cmd+C)
  into the other columns (select the column, Cmd+V) and change only the
  filter value: bindings travel with the copy.
- Status: worked around

### 2026-11-09 · Copy and paste between pages: switch pages in the Designer, never reload
- Area: designer
- Symptom: copying a block, loading another page by URL and pasting gave
  "For pasting cross-site we had to drop some custom fonts. Renamed 18
  classes in order to avoid conflicts": the paste brought duplicate,
  renamed classes.
- Cause: a reloaded Designer treats the clipboard as coming from another
  site.
- Fix: undo (the renamed classes go with it; check the style list), then
  copy, switch page through the Pages panel and paste: classes, custom
  attributes, DOM elements and images come through intact. Re-bind CMS
  fields on the pasted copy and change static text afterwards.
- Status: worked around

### 2026-11-06 · Nested `sg:start` markers cut a style guide specimen short
- Area: designer
- Symptom: a generated style guide specimen had two more opening than
  closing divs and the inner row was missing; importing it would have
  nested every later row inside it. `check:style-guide` still passed.
- Cause: one `sg:start` block sat inside another. `gen-style-guide.mjs`
  pairs each start with the next `sg:end`, so the outer specimen ended at
  the inner one's end marker.
- Fix: never nest `sg:` markers; remove the inner pair (the outer
  specimen still uses the inner classes) and regenerate.
- Status: fixed in that project; open in the template

### 2026-11-09 · A Grid element publishes Webflow's 2×2 template when the class sets none
- Area: designer
- Symptom: a grid whose class sets no columns or rows lays its children
  out in two equal columns with 16px gaps, on the canvas and on the
  published page.
- Cause: the Grid element carries `.w-layout-grid`, and Webflow's default
  stylesheet gives it `grid-template-columns: 1fr 1fr`,
  `grid-template-rows: auto auto`, `grid-auto-columns: 1fr` and 16px row
  and column gaps. Any of these the class leaves unset falls back to
  them. A Div Block with `display: grid` has no such rule: it publishes
  one column, though the canvas draws it 2×2 (see "Designer canvas draws
  a templateless grid as 2×2" below).
- Fix: set columns, rows and both gaps on every grid class, at base, so
  nothing falls through to `.w-layout-grid`. Before filling an unset
  gap or track with 0 on a class already in use, check every class on
  its elements: a 0 on a second class beat the gap the first one set,
  and four grids lost their 32px row gap. Never change `.w-layout-grid`
  in repo CSS (`override-webflow`). Webflow's other defaults (body type,
  heading and paragraph margins, form controls, buttons) are in
  [reference/webflow-default.css](../reference/webflow-default.css), with
  the ones that cause trouble listed in its
  [README](../reference/README.md).
- Status: in the template (reference/, 0.24.0)
- Found by: human

### 2026-10-29 · Style guide specimens can't show hover or focus
- Area: designer
- Symptom: the Figma design system shows every button and field in
  Default, Hover, Focus and Disabled; the generated style guide could only
  show Default, since specimens are `inert` and nobody can hover them.
- Cause: the generator marks specimens inert and strips `data-*` from
  them, so a module can't find them by a data attribute.
- Fix: a prototype module copies the declarations of the real `:hover` /
  `:focus` / `:focus-visible` rules onto specimens carrying a style guide
  class (`sg-state-hover`, `sg-state-focus`, `sg-state-focus-visible`).
  The hook is a class because `data-*` is stripped; keeping a
  `data-sg-state` in the generator would be cleaner.
- Status: open in the template
- Found by: claude

### 2026-10-29 · A style guide row that wraps a whole section squeezes the component
- Area: designer
- Symptom: a before/after row on the style guide showed the section's copy
  and no photos.
- Cause: the `sg:start` block wrapped the whole Section, so the specimen
  was a two-column split inside the narrow specimen frame; the copy took
  all the width and the flexible media column shrank to nothing.
- Fix: a `components` block wraps the component only; a block that needs
  its Section (for its combos) is a `page-sections` row, shown at half
  size.
- Status: fixed in that project's prototype
- Found by: claude

### 2026-10-29 · Style guide rows empty or floating for fixed, absolute and desktop-hidden classes
- Area: designer
- Symptom: the nav wrapper's specimens floated at the top of the window or
  showed nothing; mega panel, back button and media tag rows were empty;
  mega menus spilled out of their frames; and the site footer sat on top
  of the specimens.
- Cause: the nav wrapper had been made `position: fixed`; component frames
  don't contain fixed elements, and theme frames (`contain: paint`) do but
  collapse around an out-of-flow child. A class that sets a colour mode
  gets a theme row with the class itself as the frame, so a hidden
  absolute panel shows nothing; type rows show the class as is, so a class
  hidden at desktop or absolute is empty. A footer-reveal module assumed
  the element before the footer is the page's main wrapper; the generated
  page's `<main>` has no class.
- Fix: the nav wrapper stays absolute (conventions §1) and the nav module
  adds a fixed combo; colour modes sit on the outer wrapper, not on a
  hidden panel; wide menus are `page-sections` rows; footer-reveal only
  runs when the element before the footer is positioned and opaque;
  specimen-only rules in `prototype.css` put out-of-flow classes in the
  flow inside the style guide's frames (the Webflow style guide page needs
  the same). The generator could render out-of-flow and breakpoint-hidden
  classes in the flow itself.
- Status: open in the template
- Found by: human

### 2026-10-29 · `display: contents` drops the box's own styling
- Area: designer
- Symptom: after a mobile reorder of a hero, a card lost its frosted
  background, padding and radius.
- Cause: the card was set to `display: contents` so its children could be
  ordered among the hero's other pieces. A `display: contents` element
  renders no box, so its background, border, padding and radius go with
  it.
- Fix: keep the card a box and give the card itself the `order`, so it
  sits in the same place in the mobile order with its children inside.
  Use `display: contents` only on wrappers with no visible styling.
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-29 · A Collection List inside a flex or grid wrapper loses the wrapper's gap
- Area: designer
- Symptom: FAQ items built as a Collection List sat flush against each
  other, although their wrapper is `display: flex` with a row gap.
- Cause: the Collection List adds two block wrappers (`.w-dyn-list` ›
  `.w-dyn-items`) between the wrapper and the items, so the gap spaces the
  one list wrapper, not the items.
- Fix: put the layout class (flex/grid and gap) on the list's items
  wrapper (Collection List, `.w-dyn-items`), not on an outer wrapper. Any
  CMS list built inside a flex or grid parent needs the same: accordions,
  card grids, sliders. A Designer-made Collection List Wrapper has no
  class, so inside a flex column with `align-items: flex-start` it
  shrinks to its content: give it a class with `width: 100%`. A parent
  that centres its children does the same: before its lazy photos load
  the list is a few px wide and cards sized by aspect ratio have no
  height, so the section jumps when they load. (Also: an
  API call with another page's `pageId` switches the open Designer to
  that page.)
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-29 · A lazy image with no width/height takes no space until it loads
- Area: designer, perf
- Symptom: a testimonial card was 55px shorter on staging than in the
  prototype and grew when scrolled to (a layout shift).
- Cause: a small SVG Image (`loading="lazy"`, class `height: auto`)
  published without `width`/`height` attributes, so it is 0px tall until
  it loads; the prototype's `<img width height>` reserved the space.
- Fix: set `aspect-ratio` on the image's class (the style API takes it).
  Any small lazy image with `height: auto` (icons, quote marks, logos)
  needs its aspect ratio on the class. With no width either (an image
  with no class), the lazy image is 0×0, never intersects the viewport
  and is never requested at all: give every image a class with its size;
  an image class that sets only a width also needs `aspect-ratio`.
  `data_element_builder` refuses `width` as an attribute ("reserved
  attribute name").
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-29 · Empty CMS fields: bound elements are marked, component props aren't
- Area: designer
- Symptom: on a CMS template, an empty image or text field bound to an
  Image or Paragraph published with `w-dyn-bind-empty` (hidden by
  webflow.css), but component instances whose props were bound to empty
  fields published as empty boxes, links with `href="#"`. Conditional
  visibility on a field isn't in the API (`set_visibility` binds to props
  only).
- Cause: Webflow marks only elements bound directly to a field.
- Fix: in the Designer, conditional visibility on a plain div around the
  instance (an instance takes none: see "A component instance takes no
  conditional visibility; wrap it in a div"); through
  the API, a `designer-cant` rule with `:has()` that hides the instance
  when its bound part is empty (`.card:has(.card-title:empty)`,
  `.cover:has(> .w-dyn-bind-empty)`). A fallback can sit under an
  absolutely placed image that hides itself when empty. A sibling
  selector (a title clamp that looks at the next element) must skip
  `.w-dyn-bind-empty`.
- Status: worked around
- Found by: claude

### 2026-10-28 · A grid child's placement is an ID rule that beats class `order`
- Area: designer
- Symptom: a grid child ignored any `order` set on its class at mobile
  when reordering a section's blocks.
- Cause: once a child has been moved in the grid, Webflow writes its
  placement as an ID rule (`#w-node-…{order:-9999}` in the ≤991px query);
  ids beat classes.
- Fix: order the other pieces around it (e.g. −10001 and −10000 before
  it, −9998 or 0 after it), or reset the child's grid placement in the
  Designer. Wrappers that only group pieces can take `display: contents`
  through a mobile-only combo so shared classes stay untouched (see
  "`display: contents` drops the box's own styling").
- Status: documented
- Found by: claude

### 2026-10-28 · Component variant styles lose to the base class's breakpoint rules
- Area: designer
- Symptom: a Typography Style mode set on a paragraph component's base
  class at mobile also changed paragraphs using its large variant.
- Cause: Webflow publishes variant styles as `.base:where(.w-variant-…)`,
  so they add no specificity. The base class's breakpoint rule comes
  later in the CSS and wins over the variant's desktop rule.
- Fix: when a base style gets a breakpoint override, set the same
  property on each variant that should differ at that breakpoint
  (`set_variant_styles` with `breakpoint_id`). Seen again with a phone
  height on a button's size class, which beat the small variant's own
  height: check every variant at that breakpoint.
- Status: documented
- Found by: claude

### 2026-10-28 · A mobile-only difference in one instance of a shared variant
- Area: designer
- Symptom: three of four accordion instances needed a different icon on
  mobile; all four used the same component variant.
- Cause: variant styles are per variant, not per instance.
- Fix: duplicate the variant (its desktop styles come along unchanged),
  give the copy its mobile styles, and switch only the instances that need
  it (`set_component_instance_prop_values` on the variant prop). Desktop
  and tablet stay identical.
- Status: documented
- Found by: claude

### 2026-10-28 · Switching a section's theme at one breakpoint
- Area: designer
- Symptom: a section needed the light theme on mobile only; the theme's
  utility class applies at every size.
- Cause: none; this records the method that worked.
- Fix: give the section a mobile-only combo and set the theme
  collection's variable mode on it at that breakpoint
  (`set_style_variable_mode`). The utility class stays, so tablet and
  desktop keep their theme. Also set `color` on the combo to the theme's
  text colour variable at the same breakpoint: the utility class does
  that itself, a mode switch alone doesn't, so text keeps inheriting the
  page colour (dark on dark) — see "A variable mode on a class doesn't
  recolour inherited text".
- Status: documented
- Found by: claude

### 2026-10-27 · Interactive content in a `pointer-events: none` fixed layer
- Area: designer
- Symptom: on production a cookie banner showed but its buttons, close
  icon and link ignored mouse clicks; clicks landed on the page
  underneath.
- Cause: the site-wide fixed layer for global components is
  `pointer-events: none` so it never blocks the page, and the banner
  inside it inherited that. Testing missed it because `element.click()` in
  a script fires the handler without hit-testing.
- Fix: `pointer-events: auto` on the class of anything interactive placed
  in that layer. Test overlays with a real mouse click (Playwright
  `click()`) or `document.elementFromPoint` at the control's centre, never
  only with `el.click()`.
- Status: fixed in that project's Webflow styles
- Found by: human

### 2026-10-09 · CMS text bindings inside JSON-LD can break the schema
- Area: designer
- Symptom: adding `"alternativeHeadline": "{{wf subheading}}"` to a CMS
  template's BlogPosting JSON-LD made it invalid on items whose field ends
  with a line break (caught only by validating every CMS page).
- Cause: Webflow inserts PlainText field values raw into custom code: line
  breaks are not escaped (invalid JSON) and apostrophes become `&#39;`
  (valid JSON, wrong text).
- Fix: bind only single-line fields (name, slug, dates, image) in JSON-LD;
  validate every CMS page after a schema change, not a sample.
  Update 2026-10-16: on a template, schema with field tokens can only be
  set in the Designer. `bulk_update_pages_schema_markup` (and
  `jsonLdSchema`) accept only valid JSON and re-serialise it; Webflow's
  token
  `{{wf {&quot;path&quot;:&quot;name&quot;,&quot;type&quot;:&quot;PlainText&quot;\} }}`
  isn't valid JSON, every escaped form the API takes comes out wrong, and
  each bound value publishes empty (`"name": ""`). The API is fine for
  static pages. On a template: page settings › Schema markup, type the
  whole block as raw text with the tokens in that form (types
  `PlainText`, `ImageRef`, `Date` → ISO, `Link`; reference subfields as
  `ref-field:name`); the editor turns each token into a chip. Start with
  `<script type="application/ld+json">` (without it the JSON publishes as
  bare text in the head) and don't type `</script>`: the editor adds it,
  and a typed one doubles it. Escape closes the panel and loses unsaved
  text. The result reads back through the API as `rawJsonLdSchema`. Use ’
  rather than `'` in fields that feed it. A template's Open Graph image
  (a collection image field) is a Designer setting too. Head code with
  `set_page_freeform_code` also works (mcp.md, "Page SEO through the API:
  what sticks and where"). A static template also can't omit a property
  whose field is empty on some items (`"author": {"name": ""}`,
  `"image": [""]`); keep such schema in a browser-built script. What does
  work: reference paths (`author:name`), and a Date token renders ISO
  `YYYY-MM-DD`.
- Status: open (Webflow behaviour)
- Found by: claude

### 2026-10-09 · Phone hero video: serve what `object-fit: cover` actually shows
- Area: designer, perf
- Symptom: a full-screen 16:9 hero video downloaded the same 6–7 MB file
  on phones, where portrait `cover` shows only the centre strip; the WebM
  source was listed first and was the larger file.
- Fix: first `<source>` = a centre crop (e.g. 540×720 of a 1280×720 file,
  `ffmpeg -vf crop=540:720`) with `media="(max-width: 767px) and
  (orientation: portrait)"`; a 3:4 crop covers every portrait aspect up to
  0.75, so `cover` still fills the box with the same framing (SSIM 0.99
  vs the same crop of the original). Then the desktop MP4; drop the WebM if
  it is larger. Add `poster` = the video's first frame (WebP, a few KB).
  `<source media>` works in Chrome/Firefox 120+ and Safari. Re-encoding the
  desktop files at matching quality saved nothing. A muted preview loop
  that is a full-length YouTube download (with audio) should be a short
  clip instead: 56 MB → 4 MB. A transparent video, wrapper and section
  leave only an overlay gradient painting the hero while the video loads
  or if it fails, so it shows black: give the section a ground colour in
  the Designer, and use the video recipe's `data-video-guard` failed
  state for a fallback.
- Status: done
- Found by: claude

### 2026-10-05 · A two-class combo can't be edited from a three-class element
- Area: designer
- Symptom: The value for Section + Is Hero had to be entered, but every
  hero element is Section + Is Dark + Is Hero. Selecting it in the
  Designer edits the chain `.section.is-dark.is-hero`, which would
  not reach a plain `section is-hero`.
- Cause: Webflow edits the exact chain on the selected element.
- Fix: in the selector field, remove the extra class (Is Dark), set
  the value on Section › Is Hero, then add the class back. The CSS
  `.section.is-hero` still matches the three-class element on the page.
  When planning combos, keep shared values on the shortest chain.
  Adding an existing combo to an element that already has another combo
  creates a new, empty three-class chain: create it with the same values
  (`create_style` with `parent_style_names`), then pick it under Existing
  Combo Classes; or size through a property the parent carries so one
  combo per chain is enough.
- Status: documented
- Found by: human

### 2026-10-05 · Gradient layers have no size/tile in the Designer
- Area: designer
- Symptom: A repeating tick pattern (`repeating-linear-gradient`) could
  not be built in the Designer. Gradient layers offer no size or tile
  settings, and Custom properties refuse `background-size`,
  `background-repeat` and `background-image` (native properties).
- Cause: Webflow only exposes size/tile on image layers, and has no
  repeating gradient.
- Fix: the designer builds the gradient in the Designer with hard stops
  (0% → 17.65% Field, then transparent). The tiling
  (`background-size: 17px 1em; background-repeat: repeat-x`) goes in
  repo CSS, tagged `designer-cant`. The MCP could write it into the class
  (`update_style` accepts it), but nothing in the Designer would show it,
  so it would be a hidden override. the designer chose the repo.
- Status: workaround confirmed
- Found by: human

### 2026-10-06 · Webflow form and dropdown defaults leak through our classes
- Area: designer
- Symptom: the designer spotted the 10px under native inputs. An audit found
  more: every Form Block (`.w-form`) adds 15px below; `.w-dropdown-toggle`
  pads 20px 40px 20px 20px; `.w-dropdown-link` sets colour #222;
  `.w-dropdown` has auto left and right margins. `label` is bold with a
  5px bottom margin, so field and consent wrappers that are labels made
  their text bold and each field 5px taller.
- Cause: `webflow.css` defaults apply wherever our class doesn't set the
  property. Here the Form Blocks had no class at all: the WHTML workaround
  moves the class onto the inner `<form>` and clears the wrapper.
- Fix: in Webflow, not repo CSS (Designer first, so it stays editable):
  margin-bottom 0 on Select Input; padding 0 on Select Toggle; colour
  inherit on Select Option; left and right margin 0 on Select;
  font-weight inherit and margin-bottom 0 on every class used on a
  label; new class
  **Form Block** (margin-bottom 0) on every Form Block wrapper. Give every new Form Block that
  class, and check new form or dropdown classes against these defaults.
- Status: fixed (Webflow styles, 2026-10-06)
- Found by: human

### 2026-10-06 · Webflow rewrites roles and drops attributes on publish
- Area: designer
- Symptom: the bundled custom-select never initialised on staging; a static
  `<dialog>` specimen was invisible; Link Blocks gained attributes nobody set.
- Cause: on publish Webflow
  - writes `role="list"` on every List element (our `role="listbox"` and
    `hidden` are gone), so `[role="listbox"]` lookups find nothing;
  - strips the `open` attribute from a `<dialog>`;
  - adds `title` and `aria-label` (equal to the visible text) to Link Blocks.
- Fix: modules find lists by class and set the ARIA role themselves
  (`custom-select.ts`). The style guide's lightbox specimen carries
  `data-static`, and repo CSS hides only `.lightbox:not([open]):not([data-static])`.
  Never rely on a role or boolean attribute surviving a Webflow element;
  check the published HTML.
- Status: fixed (custom-select, lightbox rule)
- Found by: claude

### 2026-10-06 · Native `<button type="submit">` in Webflow forms
- Area: designer
- Symptom: after replacing the FormButton inputs with a DOM `<button>`
  holding the button colour class, the button had UA padding, border and background;
  in the footer it stretched to the form width; on staging it showed
  `disabled` + `w-form-loading`.
- Cause: a native button keeps UA styles unless the class resets them; a
  flex-column form stretches its children; Webflow's Turnstile spam check
  disables every submit until the form scrolls into view and gets a token
  (webflow.js, same for input submits).
- Fix: Button class sets padding 0, border width 0, background transparent,
  font-family and colour inherit, cursor pointer. The newsletter form sets
  align-items flex-start. The Turnstile state is expected; test submits in a real
  browser, not headless.
  Update 2026-10-08: a flex-column form inside a flex parent also came out
  narrower than the prototype and one gap taller. The form's
  `align-self: stretch` sat on the inner `<form>`, but the Form Block
  wrapper is the flex item and shrank to its content; and webflow.js
  appends the Turnstile holder (`div > div > input
  [name="cf-turnstile-response"]`) as the form's last child at runtime,
  which adds one more gap. Fix: the Form Block class sets `align-self:
  stretch`, and repo CSS takes the Turnstile holder out of the flow
  (`position: absolute`); the invisible widget still runs. After a Barba
  swap the widget needs re-rendering (js.md, "Barba: forms dead after a
  page change").
- Status: fixed (Webflow styles, 2026-10-06)
- Found by: claude + human

### 2026-10-06 · Inter Variable narrows large type (optical size)
- Area: designer
- Symptom: Webflow headings were narrower than the prototype at the same
  size and tracking (hero H1 336 vs 375px).
- Cause: Inter Variable v4 has an `opsz` axis; with the default
  `font-optical-sizing: auto` large text uses the tighter Display cut. The
  prototype's Google Fonts Inter (wght axis only) is the Text cut everywhere.
- Fix: Body tag style › custom property `font-optical-sizing: none`.
- Status: fixed (Webflow styles, 2026-10-06)
- Found by: claude

### 2026-10-06 · Designer canvas draws a templateless grid as 2×2
- Area: designer
- Symptom: icon glyphs in a square box sat top-left on the canvas but centred on staging.
- Cause: `display: grid` with no rows/columns set publishes as a one-cell
  grid, but the Designer previews its default 2×2 template.
- Fix: centre single children with flex (justify/align center), not grid.
  Every grid class sets both tracks explicitly (designer): a missing
  `grid-template-rows` / `-columns` is given `auto`, which matches the
  implicit track, so published CSS behaves the same. Breakpoints inherit
  from base. Seen again with a class ported from the prototype that set
  only `grid-template-rows` (a `0fr` → `1fr` open animation): the canvas
  drew the open panel at half width; `grid-template-columns: 1fr` fixed it
  with no change on the published page. The canvas also reads
  `repeat(12, …)` as one column, so columns collapsed on the canvas only:
  write the tracks out in full, never with `repeat()`. Without its own
  gaps a grid gets 16px ones on the canvas: set both. After a class batch
  query the styles with `display: grid` or `inline-grid`, check columns,
  rows and both gaps on each, then look at the canvas.
- Status: fixed (every grid class, 2026-10-06)
- Found by: human

### 2026-10-06 · Canvas `.wf-empty`: empty elements show as 75px boxes or vanish
- Area: designer
- Symptom: on the Designer canvas, empty shapes (markers, guide lines,
  timeline dot/line, overlays, fades) showed as dashed placeholder boxes;
  once given padding, em-sized ones collapsed to 0×0. Published pages were fine.
- Cause: the canvas adds `.wf-empty` to any element without content:
  `padding-bottom/right: 75px`, `font-size: 0`, `line-height: 0` and a dashed
  outline. em sizes then compute to 0. (First guessed margin — wrong.)
- Fix: every class used on an empty element sets padding 0 on all sides and
  `font-size: inherit` (the live default, so the published page is unchanged).
  Do this for every class used on an empty element: markers, lines, dots,
  overlays, fades, dividers, swatches, map frames and empty wrappers.
  Alternative for dots and small shapes: an inline SVG with a child
  (`viewBox="0 0 6 6"`, `fill="currentColor"`, `aria-hidden`, a
  `circle`), sized by the class and coloured with `color`; it is not
  empty, so the canvas draws it at its real size.
- Status: fixed (Webflow styles, 2026-10-06)
- Found by: human

### 2026-10-06 · Split text in Webflow Spans flattens when edited
- Area: designer
- Symptom: editing a numbered step's text from the Settings panel turned
  the styled pieces (marker, number, title, description) into one plain sentence.
- Cause: the importer makes every `<span>` a Webflow text Span; Spans inside a
  text parent (button, paragraph, figcaption, heading, link) are rich-text
  children, and editing the parent's text rewrites them.
- Fix: rebuild each piece as a custom element with tag `span` (same classes and
  attributes), move its text node in, remove the old Span. Standalone Spans in
  plain blocks (chips, labels) are fine.
- Status: fixed for site content
- Found by: human

### 2026-10-06 · Conditional classes are typed slugs, not linked styles
- Area: designer
- Symptom: a component with the conditional class *Is Caps* published
  `figure is-cap`, so the figure lost its placement.
- Cause: the component's "conditional classes" are a custom `class`
  attribute with a Conditional text value. The value is a typed string
  (`is-cap`, one letter short of `is-caps`), not a reference to a style, so
  a typo publishes silently and a class rename in the Style Manager never
  reaches it. The API can't read or edit the value.
- Fix: corrected in the Designer. After wiring a conditional
  class, check the published class list; re-check these attributes whenever
  a combo is renamed.
- Status: open
- Found by: claude + human

### 2026-10-06 · em spacing moved from a button to its wrapper changes size
- Area: designer
- Symptom: a section's button sat 4–5px lower than the prototype, so the
  section ran long and every later section shifted.
- Cause: the prototype put `margin-top: Content/Gap` (em) on the button,
  whose own font size is 0.875em. In Webflow the button is a C | Button
  instance, which can't take page styles, so the margin went on its
  wrapper at 1em, and the same em value computes larger.
- Fix: scale the wrapper's value by the button's font ratio,
  `calc(Content/Gap * 0.875)`, in the Designer. When spacing
  moves from a sized element to its wrapper, convert the em value.
  The same with a size variable: its em is worked out on the element that
  uses it. A button height of 2.875em (46px at the 16px body) bound on a
  class with 14px type came out 40px. Set the height on the class in em
  of its own font (46 / 14 = 3.2857em).
- Status: open
- Found by: claude

### 2026-10-02 · Removing a rule locally does not remove it on the canvas
- Area: designer
- Symptom: A deleted CSS rule still applies in the Designer while `pnpm dev`
  runs.
- Cause: The canvas never runs scripts, so both the staging and the
  localhost `<link>` stay live. They are additive; staging's copy of the
  rule remains.
- Fix: push and wait for staging, or temporarily comment out the `wfc-css`
  link in the Embed.
- Status: documented — v3 canvas shows staging only by default; applies only while the temporary localhost link is in use
- Found by: human

### 2026-10-08 · An Embed with a script hides its stylesheet link on the canvas
- Area: designer
- Symptom: with the stylesheet `<link>` and its `<script>` in one HTML
  Embed, the Designer canvas showed none of the repo CSS.
- Cause: the canvas never runs scripts, and it skips an Embed that
  contains a `<script>` as a whole, so the `<link>` beside it never
  renders there.
- Fix: two Embeds in the global component: one with only the `<link>`,
  then one with only the `<script>` (loader.html pieces 2a and 2b). Keep
  any canvas-visible markup (stylesheets, icon fonts) out of script Embeds.
- Status: fixed in the template's loader.html
- Found by: human

### 2026-10-09 · Image Load (lazy/eager) is per instance; preload doesn't fix render delay
- Area: designer
- Symptom: the LCP image (a hero, or a CMS image on a template page) was
  lazy-loaded. The image element's Load setting (Lazy / Eager) isn't
  exposed through the MCP or the API, and on a component it is set per
  instance.
- Cause: Designer-only setting.
- Fix: set Load › Eager on each LCP instance in the Designer (a manual
  step). To start the download earlier, page head code can add
  `<link rel="preload" as="image" href="…">`; on a CMS template page the
  href can bind a field with
  `{{wf {&quot;path&quot;:&quot;<field-slug>&quot;,&quot;type&quot;:&quot;ImageRef&quot;\} }}`.
  That only moves the download: when Lighthouse shows LCP "render delay",
  the cause is render-blocking resources (stylesheets and scripts before
  the image), which preload does not change.
- Status: documented
- Found by: claude

### 2026-10-13 · A space as an element's only text publishes as `&nbsp;` and shifts an icon
- Area: designer
- Symptom: icons drawn by an icon font sat left of and above their box.
  The element was an inline-flex 1em box with its content centred, holding
  one space so the canvas wouldn't show it as empty.
- Cause: Webflow publishes that space as a non-breaking space. A normal
  space is dropped inside a flex container; a non-breaking one is a flex
  item with a width. The glyph (`::before`) and the space were centred as
  a pair, so the glyph moved by half the space's width.
- Fix: `justify-content` and `align-items` flex-start on the glyph
  element. The glyph fills the box from its corner and the space overflows
  unseen. Check icon alignment on the published page with an outline on
  the element, not by eye.
- Status: fixed in the starter site
- Found by: human

### 2026-09-02 · Webflow writes stale size attributes on `<canvas>`
- Area: designer, js
- Symptom: a `<canvas>` drawn by a module rendered at the design-time size,
  or the module didn't find it by its attribute selector.
- Cause: Webflow emits design-px `width` / `height` attributes on a canvas
  element, and sometimes writes a valueless custom attribute as a single
  space (`data-…=" "`), which an `[data-…=""]` or value selector misses.
- Fix: the module removes the `width` / `height` attributes and sizes the
  canvas from `offsetWidth` (times `devicePixelRatio`), then boots on the
  next animation frame and again on `load`. Select by attribute presence
  (`[data-…]`), never by an empty value.
- Status: fixed in that project's repo
- Found by: human

### 2026-09-04 · A variable mode on a class doesn't recolour inherited text
- Area: designer
- Symptom: setting a Colors Semantic mode (e.g. dark) on a class changed
  its background and borders, but text inside kept the parent's colour,
  and so did `currentColor` and everything built on it. Two sites hit it.
- Cause: a mode only redefines the variables on that element. `color` is
  inherited as a computed value, already resolved on an ancestor with the
  ancestor's mode.
- Fix: every class that sets a colour mode **must also declare `color`**
  (the same Text variable again), so it resolves against the new mode.
  Check this whenever a mode is added to or changed on a class.
- Status: documented
- Found by: claude + human

### 2026-09-08 · Duplicate ids in CMS lists and component instances
- Area: designer
- Symptom: labels and ARIA references inside a modal resolved to the first
  instance of a form component on the page; a CMS filter list published
  seven radios with `id="radio"`; imported form fields shared
  `id="field"` with labels at `for=""`.
- Cause: every instance of a component carries the same authored ids,
  every item of a Collection List repeats the Designer id, the Designer
  can't bind an id to a CMS field, and the WHTML importer writes an empty
  For on Form Labels.
- Fix: the starter module `unique-form-ids` gives each duplicate radio,
  checkbox, input, select or textarea a unique id from its label text and
  moves the matching `for` with it (style by class, never by these ids).
  For static forms, set a unique id on every field and a custom `for`
  attribute on each label (the attribute replaces the empty one on
  publish); an id must not equal a section anchor. A module that clones or
  reuses a component's ids elsewhere (a modal) prefixes them and rewrites
  `for` / `aria-*` itself. After any form import, check that every `for`
  matches an id in the same form and no id repeats.
- Status: fixed in the template (`src/modules/unique-form-ids.ts`) for
  radios and checkboxes in lists
- Found by: claude + human

### 2026-10-07 · Typography classes nest in em
- Area: designer
- Symptom: a unit label given a display type class inside a larger display
  figure rendered at 120px instead of a fraction of the figure, and
  wrapped the figure onto two lines.
- Cause: the Typography Role sizes are em values, so a type class inside
  another type class multiplies (1.5em × 80px). The prototype had the same
  effect, only smaller.
- Fix: a small relative class for parts inside a type class (e.g. 0.3em of
  the figure). Don't nest type classes; put the type class on the inner
  element, not on a padded wrapper whose em spacing would scale with it.
  The same with a link inside small text: a link given the text's own
  small type class (to reach a combo like `Body S + Link Underline`)
  rendered at 0.8125em of 0.8125em. Links inside a paragraph take an
  inline link class alone and inherit size from the text.
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-16 · A Link Block's `max-width: 100%` caps a negative-margin bleed
- Area: designer
- Symptom: rows in a nav dropdown wrapped their descriptions onto two lines
  in Webflow and one in the prototype, although every grid, gap, padding
  and font size measured the same.
- Cause: Webflow publishes Link Blocks with `w-inline-block`
  (`max-width: 100%`). The rows used `margin-left: -1em` so their hover box
  lines up with the label; in the prototype the row grows 1em wider than
  its column, in Webflow the cap keeps it at 100% and the text loses 1em.
- Fix: `max-width: none` on the row's class (or combo). Any Link Block that
  bleeds with a negative margin needs the same. When a Webflow build wraps
  differently from the prototype, compare the element's computed
  max-width first.
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-15 · A variant's class is compound per element; a border with no colour fades from currentColor
- Area: designer
- Symptom: adding a component variant's class to the nav wrapper on
  scroll (to switch it to its light variant) turned the bar light but left
  its links white. Then the variant's new bottom border flashed dark
  before fading to light grey.
- Cause: Webflow puts the variant's `w-variant-<id>` class on every
  element the variant styles and publishes compound selectors
  (`.nav-link.w-variant-…`), not descendant ones, so the class on the
  wrapper reaches only the wrapper (see also mcp.md, "Variant overrides
  on a combo element never apply"). A border with no colour set is
  `currentColor`, so `transition: border-color` animates from the text
  colour.
- Fix: the module adds the class to the wrapper and, when the wrapper
  opts in with an attribute, to every element inside it; the class name
  comes from a `data-*` attribute set in Webflow, not from the code. The
  base style sets `border-bottom: 1px solid transparent`, so the variant's
  border fades in from transparent. Give any border that a state or
  variant adds a transparent colour in the base.
- Status: fixed in that project
- Found by: human

### 2026-10-14 · Empty slots take cut and paste; date formats and "exclude current item" in the Designer
- Area: designer
- Symptom / cause / fix:
  - the API can't insert into an empty component slot (see mcp.md,
    "Slots: the MCP can work beside a plain element, never start one"),
    and dragging an element onto the slot's Navigator row is refused
    ("can't be dragged into component instances outside of slots").
    Select the element, Cmd+X, select the slot's row in the Navigator,
    Cmd+V: it lands in the slot. Build template content in a wrapper at
    body level, then cut and paste it in;
  - the date format menu of a CMS text binding is a custom list whose
    options often miss a click (also from automation): open it and use
    ArrowDown + Enter, then read the text back;
  - "exclude current item" is a list filter: field = the collection's
    own item reference, condition "is not", value Current item. It
    defaults to "is"; re-open the filter and check before closing;
  - template SEO title and description: page settings › "+ Add field"
    inserts a field token; type plain text around it;
  - a bound date's format is the wrench icon next to the binding ›
    Format (presets only; for other formats see "Date formats the preset
    list lacks: split the binding"). List sort and filters in Settings ›
    Collection list settings took on lists the API refused. A list whose
    filter hides every item can't be selected item by item: loosen the
    filter temporarily, edit, put it back;
  - links in a rich-text prop: Properties › Edit Rich Text, select words
    with the mouse (a DOM Range alone can show no toolbar), then the
    toolbar link button; check the saved URL (see "Rich-text prop links
    in the Designer: the first confirm stores `#`"). Hidden
    panels can be shown for editing with a temporary `<style>` injected
    into the canvas iframe (not saved).
- Status: workaround confirmed
- Found by: claude

### 2026-10-15 · A capped bleed sticks to the left on wide screens; Finsweet's filtered count is `results-count`
- Area: designer
- Symptom: (1) on 2000px+ screens a hero panel with a max-width and
  negative side margins (a bleed past the rails) sat against the left
  edge with a wide gap on the right. A device check at fixed widths that
  looked only for overflow didn't catch it. (2) A "Showing N items" count
  stayed at the total with a filter on.
- Cause: (1) once the parent is wider than the cap, nothing centres the
  panel: the negative left margin still applies and the right side takes
  the slack. (2) In Finsweet List v2 `fs-list-element="items-count"` is
  the total; the filtered number is `results-count`.
- Fix: (1) margin-left and margin-right
  `max(-1.875em, calc((100% - 105em) / 2))` (bleed and cap as values):
  the bleed below the cap, centred above it. The API accepts the value
  and the Designer keeps it. Any capped element with negative margins
  needs the same (and a Link Block also needs `max-width: none`, see "A
  Link Block's `max-width: 100%` caps a negative-margin bleed"). Check
  wide screens by comparing an element's left and right gaps, not only
  overflow. (2) `results-count` on the count element (`recipes/finsweet/`);
  style the count for every state of its chip, not only the active one.
- Status: fixed in that project's Webflow styles
- Found by: human

### 2026-09-15 · An IX3 entrance's hidden start state has no fallback
- Area: designer, css
- Symptom: CTA groups and hero text authored hidden for an IX3 entrance
  can stay invisible for good if IX3 never starts (a script error, a
  blocked chunk).
- Cause: the hidden start state lives in Webflow; nothing reveals it when
  `html` gets `w-mod-js` but never `w-mod-ix3`.
- Fix: a visibility-only fallback in repo CSS on
  `html.w-mod-js:not(.w-mod-ix3)` for the elements IX3 hides, which stops
  matching once IX3 runs. It sets `visibility` only, never display,
  opacity or transforms, so it can't fight the interaction. A module that
  hides content for its own entrance needs the same kind of exit (see
  js.md, "gsap.from() start state reverts on load: hero flickers").
  When a site moves off IX3 (js.md, "Moving off IX3"), `w-mod-ix3` never
  appears again, so the fallback then matches for good: remove it, or
  the repo's entrance, at the cutover.
- Status: fixed in that project's repo
- Found by: codex

### 2026-08-21 · A page loader with no exit except a Webflow interaction
- Area: designer, css
- Symptom: risk of a permanent full-screen overlay.
- Cause: the page loader was fixed at the top z-index, and only the
  page-load interaction set it to `display: none`; if the interaction
  doesn't run, the page stays covered.
- Fix: a CSS backstop in repo CSS: the loader fades out after 4 s on its
  own (a `@keyframes` fade), off on the canvas (`html.wf-design-mode`)
  and skipped under reduced motion. Any overlay that a script or interaction
  removes needs an exit that works without it.
- Status: fixed in that project's repo
- Found by: human

## Rules from Modern Web Guidance

From Chrome's [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance)
(see [../reference/](../reference/README.md#chromes-modern-web-guidance)),
for images and video, set in the Designer (Image settings, the Video or
Embed markup) and mirrored in the prototype.

- **LCP image:** in the published HTML (not injected by script), with
  `fetchpriority="high"` and `loading="eager"`, never lazy (Modern Web
  Guidance, Core Web Vitals: LCP).
- **Other images** below the fold: `loading="lazy"`. Every `srcset` comes
  with a `sizes` that matches the layout (Modern Web Guidance, HTML).
- **Hero video:** a `poster`, `width` and `height`, and no
  `loading="lazy"`. A video below the fold: `loading="lazy"` plus `width`
  and `height` (Modern Web Guidance, Core Web Vitals).
- **Autoplaying or looping video longer than 5 seconds** gets a visible
  pause control (WCAG 2.2.2; see js.md › Rules from Modern Web Guidance).
