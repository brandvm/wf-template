# Lessons: Webflow MCP and API

What the Webflow MCP tools (element and WHTML builders, styles, variables, components, CMS) do differently from what you would expect, and the workaround for each.

Harvested from client builds made from this template (`Scope:
template-candidate` entries in their `GOTCHAS.md`). Module and file names
refer to the project the lesson came from; Status is that project's.

### 2026-12-02 · Polling a page during a publish can pin its old copy in the CDN
- Area: mcp
- Symptom: after `publish_site`, every page showed the changes except
  Home. Home kept the day-old "Last Published" comment for over 4
  minutes, with any query string.
- Cause: most likely a check loop that requested `/` every 5 seconds. The
  CDN stored the old page in the very second of the publish
  (`last-modified` = publish time) and kept it.
- Fix: don't request the pages for about a minute after a publish. If one
  is stuck, publish again and wait. Before calling a page stale, compare
  the `Last Published` comment in its HTML, not only a marker.
- Status: workaround confirmed

### 2026-12-02 · JSON-LD per CMS item: Embeds inside conditional blocks; template head code for posts
- Area: mcp
- Symptom: structured data for each location (opening hours) couldn't be
  built from the CMS text fields on the template.
- Cause: JSON-LD needs the values in another format than the fields hold.
- Fix: for a few fixed items, put one `HtmlEmbed` per item (element
  builder, setting key `code`) with that item's finished JSON inside the
  Div that conditional visibility shows only for that item. Blocks whose
  condition doesn't match are not published at all. For blog posts, use
  field tokens in the template's head code (`set_page_freeform_code`);
  `Date` tokens work too, apostrophes still come out as `&#39;`. See
  "Page SEO through the API: what sticks and where".
- Status: workaround confirmed on staging

### 2026-11-27 · Site images exported from Figma carry the frame's overlay; a CMS image field re-hosts any URL byte for byte
- Area: mcp (Figma, CMS)
- Symptom: photos exported again from their Figma image fills looked
  brighter than the ones on the site. Separately, the same new files on
  several sites looked like one upload round per site.
- Cause: the first export took the whole Figma node, so the frame's dark
  overlay was baked into the photo, and the site's CSS has no overlay of
  its own. A CMS Image field fetches any public URL it is given.
- Fix: before replacing an image, check whether the old file has an
  overlay baked in and shows the same crop. To get the crop from the raw
  fill, use its `imageTransform` (for CROP the visible part is x `tx` to
  `tx+a`, y `ty` to `ty+d`), then resize it to the node's aspect ratio.
  Either match the old file's tone (and compare the two before
  uploading), or export Figma's own composite, which has the overlay.
  Upload each file once and pass that CDN URL to the CMS items of every
  site: the bytes came back unchanged (MD5 checked, WebP kept).
- Status: worked around

### 2026-11-27 · Migrating a Squarespace blog: link-out posts have no body, gallery images hide in `<noscript>`
- Area: mcp
- Symptom: posts read through Squarespace's `?format=json`: more than
  half had an empty `body` and no excerpt; in the others the gallery
  photos were `<img>` tags without `src`.
- Cause: a post with a `sourceUrl` only links to another publisher, and
  nothing else is stored (its `author` is whoever posted it). Gallery
  slides load by script; the real URL and the alt (= the caption) are in
  each slide's `<noscript><img>`, next to duplicate thumbnails
  (`system-gallery-thumbnail`).
- Fix: convert the body in document order. Text: clean each
  `.sqs-html-content` block down to p, headings, ul, ol, li, a, strong
  and em (flatten `<li><p>`, remove empty `<strong>`, point internal links at
  the new paths). Images: write each one as a Webflow figure
  (`w-richtext-figure-type-image w-richtext-align-fullwidth`, `<img
  loading="lazy">`, `<figcaption>` from the alt), WebP up to about 1520px
  wide, passed by public URL; the CMS re-hosts it and keeps `loading` and
  the caption. Link-out posts: the publisher as author, the source name
  and URL in their own fields, and a one-line body that links out. For
  many posts, see "Bulk rich-text content: the Designer's CSV import, not
  the API".
- Status: worked around

### 2026-11-27 · A CMS item's page can't be left out per item; an outside article's page needs a head-script redirect
- Area: mcp
- Symptom: news posts that only link to an outside article should have no
  page on the site, but Webflow publishes a page for every item of the
  collection. `data_sitemap_tool › bulk_update_items_sitemap_status`
  answered 403 "Site plan doesn't support sitemap indexing controls".
- Cause: only the whole template can be switched off. Page settings have
  no conditions, so robots or a redirect can't depend on a field. Sitemap
  controls need a paid site plan.
- Fix: start the template's head code with a script that reads the field's
  token, e.g.
  `{{wf {&quot;path&quot;:&quot;external-url&quot;,&quot;type&quot;:&quot;Link&quot;\} }}`
  (turn `&amp;` back into `&`). When it is filled, the script adds
  `noindex, follow`, sets the canonical to the article and calls
  `location.replace`. Let the cards link straight to the article. On a
  paid plan, also take these items out of the sitemap; a 301 per item in
  Site settings is the only server-side redirect.
- Status: worked around

### 2026-11-27 · Renaming a static page doesn't move links that only look like page links; the collection URL is Designer-only
- Area: mcp
- Symptom: after a page's slug was renamed, nav and footer links, a
  breadcrumb default, the 404 button and rich-text links still published
  the old path, although some had carried `w--current` like page links.
- Cause: they were typed URLs. Webflow adds `w--current` to any link whose
  URL matches the page, so it doesn't prove a page link. Imported links
  also keep `href` as a custom attribute, which overrides the link
  setting. The CMS API can't write a collection's slug.
- Fix: `set_link` with linkType page and the page id, then
  `remove_attribute` ["href"] and read the attributes back. Set component
  link props to `link_mode: page`, and rewrite links in rich text. Change
  the collection URL in the Designer (CMS › collection › Settings ›
  Collection URL › Save Collection). Then search every published page,
  `/404` included, for the old path. Use page links for internal links
  from the start. See designer.md, "Renaming a page or CMS slug breaks
  typed links".
- Status: worked around

### 2026-11-26 · The 404 utility page is reachable through the element and component tools
- Area: mcp
- Symptom: the 404 page was a bare heading, logged as "Designer only".
- Cause: a wrong guess. `list_pages` lists the 404 (`slug: 404`), and
  `data_element_tool`, `data_component_tool` and
  `data_component_props_tool` accept its page id like any page's. Only
  its page settings are limited.
- Fix: build it like any page: `insert_component_instance` `before` a
  plain element that is already in the slot (the starter's 404 section),
  set the props, then remove the old heading and add links or buttons.
  After publishing, an unknown URL must answer 404 with the new page and
  one H1. No CMS there (designer.md, "A component used on the 404 page
  can't hold a Collection List").
- Status: done

### 2026-11-26 · A Figma image node can stack several image fills; the first raw image is not the visible one
- Area: mcp (Figma)
- Symptom: a card's cover on the site was a different photo from the one
  in the design.
- Cause: the image node held four image fills. `download_assets` lists
  them as `rawImages` in fill order, and the build took the first (and
  largest), which the later fills cover.
- Fix: use the top visible fill (the last visible image in `node.fills`)
  and compare it with the node's export (`download_assets` › `export`, or
  `get_screenshot`). Check every card image this way.
- Status: fixed in that project

### 2026-11-26 · Exporting a Figma image fill at full size: get_screenshot never upscales
- Area: mcp (Figma)
- Symptom: `get_screenshot` with a large `maxDimension` returned small
  images (a 176 × 188 node), too small for sharp screens. Plugin code
  has no `fetch`, so the image bytes can't be sent out that way either.
- Cause: `get_screenshot` scales down to `maxDimension`, never above the
  node's own size.
- Fix: read the fill's real size (`figma.getImageByHash(hash)
  .getSizeAsync()`) and its `imageTransform`. On a working page, never a
  page the client looks at, make a temporary rectangle of that size with a
  copy of the paint. `get_screenshot` it, download the result, then delete
  the rectangle.
- Status: documented

### 2026-11-24 · `upload_image_by_url` gives an asset its responsive variants at once
- Area: mcp, perf
- Symptom: a hero uploaded through `create_asset` and the S3 POST still
  had no variants 19 hours later, so phones loaded a 250 KB file with no
  `srcset`.
- Cause: variants for API uploads come late or never (see "Images without
  srcset: late variants, stale props and plain Images").
  `asset_tool › upload_image_by_url` uses the Designer's own import.
- Fix: call `upload_image_by_url` with the asset's own CDN URL as the
  source: the new asset had 500–2000px variants in the same call. Point
  the image or prop at it; the page then published with `srcset`, and
  phones loaded 46 KB. It needs the Designer MCP app open (see "Designer
  MCP app link lost on the first load"). On another site, 28 plain API
  uploads got variants within a minute, most likely because that app was
  open. So open it before a bulk upload and check `variants` with
  `list_assets` first: importing again only makes a duplicate. CMS images
  don't gain from this: those set through the CMS API have no `-p-*`
  files.
- Status: worked around

### 2026-11-24 · Per-instance image loading on a component: bind `loading` and `fetchpriority` to props
- Area: mcp, perf
- Symptom: a card's image had `loading="eager" fetchpriority="high"` in
  the component. That was right on the page where it is the LCP image,
  but low on another page it competed with the hero.
- Cause: attributes inside a component are the same on every instance
  unless bound.
- Fix: add two string props, Image Loading (default `lazy`) and Image
  Priority (default `auto`). Bind them to the Image inside the component
  with `set_settings` key `attributes` (`value_binding`, source `prop`),
  and set `eager` / `high` on the one instance that needs it. Read back
  with `get_settings`; each instance published its own values.
- Status: done

### 2026-11-24 · Designer MCP app link lost on the first load; `upload_image_by_url` doubles the extension
- Area: mcp
- Symptom: the Designer link with `?app=…` loaded the Designer without the
  MCP Bridge app, so Designer tools (`designer_tool`, `asset_tool`)
  answered "Unable to connect". In a Claude in Chrome tab the link once
  went to a webflow.com 404, and once moved the tab out of Claude's tab
  group, where it could no longer be used or closed. Separately,
  `asset_name: "photo.webp"` made `photo.webp.webp`.
- Cause: the sign-in redirect drops the `?app=` part. The 404 was seen
  with Chrome signed in to another Webflow workspace; why the tab moves
  is not known. The upload tool adds the source's extension to the name.
- Fix: check which Webflow account the browser is signed in to, then open
  the same link a second time once the Designer has loaded (the Bridge
  panel shows "Connected"). If the tab leaves the group, ask the person to
  open the link; until then upload through `create_asset` and list the
  images for a later `upload_image_by_url`. Give `asset_name` without an
  extension, or rename with `update_asset`.
- Status: worked around

### 2026-11-24 · Figma `download_assets` SVG exports carry the page's frame backgrounds
- Area: mcp (Figma)
- Symptom: logos exported as SVG with the Figma MCP's `download_assets`
  had a light box behind them on the site and in the favicon.
- Cause: the export includes the page: a `#F5F5F5` page rectangle and the
  fill of every parent frame come before the logo's own paths.
- Fix: delete the root-level `<rect>` lines that aren't part of the logo
  and look at the result before uploading, or export with `use_figma`
  `exportAsync({format: 'SVG_STRING'})` when the SVG is small enough to
  return. Make PNGs (favicon, webclip) with Playwright Chromium
  (`omitBackground`); macOS's own renderer ignores the masks.
- Status: worked around

### 2026-11-24 · Squarespace serves WebP under `.png` names; some fail `upload_image_by_url`; asset uploads stop at 30 MB
- Area: mcp
- Symptom: images from Squarespace's CDN named `.png` downloaded as WebP.
  `upload_image_by_url` took most of those URLs and answered "Failed to
  create asset" for the rest, also on a retry. `create_asset` for a 51 MB
  video gave an upload policy that stops at 30 MB.
- Cause: Squarespace picks the format from the `Accept` header, and sized
  formats (`?format=2500w`) are WebP whatever is asked. Why some URLs are
  refused isn't certain: seen with an extension that didn't match the
  file, and with originals over about 4 MB. The 30 MB limit
  (`content-length-range` in the policy) holds for every file type.
- Fix: download originals with `curl -H 'Accept: image/png,image/jpeg'
  '<url>?format=original'`, and import with `?format=original`. If a URL is
  refused: convert the original (`cwebp -q 85`, without `-resize` beyond
  its own size), upload it as `.webp` through `create_asset` and the S3
  POST, call `upload_image_by_url` with its CDN URL if it needs variants,
  then delete the first copy. Re-encode videos to under 30 MB. Squarespace
  videos are HLS: `ffmpeg -extension_picky 0 -i <variant .m3u8>`, with the
  audio playlist as a second input. In `?format=json`, an `assetUrl` with
  `contentType` text/html is a placeholder, not an image.
- Status: worked around

### 2026-11-23 · An MCP-built form text input is required by default
- Area: mcp
- Symptom: a hidden spam-trap (honeypot) input built with
  `data_element_builder` › FormTextInput read back `required: true`, name
  "Field", id "field". Published like that, every real submission would
  fail on a field nobody can see.
- Cause: the builder makes a new text input required.
- Fix: right after creating an input, `set_settings` `required` false,
  plus `name` and `domId`, and read them back. Then check the published
  HTML (see "Form and field names set through the API never publish").
- Status: documented

### 2026-11-23 · Turning a page-markup hero into a variant of an existing component
- Area: mcp
- Symptom: one page's hero was plain markup, different from the hero
  component in overlay, heading size, text width and an extra bar, mostly
  on combo-class elements, which a variant can't override.
- Cause: variant styles apply only to elements whose own style is the
  single class named (see "Variant overrides on a combo element never
  apply").
- Fix: give each element the variant must change its own single class
  with the same values. Set the differences with `set_variant_styles`,
  per breakpoint where needed. Put a nested instance that only the variant
  shows in a wrapper with its own class: `display: none` in the base,
  `display: contents` in the variant. Bind nested props to new outer
  props. Then insert the instance before the old markup, set its props
  and Variant (the variant id as a string), and remove the old markup.
  Instances already on other pages keep their content.
- Status: worked around

### 2026-11-23 · A `style` attribute bound to a prop only on a DOM element (Figma max-width props)
- Area: mcp
- Symptom: a max width per instance, from the Figma frame, as
  `style="--figma-size:936"` on a wrapper. On a Div Block, `set_settings`
  said `style` is "a reserved attribute name", `set_attributes` failed
  with an internal error, and the Designer refused it too.
- Cause: Webflow reserves `style` on its own elements. A DOM element
  (Custom Element) takes any attribute name.
- Fix: make the wrapper a DOM `div` (`data_element_builder` type DOM,
  `dom_tag: div`) with a class holding `width: 100%` and `max-width:
  calc(1em * var(--figma-size) / 16)`. The style API keeps that calc as
  typed, because `--figma-size` isn't a Webflow variable. Then
  `set_settings` key `attributes` with `name_static: "style"` and
  `value_binding` to a string prop whose value is the whole declaration
  (`--figma-size:936`). An empty prop means no limit. The wrapper's font
  size must be the body's (the 16 in the calc). For a text frame that
  hugs its content, add a few px: browsers draw text slightly wider than
  Figma.
- Status: worked around

### 2026-11-23 · Container queries through the style API; chips placed with cqw/cqh
- Area: mcp
- Symptom: small labels on a card had to sit at the spots in the Figma
  design and scale with the card.
- Cause: none; this records what works.
- Fix: the style API takes `container-type: size` and `cqw` / `cqh` values
  as typed (`left: calc(var(--x) * 1cqw)`, `font-size: calc(100cqh * 14 /
  650)`), so no repo CSS is needed. The container needs a fixed size
  (absolute, inset 0) and no padding, because cq units measure the
  content box. Build each label as a bare DOM element, then set its
  `style` attribute (`--x:…;--y:…`) with `set_settings` `attributes`. The
  text gets too small on phones: there, set `container-type: normal` and
  let the labels flow.
- Status: worked around

### 2026-11-20 · `bulk_update_pages` refused with 403; the single-page update works
- Area: mcp
- Symptom: `data_pages_tool › bulk_update_pages` (share settings on 3
  pages) answered 403 "Your token does not have sufficient user-level
  permissions for this action". `update_page_settings` made the same
  change straight after, with the same sign-in.
- Cause: the bulk call needs a user permission that the single one
  doesn't. The error code is `insufficient_permissions`, not
  `missing_scopes`, so the sign-in's scopes aren't the problem.
- Fix: send page settings with `update_page_settings`, one action per
  page in one call, and read each result back.
- Status: worked around

### 2026-11-19 · Sitemap indexing off adds noindex; the sitemap API publishes drafts
- Area: mcp, designer
- Symptom: (1) CMS items with Sitemap indexing turned off carried
  `<meta name="robots" content="noindex">` on the published page. (2)
  After turning their sitemap indexing back on in bulk, a few hundred
  draft items went live at the next site publish.
- Cause: (1) Webflow adds noindex to any page or CMS item whose Sitemap
  indexing is off, so the toggle can't keep an indexable page out of the
  sitemap only. (2) `bulk_update_items_sitemap_status` sets `isDraft` to
  false on the draft items it touches, so the next publish publishes them.
- Fix: to keep indexable pages out of the sitemap, leave the switch on
  and either turn Auto-generate sitemap off and paste a hand-written
  sitemap in Site settings, or serve one built from the CMS API by a repo
  script (robots.txt and a 301 on /sitemap.xml point to it). Use the
  switch only for pages that should not be indexed. Before a
  bulk sitemap-status update, send only non-draft item ids (read
  `isDraft` first), or set the drafts back to draft
  (`unpublish_collection_items` / `isDraft: true`) before the next
  publish. See also "CMS drafts stay live; unpublishing needs references
  cleared".
- Status: fixed in that project

### 2026-11-13 · Collection List conflicts: drafts, write order and the Designer route
- Area: mcp
- Symptom: `sort` and `filters` writes on new Collection Lists failed with
  "[Conflict] The operation could not be applied to the component map",
  through the API and in the Designer (Add filter, Sort +), also after a
  reload; `source`, `limit`, `offset`, classes, moves and bindings on the
  same lists took. The canvas showed "No items found".
- Cause: several, found across one build:
  - every item in the collection was a draft; the canvas renders no draft
    items and query edits conflict;
  - a list that got `source` in one call and `sort` in a later one
    refused the sort; a sort written by API made the same list refuse
    every later filter (clearing the sort let a filter take again);
  - after API query writes, the automated (browser-driven) Designer kept
    refusing a list that a person's own Designer then filtered and
    sorted without trouble.
- Fix:
  - set the items Ready to publish (`isDraft: false`, not published,
    with the person's OK) before any query write;
  - on a fresh `CMSCollection`, write `source` and `sort` in ONE
    `set_settings` call (two keys); build the item in any list and
    `move_element` it in (bindings survive). The builder refuses `source`
    at creation. `source` is an object, `{"collectionId": "<id>"}`; a
    plain string fails with "must encode a JSON object or array";
  - a sort already there blocks filters: clear it (`set_settings` key
    `sort`, `clear: true`) first, or set filter and sort together in the
    Designer;
  - `limit` (a static number) and `offset` write fine: "newest, then the
    next three" is two lists on one sort, the second with `offset: 1`;
  - a Reference filter's value is the item id as a string (an object is
    rejected);
  - when the Designer refuses too: add a new Collection List in the
    Designer (select the parent first, or it nests inside the selected
    list), set source, filter and sort there, then move the item content
    in through the API, class the list, hide its Empty State and remove
    the old list. Or create the page with `duplicateOf` from a page that
    already has the filtered lists: filters, sort and item links survive;
  - a refused API write can leave a list that the Designer refuses as
    well. Safest order: build the empty lists through the API, set source,
    filter, sort, limit and skip in the Designer before any API query
    write, read them back, then move the bound cards in. If the Designer
    is only free later, leave the sort as a manual step and don't try it
    through the API first;
  - "current item" filters read back as `filters: []`; check them on the
    published page. See also "Collection List query writes: intermittent
    conflicts, one key at a time".
- Status: worked around

### 2026-11-13 · Webflow Form Blocks through the importer: names, ids, buttons and placeholders
- Area: mcp
- Symptom: importing a `<form>` with native fields made a real Form Block
  (FormWrapper › FormForm, Success and Error states), but: the form was
  named "Html Form", every select "Field", every input got the same id
  `field`, fields took the `name` attribute instead of `data-name`, label
  `for`, radio `value` and `<option>`s were dropped, `<button
  type="submit">` became an empty Form Button (children dropped), and a
  checkbox came wrapped in an extra inline label holding its name. A
  `<div>` wrapping the `<form>` landed one level off: the form's classes
  went on FormWrapper, FormForm had none, extra divs became siblings.
  Fields have no `placeholder` key (`set_attributes placeholder` is an
  internal error); `set_attributes` on Success/Error messages, and on
  imported labels and inputs inside a page-shell slot, failed with
  "[Conflict] … component map".
- Cause: the importer maps form markup to Webflow's form elements with
  their own settings; a field's DOM id follows its Name unless set
  explicitly, so renaming a field rewrites its id.
- Fix: import the `<form>` alone (or move classes: FormWrapper → wrapper
  classes, FormForm → form classes). Then `set_settings` `name` on the
  FormWrapper and on every field (the data-name values), and `domId` on
  every field last, with a per-form prefix (one batch of ~27 ops worked).
  Check the published `data-name` and `name` afterwards (see "Form and
  field names set through the API never publish"). Checkbox: `set_text`
  the FormInlineLabel and remove the extra text. Submit: a DOM `button`
  built with `data_element_builder`, children or a button component
  instance moved in. Placeholder: remove the field and import a lone
  `<input>`/`<textarea>` with the new placeholder into its cell; inside a
  form it arrives as a real form field. Inside a slot, set attributes at
  creation with the builder's `set_attributes` field (not `settings`);
  later writes fail there. Two forms with the same fields: build one,
  make it a component, `duplicate_component` (names, data-names, required
  flags, classes and attributes are copied; element ids are re-keyed with
  the new component id's prefix and stable after), then rename the form
  and re-id the fields. Label `for` and Success/Error attributes may
  still be Designer steps.
- Status: worked around

### 2026-11-12 · Importing buttons and form controls: `<i data-wftag>` stand-ins
- Area: mcp
- Symptom: the WHTML importer turns `<button>` into a Link and rejects or
  rewrites form controls. Custom stand-in tags (`<wf-button>`,
  `<wf-input>`) were silently unwrapped: classes and attributes gone,
  only the children kept.
- Cause: the importer keeps known tags only; `<i>` and `<dialog>` survive
  as DOM elements with classes, attributes and block children, unknown
  tags are unwrapped. A `<span>` inside an `<i>` becomes the text
  "##INLINE0##".
- Fix: before importing, write each `<button>`, `<input>`, `<select>`,
  `<option>`, `<textarea>`, `<form>` and `<label>` as `<i
  data-wftag="<tag>" …>` (spans inside them as `<div>`). Inputs are void:
  emit `<i data-wftag="input" …></i>` before rewriting closing tags, or a
  label wrapping its input stays open and the parser re-opens it in
  every following block. After the import, per element `set_tag` to the
  data-wftag value and `remove_attribute data-wftag`; count tags
  afterwards.
- Status: worked around

### 2026-11-11 · Webflow rewrites an Image's `sizes`; a DOM `<img>` keeps its own
- Area: mcp, perf
- Symptom: after a full-width hero Image got a combo class and sibling
  images through the API, the next publish changed its `sizes` to
  `(max-width: 479px) 100vw, 239px`, so desktop loaded the 500px variant
  (blurry). Images created by API, and assets uploaded by API, published
  with no `srcset` at all until used in the Designer. `set_attributes`
  refuses `srcset`, `sizes`, `width` and `height` on an Image ("internal
  error"). A `<video poster>` can't offer sizes either, so every phone
  loaded the full poster (the LCP).
- Cause: Webflow recomputes an Image's `sizes` itself (probably when a
  Designer tab renders the page) and makes responsive variants in the
  Designer; those attributes are reserved on Image elements.
- Fix: for a hero or any image whose `srcset`/`sizes` matter, build a DOM
  element (`data_element_builder` type DOM, `dom_tag: img`) with a class
  and plain attributes: `src`, `srcset` (the asset's existing `-p-###`
  variants, or sizes you uploaded), `sizes`, `width`, `height`, `alt`,
  `loading`, `fetchpriority`. Webflow doesn't rewrite a DOM element's
  attributes. For a video hero, put a DOM `<img>` under the video (a
  portrait crop for phones through `sizes`) instead of a poster. Cost:
  the picture changes by editing attributes, not with the image picker.
  After any publish touching a full-width image, check its published
  `sizes` and `currentSrc` at desktop width. A stale CDN copy of the page
  can answer for a minute after a publish: compare the "Last Published"
  comment before judging.
- Status: fixed in that project

### 2026-11-10 · A desktop app session didn't load the repo's Webflow MCP server
- Area: mcp
- Symptom: in the Claude desktop app (Code tab), the repo's `.mcp.json`
  server (`webflow-<slug>`) was missing from the session's tools, although
  `claude mcp list` in the repo showed it connected. The only Webflow
  tools were the account-wide claude.ai connector, which after being
  re-authorised reached another client's site. Reconnecting it didn't
  change what an already open session could reach.
- Cause: that desktop session loaded claude.ai connectors but not the
  project's `.mcp.json` server, and the account connector keeps the token
  it started with.
- Fix: never fall back to the account-wide connector (AGENTS.md › Webflow
  MCP connection). Run the Webflow work through the CLI in the repo
  folder, which loads the repo's server, e.g. `claude -p '<task>'
  --allowedTools "mcp__webflow-<slug>__data_sites_tool,…"`, starting with
  a list-sites check that returns only this site.
- Status: worked around

### 2026-11-09 · CMS field groups can be written through the API
- Area: mcp
- Symptom: a person asked for every collection's fields to be grouped in
  the CMS editor; the build notes had no step for it.
- Cause: field groups are new in Webflow.
- Fix: `data_cms_tool › update_collection_field_groups` with the full
  ordered list of `{displayName, description?, fieldIds}` (ids from
  `get_collection_field_groups › groupableCollectionFields`; Name and Slug
  can't be grouped). The write's response doesn't show the groups: read
  back with `get_collection_field_groups › collectionFieldGroups`. Group
  by page section (Core, Hero, …, SEO), and give every new collection its
  groups in the same batch as its fields. Re-apply groups after
  re-creating a field.
- Status: worked

### 2026-11-09 · A phone link set to "tel:…" publishes as `tel:835:…`
- Area: mcp
- Symptom: after `set_link` `linkType: phone` with `tel:<number>`, the
  read-back showed `tel:<number>` but staging published
  `href="tel:835:<number>"` (broken) on every page and component that
  had it. Separately, every imported phone link still carried a custom
  attribute `href="tel:<old number>"` next to its link setting, which
  overrides a new link value in the published HTML.
- Cause: a phone link adds `tel:` itself, and a value that already starts
  with `tel:` is mangled on publish. The WHTML importer copies `href` into
  a custom attribute as well as the link setting.
- Fix: pass the bare number in international form (`+1…`); it publishes
  `tel:+1…`. Then `remove_attribute ["href"]`, query `attribute_name:
  href` to confirm none is left, and after the publish grep the HTML for
  `tel:835`. To find the old number in text, `element_filter.text` finds
  the String nodes and `set_text` works on them.
- Status: fixed in that project

### 2026-11-07 · A publish from an old Designer tab left API style changes off staging
- Area: mcp
- Symptom: after classes were changed through the API (and read back
  fine), a person published and staging still served the old CSS for
  them; earlier API changes were on staging.
- Cause: most likely the publish came from a Designer tab opened before
  the API writes, which publishes the state it has loaded.
- Fix: reload the Designer before publishing after API style changes, or
  publish through the API (`publish_site` with
  `publishToWebflowSubdomain: true`). After every publish, check the
  published stylesheet for the changed rule.
- Status: fixed in that project (published through the API)

### 2026-11-06 · Radios and checkboxes built through the MCP: native style, a lagging name, a label that won't go
- Area: mcp
- Symptom: a radio added with `data_element_builder` › FormRadioInput
  published as a native radio, and with `name="radio-2"` although
  `set_settings` › `groupName` read back the group's name, so it wasn't in
  the same group as the existing radios. A radio's `value` takes no CMS
  binding, and a `name` attribute fails (OPERATION_FAILED). Swapping
  radios for checkboxes: FormCheckboxInput makes a whole field (wrapper,
  input, a label "Checkbox"); `remove_element` on that placeholder label
  fails with OPERATION_FAILED on every retry, and the checkbox publishes
  native too.
- Cause: Radio and Checkbox Style (Default / Custom) aren't in the API;
  the published `name` comes from the input name, which caught up with
  `groupName` only later; the API won't delete a form field's own label.
- Fix: set Style → Custom in the Designer on each new radio or checkbox.
  After setting `groupName`, check `query_elements` › `input.inputName`
  and the published `name` before relying on it. Put a CMS value in an
  attribute instead (e.g. `fs-list-value` bound through `set_settings` ›
  attributes › `value_binding`). To swap a radio for a checkbox:
  `move_element` the old label after the new input, move the placeholder
  label into the old radio's wrapper, then remove that wrapper; the
  placeholder goes with it.
- Status: worked around

### 2026-11-06 · Page folders and duplicated pages through the API
- Area: mcp
- Symptom: `designer_tool` › `create_page_folder` made a folder with slug
  `untitled`. `data_pages_tool` › `bulk_update_pages` with
  `parentFolderId` and `slug` changed the slugs but left every page in its
  old folder, so they briefly published at the wrong paths. Separately,
  `create_page` with `duplicateOf` copied the elements but not the page's
  head code (a `noindex` meta was lost).
- Cause: `create_page_folder` takes only a name; the bulk endpoint drops
  `parentFolderId`; duplication copies the DOM only.
- Fix: set the folder's slug with `update_page_settings` on the folder id;
  move pages one at a time with `update_page_settings` `parentFolderId`
  and read back `publishedPath` (this corrects "API gaps met building a
  home page": pages can be moved into a folder, one by one). After a
  duplicate, copy the head code with `set_page_freeform_code` and read it
  back.
- Status: worked around

### 2026-11-06 · Tabs fade durations aren't in the data API
- Area: mcp, js
- Symptom: setting a Tabs element's Fade In / Fade Out durations to 0:
  `get_settings` on the Tabs wrapper lists only domId, visibility and
  attributes.
- Cause: the data API doesn't expose the Tabs element's own settings.
- Fix: set them in the Designer (a manual step), or have a module set
  `data-duration-in="0"` and `data-duration-out="0"` on the Tabs root at
  runtime: Webflow's tabs script reads them on each click. Don't add them
  as custom attributes in Webflow: Webflow writes the same attribute names
  itself.
- Status: worked around

### 2026-11-06 · Building a page in a slot: placeholders first, then builder elements
- Area: mcp
- Symptom: inside a page-shell component's slot, `set_attributes` on
  imported elements fails, imported `<img>` lose their asset and
  attributes, `<button>` becomes a Link, and icons should be component
  instances, so a plain WHTML import of a prototype section can't be
  finished afterwards.
- Cause: the importer, slot and attribute limits elsewhere in this file.
- Fix: import each section with an empty `div[data-todo="<kind>-<n>"]`
  wherever an image, icon, component button or `<button>` goes; find them
  with `query_elements` `attribute_name: data-todo`; build next to each
  placeholder: Images with `data_element_builder` (asset, class and
  attributes at creation all stick in the slot),
  `insert_component_instance` "before" the placeholder (then set props; a
  variant is its id as a string), DOM buttons with their attributes at
  creation and the placeholder's children moved in (instances move too);
  then remove the placeholders. Bare `data-*` attributes need a value in
  import markup, including one at the end of a tag. Before hand-building
  an icon, check the component list for an icon component.
- Status: worked around (a whole home page built this way)

### 2026-11-06 · Refresh the Webflow snapshot after every variables batch
- Area: mcp
- Symptom: classes built from `wf:styles`' `styles-plan.json` were
  missing background and hover colours (11 properties); nothing in a
  class's `rules` said so. A regenerated style guide showed old variable
  counts and modes and was missing new colours and modes.
- Cause: `wf:styles` drops any declaration whose variable isn't in
  `webflow-snapshot/variables.json` and only lists it in the plan's
  top-level `checkFirst`; the style guide generator reads the same
  snapshot. The snapshot predated the batch that created those
  variables.
- Fix: after each variables batch, rebuild the snapshot from a fresh
  `get_variables` read (all modes per collection) before running
  `wf:styles` or generating the style guide, then
  `pnpm check:style-guide`. Always read `checkFirst` before building
  classes and put back each property whose variable now exists. Better
  upstream: have `wf:styles` keep the property with a warning.
- Status: worked around (upstream candidate for `wf:styles`)

### 2026-11-05 · A CMS Image field can't bind to a text prop (video poster)
- Area: mcp
- Symptom: binding a video component's poster URL (a string prop) to a
  collection's Image field returned `Incompatible binding: CMS field …
  cannot bind to target`; the template published `poster=""`.
- Cause: an Image field binds only to image settings and image props; a
  `poster` or `src` attribute takes a string.
- Fix: add a Link field that holds the asset's CDN URL and bind it to the
  prop. Per-breakpoint `<source>` URLs work the same way. An item that
  leaves the field empty publishes `<source … src="">`, which the browser
  skips; hiding it needs a Designer condition ("… is set").
- Status: worked around

### 2026-10-27 · CMS drafts stay live; unpublishing needs references cleared
- Area: mcp
- Symptom: a CMS item set to draft weeks earlier was still on the live
  site through several full publishes. `unpublish_collection_items`
  returned 409 "still being referenced by" another item. Once that was
  cleared, the API reported the item not live and staging returned 404,
  but the custom domains kept serving it until their next publish.
- Cause: a site publish skips draft items instead of removing their live
  version; unpublish refuses while a live item references the item; the
  custom domains drop the page only when they are published. The API
  also reports live items with saved, unpublished edits as
  `isDraft: true`, so `isDraft` alone doesn't mean abandoned.
- Fix: find live drafts by comparing `isDraft` and `lastPublished` with
  the live URL, and compare the live page with the CMS text before
  calling an item abandoned. To remove one: clear the references to it,
  publish the referencing items, unpublish it, then publish the custom
  domains. Edits to an item left in draft never publish.
- Status: worked around

### 2026-10-27 · Redirects and robots.txt have no API below Enterprise
- Area: mcp
- Symptom: `GET /v2/sites/{id}/redirects` and `/robots_txt` returned 403
  `not_enterprise_plan_site`; the MCP has no redirect tool. Webflow's
  login page also refused the built-in browser (bot check), so the Site
  settings UI couldn't be driven either.
- Cause: plan gating, and bot protection on the Webflow login.
- Fix: write redirect changes as a sheet for a person to enter in Site
  settings, then check the result over HTTP with `pnpm wf:redirects test`
  (first hop only, no follow).
- Status: worked around

### 2026-10-09 · A Block can't become a heading; build a DOM heading with DOM spans
- Area: mcp
- Symptom: an SEO heading map asked for H3s on a CMS template's wrapper
  div (a bound value and a unit inside) and on a bound paragraph.
  `set_tag` refuses `h3` on a Block ("Valid tags: div, header, footer,
  nav, main, section, article, aside, address, figure"), and a Heading
  element can't hold child elements.
- Cause: each Webflow element type has a fixed set of tags.
- Fix: build a DOM element with `dom_tag: "h3"` and the same classes, with
  DOM `span` children: a DOM span has a bindable `text` setting, so CMS
  fields bind to it (a Text Span can't), and the HTML stays valid. A
  single-line title just becomes a Heading element with the same class.
  Keep the same classes and nesting depth so em sizes don't change, and
  compare the boxes at three widths afterwards. An empty bound element
  gets `w-dyn-bind-empty` (`display: none`), so it needs no "is set"
  condition.
- Status: fixed in that project

### 2026-10-08 · Form and field names set through the API never publish
- Area: mcp
- Symptom: an input published `name="field"` after `set_settings` set its
  name twice and after a rebuild with the element builder; `get_settings`
  and `query_elements` read the new value back every time. Forms
  published `data-name="Email Form"` / `"Html Form"` while the API read
  back their new names, so the submissions of every form landed in one
  form in the backend. Placeholders can't be set at all (`placeholder` is
  a reserved attribute).
- Cause: the API writes the value the Settings panel shows, not the one
  publishing uses. The Designer saves only when the typed value changes,
  so retyping the value it already shows does nothing.
- Fix: name forms and fields, and type placeholders, in the Designer,
  typing a value that differs from the one shown (or build the input
  there). Check the published `data-name` and `name` after any form import
  or build; `pnpm wf:html` reports `name="field"`.
- Status: worked around

### 2026-11-02 · IX2 is invisible to the MCP; `data-w-id` is not an attribute
- Area: mcp, designer
- Symptom: a plan said "remove the IX2 `data-w-id`" on one element, but
  `query_elements` finds no such attribute, and `data_interactions_tool`
  lists only IX3. An inventory made through the MCP found 1 IX2
  interaction; the site had 15 (dropdowns, the menu, pop-ups, hovers).
- Cause: `data-w-id` is the element's own Webflow id, written at publish
  only because an IX2 event targets it. The MCP has no IX2 read or write.
- Fix: read IX2 from the published `webflow.achunk.*.js` that contains
  `eventTypeId` (events, selectors, `originalId` page or element, action
  lists). Removing an IX2 event is a Designer step (Interactions panel).
  Class-scoped events (`appliesTo: "CLASS"`) animate every element with
  the class, not just the one carrying `data-w-id`.
- Status: documented
- Found by: claude

### 2026-10-30 · Breakpoint auto-modes: link them in the Designer, never through the API
- Area: mcp
- Symptom: `set_style_variable_mode` on `body` at medium/small/tiny, and
  `create_variable_mode` with `breakpoint_id` for a second collection,
  failed with "[Conflict] The operation could not be applied to the style
  block store" (BATCH_FAILED), with or without the Designer connected and
  also for a brand-new collection. The Designer then gave the same
  Conflict, and neither the API nor the Designer could remove the entries
  (they stayed even after their collection was deleted, and a publish
  didn't clear them).
- Cause: `create_variable_mode` with `breakpoint_id` writes an entry on
  Body at each breakpoint (`---mode--collection-<id>: mode-<id>`) that
  compiles to an inert custom property and locks Body's variable-mode
  slots there. Linked in the Designer, the same read-back appears, but the
  published CSS redeclares the variables per breakpoint, and two
  collections (Typography Role and Layout) both took auto-modes. So the
  API stores something the read-back doesn't show; "Only one collection
  can take breakpoint auto-modes" was this.
- Fix: create the modes through the API without `breakpoint_id`, then
  link them to Tablet / Mobile Landscape / Mobile in the Designer. A site
  already stuck: restore a backup from before the API auto-modes and
  recreate the variables (only Webflow can clear the entries otherwise).
  A class can still take variable modes at breakpoints through the API.
  The API has no call to attach a breakpoint to an existing mode, nor to
  delete or rename modes.
- Status: worked around (backup restore and Designer linking)
- Found by: claude

### 2026-10-30 · The style API rejects `-webkit-box-orient` and drops `-webkit-line-clamp`
- Area: mcp
- Symptom: `create_style` for a clamped title failed ("Invalid style
  property -webkit-box-orient"); without it the class was created but
  `-webkit-line-clamp: 2` was silently missing from the result.
- Cause: the style API only knows the Designer's properties; line clamp
  isn't one.
- Fix: the class holds `display: -webkit-box` and `overflow: hidden`; the
  clamp and orient are repo CSS (`repo-css: designer-cant`). Read every
  style back after a create: a dropped property gives no error.
- Status: fixed in that project's repo CSS
- Found by: claude

### 2026-10-30 · The Body element takes no class through the API; imported images publish lazy
- Area: mcp
- Symptom: `set_style` on a page's Body answered "This element doesn't
  support styles"; `set_attributes` with `width` / `height` on an Image
  failed ("An internal error occurred") while `data-*` and `loading`
  worked. Imported images published `loading="lazy"`, so the fixed nav's
  logo was 0px high until it loaded.
- Cause: API limits; Webflow's default image loading is lazy.
- Fix: put a page-level base class on a wrapper div instead of Body; size
  logos by their class (`aspect-ratio`, see designer.md "A lazy image with
  no width/height takes no space until it loads") and set the first
  screen's images to `loading="eager"` through `set_attributes`.
- Status: worked around
- Found by: claude

### 2026-10-29 · Rich-text images publish eager; `loading="lazy"` written through the CMS API is kept
- Area: mcp, perf
- Symptom: on a blog template both body images (233 and 169 KB, no
  `srcset`) loaded before the first paint and held the mobile LCP (the
  lead paragraph) at 4.5 s.
- Cause: Webflow publishes rich-text `<img>` without a `loading`
  attribute, and the Designer and CMS editor have no setting for it.
- Fix: write the rich-text field through the CMS API with
  `loading="lazy"` on each `<img>`: it is stored and published as written.
  Images an editor adds later in the CMS editor are eager again, so do it
  for long posts with several images, or keep the first body image below
  the lead.
- Status: worked around
- Found by: claude

### 2026-10-29 · Collection List query writes: intermittent conflicts, one key at a time
- Area: mcp
- Symptom: `filters` (Switch `isOn`, Option `equals`) and `sort` writes on
  fresh body-level Collection Lists failed with "[Conflict] The operation
  could not be applied to the component map", the same in the Designer
  for one Switch filter. `source`, classes, attributes and the item's
  bindings took. Some writes reported "applied" and read back `[]`. Over
  one day the same writes failed on one page and took on another, failed
  site-wide in the afternoon (even `sort` on a new list on a blank page,
  before and after a Designer reload), and then took again on rebuilt
  lists. A list that refused once kept refusing later query writes.
- Cause: unknown, Webflow-side and intermittent; having the page open in
  the Designer made no difference.
- Fix: write `source` first, then each of `sort`, `limit`, `filters` in
  its own `set_settings` call (one key per call, never two lists in
  parallel), and read each back; try filters last so a failure can't block
  the rest. A list that refused once: rebuild it rather than retry. Make a
  new list at body level, write source and sort, `move_element` the bound
  children from the old item into the new one (bindings are kept), copy
  the list and item classes and attributes, move the list into place and
  remove the old one. If it keeps failing, leave the filter as a Designer
  step and mark the unfiltered list on the page so it isn't missed. Value
  shapes the API checks: Switch `{"fieldSlug", "operator": "isOn"}` (or
  `isOff`; `equals` is rejected), Option `{"fieldSlug", "operator":
  "equals", "value": "<option id>"}`, sort `{"fieldSlug", "direction":
  "ascending"}`. See also "Collection List writes fail inside a slot or a
  component".
- Status: worked around
- Found by: claude

### 2026-10-29 · Collection List date filters: the value shape, and a filter and a sort refuse each other
- Area: mcp
- Symptom: upcoming and past event lists. A DateTime filter took only
  `greaterThanOrEqual` / `lessThanOrEqual` and failed "requires a valid
  DateFilterValue object" for `{"type":"now"}`, absolute dates and other
  guesses. With the right shape, on six fresh lists, whichever of filter
  and sort was written second failed with "[Conflict] … component map", in
  either order and in one write; replacing a filter with a filter, or a
  sort with a sort, took.
- Cause: unknown, Webflow-side. The shape comes from the Designer API
  docs.
- Fix: the value is relative: `{"amount": 0, "unit": "days", "direction":
  "past"}` (`unit` days/weeks/months/years; `amount: 0` is today, stored
  as `direction: "past"`). Upcoming: end date `greaterThanOrEqual` amount
  0; past: end date `lessThanOrEqual` amount 1 past (ended by yesterday,
  so an event ending today is upcoming only). Write the filter through the
  API and leave the sort as a Designer step.
- Status: worked around (sort by hand)
- Found by: claude

### 2026-10-29 · Removing a Collection List's Empty State deletes the whole list
- Area: mcp
- Symptom: `remove_element` on the Empty State (DynamoEmpty) of two lists
  reported success; afterwards both lists, with their bound cards, were
  gone from the page. An Empty State left in place showed a grey 10px
  frame around a custom empty card.
- Cause: the API removes the Empty State's parent Collection List with it.
  The grey frame is webflow.css: `.w-dyn-empty { background-color: #ddd;
  padding: 10px }`.
- Fix: never remove an Empty State through the API. Give it a class with
  `display: none`, or one with padding 0 and a transparent background
  around the custom empty content.
- Status: worked around
- Found by: claude

### 2026-10-29 · Images without srcset: late variants, stale props and plain Images
- Area: mcp, perf
- Symptom: images uploaded through the assets API had size 0 and no
  variants, so heroes published without `srcset`; about 40 minutes later
  all of them had variants (500–2000px) and the component image props
  published with `srcset` on the next publish. A plain Image element set
  while its asset had no variants kept publishing without `srcset`, also
  after `set_image_asset` with the same asset. Separately, image props on
  two components published full size without `srcset` (~1.2 MB of
  oversized images on mobile) although the assets had variants and the
  props were set after them.
- Cause: Webflow makes the variants asynchronously. A component image prop
  resolves them at publish; a plain Image seems to keep what it had when
  it was set. The stale props: unknown.
- Fix: check `get_asset` for variants before asking a person to re-pick an
  image (`size` stays 0 even with variants); wait and republish first. A
  plain Image set too early needs a re-pick in the Designer, or set it
  after the variants exist. For a prop without `srcset`, set it to `null`,
  then to the asset id again (`set_component_instance_prop_values`), and
  publish. Check the published `<img>` for `srcset` after setting any
  image. See "API-uploaded assets stay size 0 and don't render in
  components".
  Seen again: a new Image built with `data_element_builder` on an
  API-uploaded asset that already had variants published without
  `srcset`, also after `compress_assets` (WebP, same asset id) and
  `set_image_asset`; what remains for plain Images is a re-pick or upload
  in the Designer, or a fresh copy made with `upload_image_by_url` (see
  "`upload_image_by_url` gives an asset its responsive variants at once").
  `compress_assets` replaces the file in place and keeps the
  asset id, which is useful on its own.
- Status: worked around
- Found by: claude

### 2026-10-29 · WHTML-imported Images and blocks refuse attributes; build them instead
- Area: mcp
- Symptom: `set_attributes` (`data-*`, `loading`) on imported Images,
  after `set_image_asset` in the same batch, reported success and stored
  nothing; retried alone, it failed with "[Conflict] … component map". On
  an imported section, `set_attributes` and `set_settings` key
  `attributes` both read back `[]`. The same writes on other elements
  took.
- Cause: unknown, on elements made by the WHTML importer.
- Fix: build elements that need attributes with `data_element_builder`:
  Images (type Image, `set_image_asset`, then `set_attributes`) took
  `data-*` and `loading` at once; for a block, wrap it in a DivBlock made
  with the builder and put the attribute there. Read attributes back after
  every write; "success" is not proof. Check the scope first: two Images
  inside a component definition refused attributes until the call passed
  `scope_component_id`; then `loading="lazy"` applied, read back and
  published.
- Status: worked around
- Found by: claude

### 2026-10-29 · Imported form controls: build forms as DOM elements
- Area: mcp
- Symptom: a filter toolbar imported with `data_whtml_builder`: every
  label published `for=""` (clicking a pill didn't check its radio), the
  `checked` on the default radio was dropped, labels were bold, a
  read-only input was grey, and the form wrapper shrank to 200px in a
  centred column. The page also loaded Cloudflare Turnstile.
- Cause: the importer drops `for` and `checked`; webflow.css gives `label`
  `font-weight: bold; margin-bottom: 5px` and `.w-input[readonly]` a grey
  background that outranks one class; the class-less `.w-form` wrapper
  shrinks in a flex column and keeps `margin-bottom: 15px`. A Webflow form
  block on a page loads Turnstile.
- Fix: for search and filter controls that never submit to Webflow, skip
  the form block: build them with `data_element_builder` type DOM (tags
  form, label, input, select, option, button; attributes and option text
  through `set_settings` `attributes` and `text`). They publish exactly as
  written, keep Finsweet working and don't load Turnstile. With a form
  block: `set_attributes` `for` and `checked` after the import (give the
  inputs unique ids), reset `label` weight and margin on the class, a
  combo for the read-only background, and a class with a width on the
  form wrapper. Options for a DOM `select`: append each `<option value>`
  in its own WHTML action (one root per action; a wrapper div isn't valid
  in a select); it arrives as a DOM `option` with its value kept. Set the
  select's `id`, `name` and `fs-*` attributes at creation with the
  builder's `set_attributes`, which sticks inside a page-shell slot.
- Status: worked around
- Found by: claude

### 2026-10-29 · Section ids refused after import; import the id instead
- Area: mcp
- Symptom: on a page made with `duplicateOf`, three sections imported
  without ids then refused every id write: `set_dom_id` and `set_settings`
  key `domId` failed with "[Conflict] … component map", `set_attributes`
  `id` with "An internal error occurred". Other writes on the page took.
- Cause: unknown, Webflow-side.
- Fix: import ids with the section in the first place. To add one later,
  import an empty `<section class="…" id="…">` next to the built one (the
  importer keeps these ids), `move_element` the content into it and
  remove the id-less section. Read ids back with `query_elements`
  (`attribute_name: "id"`).
- Status: worked around
- Found by: claude

### 2026-10-29 · A list inside a component's rich-text prop can't get text through the API
- Area: mcp
- Symptom: an accordion answer (a rich-text prop) needed a bulleted list.
  `data_whtml_builder` into the prop failed; `data_element_builder` with
  `BY_CUSTOM_TAG` `ul` made a List with three default items whose `li`
  children took no `set_text`; `query_elements` can't see inside the
  prop.
- Cause: text inside a rich-text prop is reachable only as the whole prop
  value (`rich_text_inner_text`: plain paragraphs and line breaks).
- Fix: set the paragraphs with `rich_text_inner_text` (a blank line
  between items), then a person selects them in the Designer and clicks
  the bulleted-list button. Setting the prop value again also clears a
  half-built list.
- Status: worked around
- Found by: claude

### 2026-10-29 · calc() with variables: one computed variable with a value per mode
- Area: mcp
- Symptom: many class values like `calc(<section padding> * -1)` or
  `calc(<nav height> + 3.5em)`, which the style API collapses to the first
  variable (see "Style values containing `var()` collapse to one
  variable"). `create_size_variable` and `update_size_variable` with
  `custom_value` failed with "An internal error occurred", even for
  `calc(100vh - 60px)`.
- Cause: the style API keeps one variable per value, and `custom_value`
  is still refused through the MCP (AGENTS.md › Webflow MCP limits: the
  variables JSON import is the other route).
- Fix: one Size variable per calc, in the same collection as its inputs,
  with static values: Base plus its own value in every breakpoint mode,
  each worked out from the input's value in that mode. Negative values are
  accepted. Bind the class property with `variable_as_value`; the
  published CSS declares the variable per breakpoint, so it follows the
  breakpoint. The values are copies, not formulas: name each variable
  after its input (`Calc/Nav Height + 3.5em`) and update it when the input
  changes.
  Update: `create_size_variable` with `value: {type: "custom", value:
  "calc(100% - var(--…))"}` (the shape `get_variables` returns, not the
  `custom_value` field) was accepted and read back in every mode; a mode
  can still take a static value. Try it before the copied-value
  workaround or the JSON import. (AGENTS.md › Webflow MCP limits needs
  the same correction.)
- Status: worked around
- Found by: claude

### 2026-10-29 · Gradients with variables: literal colours, and check every variant
- Area: mcp
- Symptom: `linear-gradient()` values using colour variables. A gradient
  with `var()` keeps only its first variable, and a Color variable can't
  hold a gradient.
- Cause: the style API collapses any value containing a variable to a
  binding; Color variables are single colours.
- Fix: `update_style` `background-image` with the variables' literal
  values (for a fade to the page colour, the colour that mode resolves to
  in that section). The gradients don't follow a palette change, so note
  them or bind the stops in the Designer. Setting it on a class a
  component's variants share reaches every variant that doesn't override
  it: check each with `get_variant_styles` and set `background-image:
  none` with `set_variant_styles` where needed.
- Status: worked around
- Found by: claude

### 2026-10-29 · Fonts through the API: the upload, the second host, and the licence
- Area: mcp, perf
- Symptom: fonts left for the Designer because Google Fonts can't be added
  through the API; once uploaded through the API, the published CSS loaded
  them (and the starter's font) from
  `webflow-files-prod.global.ssl.fastly.net`, although `create_font`
  returned a `hostedUrl` on `cdn.prod.website-files.com`.
- Cause: the font API stores new fonts on that host, as it does replaced
  ones (see "Replacing a font through the API moves it to another host");
  the `hostedUrl` in the result is not the URL that publishes.
- Fix: download the files and upload them as custom fonts: `create_font`
  (family name exactly as the typography family variables name it; `axes`
  for a variable font, which publishes as `font-weight: 300 900`), then
  POST the returned `upload.fields` plus `file` as multipart to
  `upload.url` (201 = done), publish, and check the `@font-face` in the
  published CSS and `document.fonts`. Add a `preconnect` (crossorigin) to
  the fastly host in loader piece 1, not a preload. Licence first: OFL
  fonts may be subset; some foundry licences (e.g. Fontshare's FFL) forbid
  subsetting and format conversion, so upload their own woff2 as is. Keep
  the originals and licence texts with the project's assets.
- Status: worked around
- Found by: claude

### 2026-10-29 · Bound CMS dates have one format; links to the current item are Designer-only
- Area: mcp
- Symptom: every date binding (text, DOM span, custom attribute) published
  as "October 7, 2025" with no time; card links set through the API
  published `href="detail_<collection>"` or the collection's list page.
- Cause: the binding has no format field, and the link setting has no
  "current item" target.
- Fix: date formats and links to the current item are Designer steps. A
  script that reads a bound date must parse that format and treat it as
  wall time in the site's time zone: Webflow can't publish a date with its
  offset.
  A date field can be bound through the API: `set_settings` key `text`
  with a `cms` binding (collection and field id from
  `get_bindable_sources`). It publishes in the default format, "MMMM D,
  YYYY" ("August 25, 2026"), which Finsweet's `fs-list-fieldtype="date"`
  parses, so a hidden bound text can carry a full date for sorting.
- Status: open (Designer steps)
- Found by: claude

### 2026-10-29 · A plain element in an empty slot without a person
- Area: mcp
- Symptom: a static page and a CMS template were empty bodies inside a
  page-shell component; the API can't build into an empty slot (see
  "Slots: the MCP can work beside a plain element, never start one"), and
  a CMS template can't be made with `duplicateOf`. A page made with
  `duplicateOf` published with the source page's H1 and content inside
  `main`, although `get_all_elements` showed the slot empty.
- Cause: `insert_in_slot` takes component instances only; a duplicate
  copies the slot content too, and the page tree read doesn't descend into
  slots ("Filled slots read back empty").
- Fix: make a blank helper component whose root is a plain div, put it in
  the slot with `data_component_builder` `insert_in_slot`, then
  `unlink_component_instance`: a plain div is left in the slot, and the
  builders work `before` it. Remove the div when the page is built, and
  the helper component when no page needs it. Update 2026-12-02:
  `insert_in_slot` with an `element_schema` puts a plain element straight
  into an empty slot, so try that first; no helper is needed. When the
  slot only needs a component instance, `insert_in_slot` takes the
  instance itself. On a duplicated page, find
  the copied content with `query_elements` and remove it, or use it as
  the anchor.
  Seen again moving content into the slot on many pages: every
  `move_element` form into an empty slot failed ("Anchor element not
  found", "Cannot append an element to a component instance"); once a
  slot holds something, `before` / `after` / `append` on it work. Don't run
  MCP writes while a person edits the same pages: concurrent edits change
  element ids.
- Status: worked around
- Found by: claude

### 2026-10-28 · Component prop bindings: what binds where
- Area: mcp
- Symptom: building hero, statement and fact-bar components: (1) binding
  an attribute *name* to a prop failed on a Link and on a Block root;
  (2) `text` was "not applicable" on the text Spans the importer makes
  from `<span>`; (3) `image` was not a setting key on an Image; (4) an
  image prop has no default, so the instance showed no image.
- Cause: name bindings exist only on DOM elements; importer Spans have no
  text setting; the Image's key is `assetId`; image props take no default.
- Fix: (1) a DOM `a` takes bound attribute names and values; a Block or
  Link keeps static attribute names, and their values bind. Replacing a
  Link's attribute list drops its href: set it again with `set_settings`
  key `link`. (2) a DOM `span` has a bindable `text`. (3) `set_settings`
  key `assetId` with a prop binding. (4) set the instance's image prop
  with `type: "string"` and the asset id. See "Component props: what the
  MCP can and can't wire". On a CMS template page, an instance's Link
  prop binds to a Link field with `set_component_instance_prop_values`
  `type: "bindable"`, `binding_source_type: "cms"` (untested inside
  Collection Lists). A Phone field binds as text to a Text Block
  (`<div>`), not to an importer Span: write phone numbers as `<div>` in
  import markup.
- Status: worked around
- Found by: claude

### 2026-10-28 · Large element batches time out half-applied; a new Rich Text has sample content
- Area: mcp
- Symptom: one `data_element_tool` call with 41 actions returned "The
  operation timed out"; reading back showed the first 25 applied and the
  rest not. Every `RichText` made with the element builder came with
  Webflow's sample content (headings 1–6, lists, a block quote).
- Cause: the call has a time limit and applies actions in order without
  rolling back. The builder's Rich Text is the Designer's default element.
- Fix: keep batches to about 20 actions; after a timeout, read back
  before sending the rest. Bind a new Rich Text to a rich-text prop at
  once (the prop's text replaces the sample), or remove the sample
  children. Element calls also hit the per-minute rate limit: a 58-action
  call got 429 for its last 8, and after heavy use a call of 8 removals
  got 429 for every item. Nothing is rolled back; read the result per
  action and resend only the failed ones after a minute.
- Status: worked around
- Found by: claude

### 2026-10-28 · A breakpoint mode without its own value reads back as Base's
- Area: mcp
- Symptom: after two role variables were changed in Base only, staging
  published the new value at every breakpoint, while the prototype
  snapshot still listed the old per-mode values; check:drift reported the
  difference.
- Cause: a mode never given its own value resolves to Base, and
  `get_variables` with all modes returns that resolved value, so a
  snapshot written per mode looks like an override that isn't one.
- Fix: rewrite the snapshot from a fresh `get_variables` read (all modes)
  after each batch, instead of patching only the changed modes.
  `query_variables` lists inherited values the same way. Before changing a
  Base value that should change on desktop only, write the old value into
  every other mode, then compare the published variables at all four
  breakpoints.
- Status: worked around
- Found by: claude

### 2026-10-28 · Style variable ids need their `variable-` prefix
- Area: mcp
- Symptom: `create_style` with `variable_as_value` failed with "An
  internal error occurred" for every action in the batch.
- Cause: the ids were passed without the `variable-` prefix that
  `query_variables` returns; the style tool needs the full id and says
  nothing useful.
- Fix: pass ids exactly as `query_variables` returns them
  (`variable-<uuid>`).
- Status: worked around
- Found by: claude

### 2026-10-28 · The WHTML importer drops a plain space between inline elements
- Area: mcp
- Symptom: `<span>Text.</span> <a>A link</a>` published as "Text.A link".
- Cause: the importer treats a whitespace-only text node between two
  inline elements as formatting and removes it (like the trimmed space
  before `<br>`).
- Fix: `&nbsp;` between the elements before importing, or the space inside
  one of them.
- Status: worked around
- Found by: claude

### 2026-10-28 · WHTML importer: images, icon classes and variant classes
- Area: mcp
- Symptom: importing style guide previews: (1) every `<img>` came in
  without its asset ("not found in the asset library") whether `src` was
  the prototype path, the asset's hosted URL or its file name; alt text
  was kept. (2) `<i class="icon-glyph ph ph-arrow-left">` created empty
  combo classes `ph` and `ph-arrow-left`. (3) `w-variant-…` tokens copied
  from published HTML, and repo-CSS-only classes, would be created the
  same way.
- Cause: the importer doesn't match images by URL or name, and turns
  every unknown class token into a new class.
- Fix: (1) `set_image_asset` on each Image after the import (they come
  back from `query_elements` type Image in document order); Webflow takes
  `width`/`height` from the asset. (2) Import icons with their Webflow
  class only, then `set_attributes` `class="<class> ph ph-<name>"` on the
  DOM `<i>`; remove stray combos with `remove_style`, deepest first. An
  `<i>` whose classes are all non-Webflow icon-font classes (`ri-*`,
  `ph-*`) imports as a DOM `<i>` keeping `class` as a literal attribute
  (`aria-hidden` kept). A Webflow class in that literal attribute
  renders but doesn't count as used: keep one real use of it, or "Clean
  up unused styles" deletes it.
  (3) Strip `w-variant-*` and repo-only tokens, and check every token
  against the site's classes, before importing.
- Status: worked around
- Found by: claude

### 2026-10-28 · Component variant styles work through the variants tool
- Area: mcp
- Symptom: a plan said styles on a component variant need the Designer
  ("the style API has no variant scope").
- Cause: the style tool has no variant scope, but the component variants
  tool does.
- Fix: `set_variant_styles` with `variant_id`, `style_name` and optional
  `pseudo` (hover), variable bindings included; read back with
  `get_variant_styles`. Works when the variant's element has a single
  class (see "Variant overrides on a combo element never apply").
- Status: worked around
- Found by: claude

### 2026-10-28 · The style guide page holds the starter's page inside its slot
- Area: mcp
- Symptom: `get_all_elements` on the style guide page showed the page
  shell with an empty main slot; `query_elements` found the starter's
  whole style guide (about 1,000 elements) in it.
- Cause: the page tree read doesn't descend into slot content ("Filled
  slots read back empty"); scoped queries inside the slot return nothing
  either.
- Fix: replace the starter's sections one by one: import the new section
  `before` the old one (a plain element in the slot is a valid anchor),
  remove the old one, re-point its sidebar link (`set_link`, linkType
  element). Keep the starter's instance-based rows. Compare the published
  page's class lists before removing anything, so no class loses its only
  specimen.
- Status: documented
- Found by: claude

### 2026-10-28 · Rich text child styles through the MCP
- Area: mcp
- Symptom: `query_styles` for the rich-text class returned only the class,
  not its nested `h2` / `blockquote` styles.
- Cause: nested rich-text styles are tag styles named `h2`, `blockquote`
  and so on; name search doesn't link them to their parent.
- Fix: find them by property (`query_styles` with `properties`), then
  update with `style_name: "h2", parent_style_names: ["<Rich text
  class>"]`; the result's `selector` confirms `.<class> h2`. Creating one
  isn't possible: `create_style` with name `p` and `parent_style_names`
  makes a combo class `.class.p`, not `.class p`. Create the nested style
  in the Designer, then update it through the API. Visibility can't bind
  an Image field ("cannot bind to target"); keep a `data-condition`
  attribute on such wrappers as a marker for the Designer step.
- Status: documented
- Found by: claude

### 2026-10-28 · Turn a scroll interaction off at one breakpoint through the MCP
- Area: mcp
- Symptom: two scroll interactions (a pin and a hero scroll) needed to be
  off on mobile only; the plan assumed a Designer-only change.
- Cause: none; this records the method that worked.
- Fix: `data_interactions_tool › update_interaction` with
  `conditionalPlayback: [{type: "breakpoint", breakpoints: ["tiny"],
  behavior: "dont-animate"}]`. "dont-animate" leaves elements at their CSS
  state; "skip-to-end" applies the end values (a header fading out stays
  at opacity 0). Undo a pin in the styles at the same breakpoint (height
  auto, not sticky). `conditionalPlayback: null` clears it.
- Status: documented
- Found by: claude

### 2026-10-27 · The element builder silently drops a link and `li` text
- Area: mcp
- Symptom: a banner's policy link published as `href="#"` and list items
  published empty, although each build call reported success.
- Cause: `data_element_builder` ignored `set_link` on a new TextLink and
  `set_text` on a `BY_CUSTOM_TAG` `li`; `set_text` on a `span` in the same
  call stuck.
- Fix: set links afterwards with `data_element_tool` › `set_link`; put
  list text in a `span` inside each `li`. Check the published HTML for
  hrefs and text after any build, not only the tool's success message.
  Seen again with Link Blocks built inside a component definition with
  `set_link` (link_type page): they published `href="#"`. `set_link`
  afterwards, then check `return_element_info` shows `link.pageId`.
- Status: worked around
- Found by: human

### 2026-10-26 · The style API refuses custom properties and fails the whole update
- Area: mcp
- Symptom: `update_style` with a `--name` custom property next to `color`
  and `height` returned `Invalid style property --name`
  (OPERATION_FAILED), and none of the other properties were written.
- Cause: the style API only takes known CSS properties, and one bad
  property fails the whole action.
- Fix: keep custom properties out of style calls (a `designer-cant` rule
  in repo CSS, or a Webflow variable); retry the rest without it and read
  the style back.
- Status: workaround confirmed
- Found by: claude

### 2026-10-26 · All client repos shared one Webflow MCP sign-in
- Area: mcp
- Symptom: signing in to the Webflow MCP for one client's repo replaced
  the sign-in of another; the MCP then reached the wrong client's site.
- Cause: every repo's `.mcp.json` named the server `webflow`, and Claude
  Code keeps one OAuth sign-in per server name on the machine.
- Fix: `pnpm new-project` names it `webflow-<slug>` (template 0.7.2), so
  each repo keeps its own sign-in, scoped to its site at the consent
  screen; AGENTS.md › Webflow MCP connection says to check the site ID
  before the first write. The token stays on the machine, never in the
  repo.
- Status: fixed in wf-template 0.7.2
- Found by: human
### 2026-10-20 · Replacing a font through the API moves it to another host
- Area: mcp, perf
- Symptom: after `replace_font_file` (subset fonts, 345 → 89 KB), the
  published CSS loaded the fonts from
  `webflow-files-prod.global.ssl.fastly.net` instead of
  `cdn.prod.website-files.com`: one more connection before first paint.
  Preloading the font from there made Lighthouse mobile worse (93 → 82):
  a preloaded font always starts before the paint, so it always counts.
- Cause: that is where the font API stores files; Designer uploads go to
  the asset CDN the page already uses.
- Fix: upload font files in the Designer (Site settings → Fonts) and point
  the typography variables at them; if the API is the only way, add a
  `preconnect` (crossorigin) to the font host, not a font preload. Keep
  the original files for rollback. A Latin subset (`pyftsubset`, both
  variable axes kept, default features + `tnum`, `case`) rendered the same
  on 5 pages × 2 widths.
- Status: documented
- Found by: claude

### 2026-10-20 · The MCP can't prove a CMS field is unused
- Area: mcp
- Symptom: a field-usage audit from Designer settings alone listed FAQ
  reference fields, multi-reference list sources and template fields as
  unused, though the live pages use them.
- Cause: `get_settings` returns conditional visibility as just
  `"conditional"`, an "equals current item" filter as an empty filter, and
  a multi-reference list source as the target collection only; bindings
  inside component definitions aren't returned, and children of a
  component's slots have no element id. Parallel scanners also hit 429s.
- Fix: count a field unused only if no binding, list filter/sort,
  component prop, page setting or custom-code token reads it **and** its
  values are absent from the item's own live page; check reference fields
  in reverse (are the referenced items the ones shown?).
- Status: documented
- Found by: claude

### 2026-10-09 · Upload a local file as an asset without a public URL
- Area: mcp
- Symptom: `asset_tool › upload_image_by_url` only takes a public URL, so a
  locally optimised image or video seemed to need a commit/push or a manual
  upload.
- Cause: the Designer-side tool fetches remotely; the Data API route is
  not obvious.
- Fix: `data_assets_tool › create_asset` with the file name and the **MD5
  hex** of the bytes returns `uploadUrl` + `uploadDetails`; POST them as
  multipart form fields with curl (`-F key=… -F Policy=… -F
  X-Amz-Signature=… -F Content-Type=… -F "file=@path;type=…"`), expect
  201. `uploadDetails` comes back with camelCase keys (`xAmzSignature`,
  `contentType`, `successActionStatus`…); S3 answers 403 AccessDenied
  unless they are renamed to the real form fields: `X-Amz-Algorithm`,
  `X-Amz-Credential`, `X-Amz-Date`, `X-Amz-Signature`, `Policy`,
  `success_action_status`, `Content-Type`, `Cache-Control` (`key`,
  `acl`, `bucket` unchanged). Send the values with `--form-string`, not
  `-F`. Webflow deduplicates by MD5: an identical file uploaded under
  another name returns the existing asset (old id and name); check the
  returned `id` / `originalFileName`, and when it is an older asset, skip
  the S3 POST and use that id. The call can also change the old asset's
  display name to the new file name: list assets by MD5 or size first, and
  put the name back with `update_asset` (`display_name`). This route
  stores `video/mp4` up to 30 MB
  untouched (no re-encode); use it for a plain `<video>`, and the
  Background Video element only when Webflow's transcodes are wanted. The file is on `cdn.prod.website-files.com` at once and answers byte
  ranges (206), so MP4s work in Safari. Then set it: an Image element via
  `set_image_asset`, a component Image prop via
  `set_component_instance_prop_values` with `type: "string"` and the asset
  id. An instance showing `hasOverride: false` uses the component default —
  override that instance rather than changing the default, which other
  instances inherit. Caution: on another project, uploads made this way
  stayed at size 0 with no variants and components kept showing their
  default image (see "API-uploaded assets stay size 0 and don't render in
  components"). After uploading, check `get_asset` size and variants and
  look at the published page before relying on it.
- Status: worked around
- Found by: claude

### 2026-10-09 · `set_attributes` on Image elements: `loading` works, `crossorigin` and `sizes` fail
- Area: mcp
- Symptom: `crossorigin` on an Image element failed with an internal error
  (twice, Designer connected); Image settings expose no attributes key.
  On another site (2026-10-20), `sizes` failed the same way, but
  `loading=lazy` / `eager` worked on Image elements on a page, inside a
  component definition (`scope_component_id`) and inside a CMS list: the
  published `<img>` carries one `loading`, the attribute replacing
  Webflow's own. The MCP's settings have no Load option, so this is the
  way to set it.
- Cause: unknown; some attribute names are reserved on Image elements.
- Fix: the same call works on DOM elements (`video` `poster`, `source`
  `src`/`type`/`media`), on Links (`aria-label`, also inside component
  definitions with `scope_component_id`), on form labels (`for` — Webflow
  emits `for=""` by default, and the attribute replaces it) and on DOM
  `button`s. For an Image, add the attribute in the Designer (manual
  step). CMS-bound attribute values (e.g. `aria-label` = item title on a
  card link) go through `set_settings` › `attributes` with `value_binding`
  — it replaces the whole list, so read the existing attributes first.
- Status: worked around
- Found by: claude

### 2026-10-09 · `publish_site` wants custom domain IDs, and counts toward the 1/min limit
- Area: mcp
- Symptom: `customDomains: ["www.example.com"]` → 400 "valid custom domain
  ID"; a retry straight after → 429 "at most once per minute".
- Cause: the parameter takes the domain IDs from `get_site` ›
  `customDomains[].id`, not hostnames; staging and production publishes
  share the per-site limit.
- Fix: read the IDs once (`get_site`); wait out the limit with a timed
  loop. Staging-only = `publishToWebflowSubdomain: true, customDomains: []`.
- Status: worked around
- Found by: claude

### 2026-10-02 · Only one collection can take breakpoint auto-modes
- Area: mcp
- Symptom: `create_variable_mode` with `breakpoint_id` worked for Typography
  Role, then failed for Layout with `[Conflict] The operation could not be
  applied to the style block store` (BATCH_FAILED), even for one mode alone.
- Cause: unconfirmed — most likely a breakpoint can drive the auto-mode of
  one collection only, and Typography Role already held medium/small/tiny.
- Fix: Layout modes created without `breakpoint_id`; the Body tag style sets
  the Layout mode at Tablet, Mobile Landscape and Mobile instead (the
  pattern earlier projects used). Either do the same for every responsive
  collection, or pick the one collection that gets auto-modes up front.
  Update 2026-10-30: it was the API, not a one-collection limit: see
  "Breakpoint auto-modes: link them in the Designer, never through the
  API". Linked in the Designer, two collections both took auto-modes.
- Status: open
- Found by: claude

### 2026-10-02 · Style MCP rejects variables on row-gap / column-gap
- Area: mcp
- Symptom: `create_style` failed with `Property row-gap does not support
  setting a variable of type length`; the failure also blocked every combo
  of that class (`Parent style "S Wrapper" not found`).
- Cause: the MCP only accepts variables on the legacy gap names.
- Fix: bind `grid-row-gap` / `grid-column-gap` instead — they render as
  `row-gap` / `column-gap` on flex and grid alike.
- Status: open
- Found by: claude

### 2026-10-02 · "Label" is a reserved class name
- Area: mcp
- Symptom: `Style with name Label is reserved and cannot be used`.
- Cause: Webflow reserves names of its own elements.
- Fix: class is `Label Text` (as on earlier projects); the Typography Styles
  mode stays `Label`. Update 2026-10-05: only the API refuses the name —
  a `Label` class can be created in the Designer (see the Form entry).
- Status: fixed
- Found by: claude

### 2026-10-02 · Tag styles other than body are unreachable by MCP
- Area: mcp
- Symptom: `update_style` on `h1` / `All H1 Headings` → `Style "h1" not
  found`; `create_style` would only make a class.
- Cause: Webflow creates heading/paragraph/link tag styles lazily, the first
  time they are styled in the Designer. `body` exists from the start.
- Fix: set All H1–H6 Headings and All Paragraphs (margin 0) and All Links
  (color inherit) once in the Designer; after that the MCP can update them.
  Confirmed 2026-10-05: just selecting the tag in the Selector field does
  not create the style. A property must be set. Once it is, the style is
  addressable as `h1` (id `default-h1`) and up, `p` and `a`. It
  carries Webflow's defaults (h1 38px / 700 / margin-bottom 10px), and
  `set_style_variable_mode` works on it. `get_styles` lists only `body`
  until then.
- Status: workaround confirmed
- Found by: claude

### 2026-10-05 · `mode_id: "base"` fails on variable updates
- Area: mcp
- Symptom: `update_*_variable` with `mode_id: "base"` returned `An internal
  error occurred` (OPERATION_FAILED) for every variable, while the same
  call with a named mode id (Tablet, Mobile…) succeeded. `get_variables`
  does list the default mode as `modeId: "base"`.
- Cause: the update API does not accept the id it reports for the
  default mode.
- Fix: omit `mode_id` to write the Base mode value. Checked: the other
  modes' values stay as they were. `set_style_variable_mode` does accept
  `mode_id: "base"`. A class that re-declares light values inside a dark
  parent (a light card in a dark section) needs the Base mode, not Dark:
  pick the mode from what the overrides resolve to, not from "has
  overrides".
- Status: open
- Found by: claude

### 2026-10-05 · Style values containing `var()` collapse to one variable
- Area: mcp
- Symptom: `create_style` with `property_value`
  `calc(var(--_layout---section--padding-h) * -1)` stored a plain binding
  to Section/Padding H (positive). A `linear-gradient(…var(--a)…, var(--b))`
  and a `box-shadow: 0 0 0 1em var(--c)` both stored only the first
  variable. The call reports success.
- Cause: the API detects a Webflow variable name in the value string and
  replaces the whole value with a binding to the first variable it
  finds.
- Fix: never send a value that mixes `var()` with math, gradients or
  shadows. Bind single variables with `variable_as_value`; set calc,
  gradient and shadow values that reference variables in the Designer
  (variable picker), and read them back.
  Update 2026-10-05: the read side is lossy as well. the designer's
  Designer-entered `calc(⟨Section/Padding H⟩ * -1)` on Slider Track and
  `calc(100% + ⟨Spacing/4⟩)` on Select List both read back through
  `query_styles` as a plain `{id}` binding. A calc value therefore can't
  be confirmed through the MCP; check it on the canvas.
  Used on purpose: a value that is exactly `var(--<css name>)` is stored
  as a binding to that variable (`create_style`, `update_style`,
  `set_variant_styles`; base, breakpoint, pseudo and variant styles), so
  no id lookup is needed. Never mix it with other text.
- Status: open
- Found by: claude

### 2026-10-05 · "Form" is a reserved class name; outline-width takes no variable
- Area: mcp
- Symptom: `create_style` "Form" → `Style with name Form is reserved and
  cannot be used` (like "Label"). `outline-width` bound to Spacing/2 →
  `Property outline-width does not support setting a variable of type
  length`; the whole create failed.
- Cause: Webflow reserves its element names; the style API only accepts
  variables on some length properties (see the row-gap entry above).
- Fix: the reservation is on API create only. the designer created "Form" (and
  "Label") in the Designer, after which `update_style` styled Form
  normally. So: create a reserved name in the Designer, then style it
  through the MCP. Outline width set as the literal 0.125em (Spacing/2's
  value) on the thumbnail's Is Active combo. `accent-color` takes no
  colour variable either ("does not support setting a variable of type
  color"), and the whole create fails: set the literal value.
- Status: workaround confirmed
- Found by: claude

### 2026-10-05 · WHTML importer: classes, forms, images and limits
- Area: mcp
- Symptom: Building the style guide with `data_whtml_builder` turned up
  the following (it contradicts the "importer drops class attributes"
  line in AGENTS.md › Webflow MCP limits):
  - classes are kept, mapped onto existing styles by slug;
  - an element whose class list has no existing combo chain (e.g.
    `section is-dark is-hero`) gets a new, empty combo entry, named
    with the lowercase slug (`is-hero`);
  - `<label>`, `<input>`, `<select>`, `<textarea>` outside a `<form>` reject
    the whole batch ("Field Label can only be placed in a Form");
  - a `<form class="form">` becomes FormWrapper › FormForm with the class
    on the wrapper;
  - `<img src>` pointing at the site's own CDN asset URL is inserted
    without an asset link ("not found in the asset library");
  - DOM elements (svg, figcaption, dialog) also keep a literal `class`
    attribute next to their styles;
  - one root element per action, at most 5 actions per call; ~15 KB per
    action worked, an 80 KB section dropped the socket (xhr poll error);
  - every `<span>` becomes a text Span, including empty decorative shapes
    (timeline dot/line, guide lines, markers). the designer flagged these. Use
    `<div>` for shapes in import markup, and keep `<span>` only for
    inline text or where HTML requires it (inside `<button>`). Never
    turn a span inside a `<p>` into a `<div>`: a div closes the paragraph,
    and it comes in split. A script that prepares the markup must rewrite
    only inside tags, or it changes the page text too.
- Cause: importer behaviour; the asset lookup does not match CDN URLs.
- Fix:
  - the empty combo chains are how Webflow stores 3+ classes, so they
    are usually harmless. Not always: `class="a is-small is-end"` made a
    new empty `is-end` combo beside the existing `Is End`, and the
    elements lost its properties; after an import, `query_styles` the
    combos used and `set_style` to the existing chain. A lone combo-style
    name with no global class before it becomes a new global class.
    Check every class list against the site's chains before importing,
    nest a utility class on an inner wrapper instead of chaining it, and
    count styles before and after;
  - Webflow slugs class names with single hyphens: a BEM-style `is--x`
    (Osmo) becomes `.is-x`. Write single-hyphen modifiers in import
    markup, or the importer drops the whole class list;
  - a form import adds empty `_w-form`, `_w-input`, `_w-select` and
    `_w-button` combos: remove them;
  - a bare `<li>` without its list fails the whole call ("List Item can
    only be placed in a List"), like form controls outside a form; after
    any refused call, read the parent back before resending;
  - wrap form controls in a `<form>`, then move the class to FormForm and
    clear the wrapper with `set_style`;
  - bind images afterwards with `set_image_asset` (asset id = the 24-hex
    prefix of the CDN filename);
  - split big sections into a shell plus one action per child;
  - to swap a Span for a Div Block: insert the `<div>` "before" the span,
    `move_element` its children in (images keep their asset), then
    remove the span.
  - AGENTS.md's importer line should be corrected (not edited here: agent
    rules change only with the user's OK).
- Status: open
- Found by: claude

### 2026-10-05 · Component props: what the MCP can and can't wire
- Area: mcp
- Symptom: Building components through the MCP showed these limits:
  - `transform_element_to_component`, `create_prop`, prop bindings
    (`set_settings` with a prop source: text, link, image, alt, DOM id,
    attribute values), variants with `set_variant_styles`, and
    `ComponentSlot` creation all work;
  - a Span's text can't be bound (no `text` setting). Only Text Block,
    Paragraph, Heading, Link and Button text can;
  - a slot can't be renamed (`update_prop`: "not an updatable prop
    type"), and elements can't be moved into an instance's slot ("Anchor
    element not found");
  - `insert_component_instance` can't use an instance as the
    before/after anchor. Append to the parent instead;
  - there is no prop type for a heading tag;
  - an image prop has no default. Instances show no image until
    `set_component_instance_prop_values` sets the asset id (type
    `string`). A variant is set the same way, through the "Variant" prop
    with the variant id.
- Cause: MCP surface limits.
- Fix: build bindable text as `<div>` (Text Block), not `<span>`. Rename
  slots and fill them in the Designer (a manual step).
- Status: open
- Found by: claude

### 2026-10-05 · WHTML importer turns `<button>` into a link
- Area: mcp
- Symptom: Every imported `<button>` became a Webflow Link element that
  renders `<a type="button">` with no href: not focusable, no button role.
  This hit lightbox triggers, slider arrows, the menu toggle, tabs and steps.
- Cause: importer behaviour; Webflow has no plain button element outside
  forms.
- Fix: create a DOM element with `set_dom_config: { dom_tag: "button" }`,
  the same classes and attributes (`type="button"`), move the children in
  (`move_element` also moves bare text nodes), then remove the Link.
  Instances can't be anchors, but definitions accept `scope_component_id`.
- Status: fixed (every imported button rebuilt)
- Found by: claude

### 2026-10-05 · Sitemap indexing API is plan-gated
- Area: mcp
- Symptom: `update_page_sitemap_status` → 403 `Site plan doesn't support
  sitemap indexing controls`.
- Cause: the site has no site plan yet. It is being built on the
  freelancer Workspace plan, and both the API and the Designer toggle need a
  site plan.
- Fix: exclude pages from the sitemap and site search in Page settings;
  add `noindex` via page head code (manual steps).
- Status: open
- Found by: claude

### 2026-10-06 · Element builder: rejected actions can still leave an element
- Area: mcp
- Symptom: `data_element_builder` returned `"placeholder" is a reserved
  attribute name` for a FormTextInput, yet a bare input (no placeholder,
  `required` on) was inserted anyway. It surfaced later as a duplicate.
- Cause: the element is created before the attributes are validated.
- Fix: after any builder error, re-query the parent and remove strays.
  `placeholder` has no setting either; set it in the Designer, or bind a
  text prop to `data-placeholder` and copy it to `placeholder` from script.
  Seen again: `"id" is a reserved attribute name` in `set_attributes` left
  an empty root Section with its classes above the real build. Never pass
  `id` in `set_attributes`; set it afterwards with `set_dom_id`. `<select>`
  options can't be set through the MCP either: a module can read them
  from a pipe-separated `data-*` attribute that a person edits in the
  Designer.
- Status: open
- Found by: claude

### 2026-10-06 · TextBlock builder makes an uneditable Block; WHTML drops fs-* attributes
- Area: mcp
- Symptom:
  - `type: "TextBlock"` produced a Block with "This is some text inside of
    a div block." and `set_text` answered "This element doesn't support
    text"; the requested `set_text` was ignored;
  - WHTML import of a `<select>` kept the class and options markup but
    dropped `name` and every `fs-*` attribute, and the API can't read
    select options back;
  - a `<div>` imported by WHTML then refused every write (`[Conflict] The
    operation could not be applied to the component map`, BATCH_FAILED)
    while other elements on the page updated fine.
- Cause: MCP surface limits / importer behaviour.
- Fix: build text as `type: "Paragraph"` with `set_text`. Re-add attributes
  with `set_attributes` and `name` via `set_settings` after an import. If an
  element keeps returning the component-map conflict, rebuild it with the
  element builder and remove the old one.
  The text of a builder TextBlock lives on a child String node; `set_text`
  in the builder schema is ignored, for every TextBlock in a nested tree
  too. To keep the TextBlock, read the tree back (`children_depth: 1`)
  and `set_text` on each String child's id, taken from the read-back,
  never computed. Check the published HTML for Webflow's default text.
- Status: open
- Found by: claude

### 2026-10-06 · CMS API: Number fields are integers; new collections need a site publish
- Area: mcp
- Symptom: `create_collection_static_field` type Number always returned
  `format: integer`, and `update_collection_field` only takes name, help
  text and required, so a decimal value (1.03) can't be stored. Publishing the new
  items returned 409 `The site is not published`.
- Cause: the field API has no number format; items in a collection whose
  template page has never been published can't be published alone.
- Fix: set decimal fields' format in the Designer (a manual step) before
  entering values. Create items with `isDraft: false`, then publish the
  site once; the items go live with it. Image fields accept `{ fileId,
  url, alt }` of an existing asset and are copied into the CMS CDN. Alt
  belongs on the image field (no separate alt fields); it is stored per
  file within a field, so a file repeated in one multi-image field shares
  one alt.
- Status: open
- Found by: claude

### 2026-10-06 · WHTML drops the whole class list if one class is missing
- Area: mcp
- Symptom: 82 table cells imported as `body-s table-value` and
  `card-copy heading-group` came in with no classes at all.
- Cause: if any class in the list doesn't exist yet, the importer drops
  all of them, silently.
- Fix: create every class before importing, then re-query the imported
  elements' `styleNames` and fix stragglers with `set_style`.
- Status: open
- Found by: claude

### 2026-10-06 · Nested button components: what the MCP can't do
- Area: mcp
- Symptom: building C | Button (Color › Size › Content):
  - a variant prop can't be exposed from a nested instance through the API;
  - `set_style ["Button Color","Button Size"]` fails unless that combo already
    exists;
  - an instance can't be used as a before/after anchor.
- Cause: MCP surface limits.
- Fix: the designer linked the variant props in the Designer ("Link to new prop").
  Insert relative to a plain element or append to the parent.
- Status: open
- Found by: claude

### 2026-10-06 · `remove_style` only sees usages on the page in context
- Area: mcp
- Symptom: `remove_style` "G | Page Wrapper" kept failing with "Ensure there
  are no usages" although no element on the style guide used it.
- Cause: the 404 page used it. After that element was switched, the remove
  still failed with the style guide's pageId and succeeded with the 404's.
- Fix: query every page (`list_pages`, then `query_elements` with
  `style`) before removing a class, and call `remove_style` from the page
  that held the last usage.
- Status: workaround confirmed
- Found by: claude

### 2026-10-06 · Importer drops <img> attributes; Webflow drops valueless video booleans
- Area: mcp
- Symptom: an image zoom scene didn't run; a `<video autoplay muted loop>` published
  without `muted` and `loop`, so autoplay was blocked.
- Cause: WHTML keeps attributes on most elements but none on `<img>`
  (`data-*` hooks, `loading`, `decoding` all gone). Webflow strips
  boolean attributes with an empty value from DOM elements on publish.
- Fix: re-add image hooks with `set_attributes` after every import.
  Give boolean attributes a value (`muted="true"`), per the designer. The C | Video
  component binds each attribute *name* to a text prop (default `muted`,
  value `true`); clearing the prop turns it off.
- Status: workaround confirmed
- Found by: human + claude

### 2026-10-06 · API gaps met building a home page
- Area: mcp
- Symptom / workaround:
  - a Link Block in a Collection List can't be pointed at the current
    item: `static_link` mode `collectionPage` publishes the literal slug and
    mode `page` publishes the list page. Designer: Link › Current <Item>;
  - element visibility binds only to boolean props, so "show when this
    text prop is set" is Designer-only (C | Video sources);
  - option field values can't be renamed, and a page can't be moved into a
    folder (`create_page` / `update_page_settings` take no parent).
    Corrected later: `update_page_settings` `parentFolderId` moves pages
    one at a time (see "Page folders and duplicated pages through the
    API");
  - `set_style` with a 3-class chain fails unless that exact chain exists:
    create the combo with `parent_style_names: [A, B]` first. The same for
    a pair: ["A", "B"] answers "styles not found" although both classes
    exist, until `create_style` makes B as a combo of A (no properties
    needed);
  - custom properties accept `mask-image` etc. but refuse `-webkit-` prefixes;
  - a link-type component prop takes `link_mode` `url|email|phone|popover`
    only (no page links), with `link_to`. Corrected later (2026-11-27):
    `link_mode: page` is accepted;
  - CMS conditional visibility through the API binds only to a Switch
    field; "is set" on a text field is Designer-only. When the Designer
    can't be used, a Switch per item with `set_visibility` and a CMS
    binding works, but costs editors an extra field: replace it with a
    native condition later. Link fields accept relative URLs
    (`/#section`);
  - Pagination refuses component instances ("Components are not allowed
    in Pagination") and `set_text`: give PaginationNext its own class and
    WHTML-import a label div into it;
  - `set_link` url `sms:+1…` reports success and stores nothing; a
    component link prop (mode `url`, `to: "sms:…"`) bound to the Link's
    `link` works. `bulk_update_pages` with `draft: false` left pages
    draft; `update_page_settings` per page works. `create_page` with
    `duplicateOf` keeps the source's element ids (one page's ids drive
    edits on its copies) and does not copy page head code (see "Page
    folders and duplicated pages through the API").
- Status: open
- Found by: claude

### 2026-10-06 · Line breaks in headings drop the word space
- Area: mcp
- Symptom: heading outlines read "Built.Together", "tolong-term":
  text split with `<br>` had no space at the break.
- Cause: the prototype markup had none (`Built.<br>Together`), and the
  tools don't help: the WHTML importer trims a normal space before `<br>`,
  and `set_text` with "\n" on a Heading stores a literal newline (published
  as a space, so the visual break is lost). Only text *props* turn "\n"
  into `<br/>`.
- Fix: re-import the heading as `Line one.&nbsp;<br>Line two.`: the
  non-breaking space survives as its own text node and is invisible at the
  line end. For a text prop, put a space before the newline
  ("Line one \nline two"). Re-add attributes after a re-import (`data-hero-item`).
- Status: fixed (Webflow, 2026-10-06)
- Found by: human + claude

### 2026-10-08 · Variable writes hit a rate limit; breakpoint auto-modes work on a fresh collection
- Area: mcp
- Symptom: setting up a base system (8 collections, ~200 variables),
  one `data_variable_tool` call with 30 creates after ~75 earlier writes
  returned `429 Too Many Requests` for its last 10 actions; the first 20
  in the same call had succeeded. `create_variable_mode` with
  `breakpoint_id` (medium, small, tiny) worked on a new Typography Role
  collection.
- Cause: the Data API rate-limits per minute; actions in one call run
  one by one, so a long call fails partway.
- Fix: send variable writes in calls of about 20 and pause between them;
  after a 429, re-send only the actions that failed (the result lists
  each one). Give breakpoint auto-modes to Typography Role before any
  other collection (see "Only one collection can take breakpoint
  auto-modes").
  Update 2026-10-30: don't create breakpoint auto-modes through the API
  at all; link them in the Designer (see "Breakpoint auto-modes: link
  them in the Designer, never through the API").
- Status: workaround confirmed
- Found by: claude

### 2026-10-08 · Breakpoint variable modes don't read back; tag styles need the right site
- Area: mcp
- Symptom: `set_style_variable_mode` on `body` for Layout at medium,
  small and tiny reported success, but `get_style_variable_modes` with a
  `breakpoint_id` listed only Typography Role's breakpoint auto-mode. The
  Designer showed Layout = Tablet on Body at Tablet, so the write had
  worked. Without a breakpoint (`h1` → Typography Styles H1) the read was
  correct. Separately, tag styles a person set "in the Designer" were
  invisible to every style call until they were redone in the Designer of
  the right site (two sites in the workspace had near-identical short
  names), and two empty classes created on a throwaway element and then
  left unused did not exist afterwards.
- Cause: the read only returns auto-modes for breakpoints; the tag-style
  and class cases were the wrong site and empty classes not being kept.
- Fix: confirm breakpoint modes on the canvas (select the element, switch
  breakpoint, Variable modes), not through the MCP. Before asking for
  Designer steps, give the Designer link from the MCP's own error message
  (it names the site's short name) and re-check with `get_styles` before
  writing. Reserved classes (Label, Form) need one property and an
  element that keeps them until the style guide holds them.
- Status: workaround confirmed
- Found by: human + claude

### 2026-10-08 · Filled slots read back empty
- Area: mcp
- Symptom: after a person turned `main` in a page-shell component into a
  slot and put a page's section in it, `get_all_elements` on that page
  listed the instance's slot with `children: []`. The section was there:
  `query_elements` by style or type found it, with new element ids.
- Cause: the page tree read does not descend into slot content.
- Fix: check slot content with `query_elements` (style, type or text
  filter), not the page tree. Expect new ids for anything that moved into
  a slot.
- Status: workaround confirmed
- Found by: claude

### 2026-10-08 · Slots: the MCP can work beside a plain element, never start one
- Area: mcp
- Symptom: putting page content into a page-shell component's slot. Failed:
  `move_element` with the instance (or the slot id as `prop`) as anchor
  ("Anchor element not found", "Cannot append an element to a component
  instance"); moving or building before/after a component instance that
  sits in the slot ("Cannot move an element before a component
  instance", "Cannot insert elements directly into a component
  instance"); building into the slot of the definition with
  `scope_component_id` ("Missing element"). `insert_in_slot` works, but
  only for component instances. Worked: `data_element_builder` with
  `creation_position: "after"` a plain element that is already in the
  slot. The new element lands in the slot.
- Cause: the API addresses slot content only through an existing plain
  child; an empty slot, the slot itself and instances can't be anchors.
- Fix: once a page's slot holds one plain element, Claude builds (and
  moves) everything else next to it. Update 2026-12-02: `insert_in_slot`
  with an `element_schema` can put that first element in (see "A plain
  element in an empty slot without a person"). Otherwise it gets there by a
  person dragging one placeholder in, or by creating the page as a
  duplicate of a page whose slot already holds one (`create_page` with
  `duplicateOf`). Failed builder calls here left no strays, but re-query
  anyway (see "Element builder: rejected actions can still leave an
  element").
- Status: workaround confirmed. Run end to end on a style guide page:
  To Slot wrapper appended to the body (building after the shell
  instance is refused), dragged into the slot by a person, section moved
  out `before` the wrapper, wrapper removed.
- Found by: human + claude

### 2026-10-08 · Element snapshots can show stale styles
- Area: mcp
- Symptom: after restyling a nav wrapper (absolute, side padding from a
  variable), `element_snapshot_tool` kept rendering the old layout, with
  the nav text flush left, pixel for pixel the same as before the change.
  The published staging page had the new styles (56px padding, nav over
  the page). Snapshots also failed outright ("status: undefined", "Element
  snapshot failed with status: false") for elements on a page the Designer
  did not have open, although every data tool could read them.
- Cause: unconfirmed; the snapshot seems to render a cached state of the
  canvas, and only for the page currently open in the Designer.
- Fix: treat a snapshot as a rough check. Confirm a style change on the
  published webflow.io page (computed styles in the browser) before
  changing anything else because of a snapshot. When snapshots fail,
  check the layout on staging or on a local test page. The snapshot renderer
  doesn't implement `backdrop-filter` either: glass elements show as a
  flat film without blur. Judge them on staging or in the prototype.
- Status: open
- Found by: claude

### 2026-10-09 · WHTML importer turns inline styles into `inline-div-N` combos
- Area: mcp
- Symptom: importing style guide swatches written as
  `<div class="sg-swatch-color" style="background: var(--…)">` created 71
  new combo classes on Sg Swatch Color, named `inline-div-1` … `-71`, each
  holding the raw `background: var(--…)` string.
- Cause: the importer converts every `style` attribute into a combo class
  instead of keeping it as an attribute or an element style.
- Fix: never put `style=""` in import markup. Pre-create a role combo per
  value (e.g. `Is Bg Accent`, `background-color` bound to the variable
  with `update_style`, which binds `var(--…)` correctly) and import with
  classes only. If it happened: rename each `inline-div-N` to its role and
  replace its value with the bound property.
- Status: workaround confirmed
- Found by: claude

### 2026-10-09 · API-uploaded assets stay size 0 and don't render in components
- Area: mcp
- Symptom: images uploaded through the assets API (presigned S3 upload,
  201 returned, the CDN served the right bytes) and set on component
  image props showed the component's default image on the canvas and the
  published page. `get_asset` reported size 0 and no variants.
- Cause: Webflow never finished processing the upload, so the asset has
  no variants and the Designer falls back to the default.
- Fix: don't rely on API uploads for images used in the Designer. Replace
  an existing asset in the Designer (Assets panel › Replace), which keeps
  its id and every usage, or bring images in through a CMS image field
  (next entry). Check `get_asset` size and variants after any upload.
  Update 2026-10-14: on another project an API-uploaded image did render,
  but with no `-p-500` … variants and no `srcset`, so phones downloaded
  the full-size file (mobile Lighthouse lost two points). `set_attributes`
  refuses `srcset` and `sizes` on an Image element ("An internal error
  occurred") while accepting `loading` and `fetchpriority`. Pick the image
  in the Designer (the variants are made then), or until then bind a file
  sized for phones first.
- Status: open
- Found by: claude

### 2026-10-09 · CMS image fields re-host an image from a public URL
- Area: mcp
- Symptom: images needed to get into the CMS (and rich-text bodies)
  without the assets API (see the entry above).
- Cause: —
- Fix: set the image field (or the rich-text `<img src>`) to a public URL;
  Webflow fetches the file and copies it to its own CDN. Host the files
  temporarily (any public static host), write the items, read them back
  and check every URL is now on the Webflow CDN, then delete the
  temporary host. Alt text goes on the image field. Files over 4 MB are
  dropped without an error (see "CMS images over 4 MB are dropped
  silently"). An image already in the site's asset library is copied the
  same way (new fileId and URL under the CMS path, re-encoded as .jpeg):
  the asset library and CMS images are separate stores, so for CMS-only
  images pass any public URL straight to the item, and don't upload them
  as site assets first (they become unused duplicates).
  Update 2026-11-27: the re-encoding isn't a rule. On another project the
  copies had the same bytes (MD5 checked) and stayed WebP. One public URL
  can feed the CMS items of several sites, so upload each file once.
- Status: workaround confirmed
- Found by: claude

### 2026-10-09 · A box-shadow with a variable can't be set through the API
- Area: mcp
- Symptom: a focus ring's inner band `box-shadow: 0 0 0 2px var(--…)`
  stored as a plain binding to the colour variable (no shadow), as the
  "Style values containing `var()`" entry describes.
- Cause: the style API replaces any value that contains a Webflow variable
  with a binding to that variable.
- Fix: set the shadow through the API with the variable's literal value
  (`0 0 0 2px #1a1aff`), then rebind the colour to the variable in the
  Designer (shadow colour › variable picker). List those rebinds as
  manual steps.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · WHTML import with `css` creates the classes too
- Area: mcp
- Symptom: creating ~50 classes one `create_style` call at a time is slow,
  and each needs longhand properties written out.
- Cause: none; the importer has a second input that was not in use.
- Fix: pass the rules as the WHTML builder's `css`. It creates every class
  in that CSS (used in the markup or not) with longhand properties, hover
  states, combos and the three max-width breakpoints. What it can't take:
  `var()` and `calc()` with variables (use plain values, then bind
  variables with `update_style`), `rgb(r g b / a)` (write `rgba()`), a
  font stack (only the first family is kept, with a "missing font"
  warning).
  Classes are named by their slug (`sg-row-meta`): rename each one
  afterwards (`rename_style`), which keeps the selector.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · The importer drops section ids and new-tab targets; an element without an id can't be a link target
- Area: mcp
- Symptom: a section imported with `id="forms"` came in with no id (twice),
  `set_attributes` `id` failed with "An internal error occurred", and
  `set_link` (type element) to that section failed the same way. Every
  other section kept its id and linked fine.
  Update 2026-10-14: on another project a section imported with an
  ordinary id (`id="location"`) also published without it, and links
  imported with `target="_blank"` opened in the same tab.
- Cause: Webflow refuses `forms` as an element id (most likely because it
  shadows `document.forms`); `set_link` needs the target to have an id.
  The importer also drops some other ids for no visible reason, and turns
  `target` and `rel` into custom attributes (next to a custom `href`)
  instead of link settings.
- Fix: use another id (`form-elements`). When `set_link` to an element
  fails with an internal error, check the target's id first. After every
  import, read back each section id and set missing ones with
  `set_dom_id`; set new-tab links through `set_settings` key `link`
  (`static_link` with `open_in_new_tab`) and remove the custom `href`,
  `target` and `rel` attributes the importer left (for `rel`, see
  "Unlinked instances lose conditional classes; link `rel` doesn't
  publish"). `set_link` writes only the Link setting: a custom `href`
  attribute already on the element stays, and `query_elements` keeps
  reporting it. `remove_attribute` `href` after `set_link`, then check
  `get_settings` (`link` set, no `href` in `attributes`). Links made by
  `data_element_builder` carry no such attribute.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · No reorder for variables: swap names and values instead
- Area: mcp
- Symptom: six weights added to a group appeared after the three older
  ones (Regular, Medium, Bold, Thin, Extra Light…); the API can only
  reorder collections.
- Cause: a variable keeps the position it was created in.
- Fix: treat the positions as slots. Rename the slots to temporary names,
  give each slot the value and name it should have in order, and re-point
  what referenced the old slots (aliases with `existing_variable_id`,
  classes with `variable_as_value`) at the slot that now holds that value.
  Updating an alias without `mode_id` also updates the modes that follow
  the base. Read the published CSS afterwards. In the Designer the same
  job is a drag.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · A collection's modes do nothing until a style sets them
- Area: mcp
- Symptom: the Layout variables had Tablet and Mobile values, but the
  published CSS declared each variable once: nothing changed with the
  breakpoint. The type roles did change.
- Cause: only Typography Role had its mode set on the Body tag style at
  each breakpoint; Layout had none (and no breakpoint auto-mode).
- Fix: `set_style_variable_mode` on `body` with `breakpoint_id` medium,
  small and tiny, once per responsive collection. Check with
  `get_style_variable_modes`, then count the variable's declarations in
  the published CSS (one per mode).
- Status: fixed in the starter site
- Found by: human

### 2026-10-13 · The Current state can be written, but only on a new class
- Area: mcp
- Symptom: the style tool's states stop at hover, focus and the like; there
  is no Current. A sidebar link had no way to show the section in view.
- Cause: the style tool doesn't expose the state; the WHTML importer does.
- Fix: import an element with `css` holding `.the-class.w--current { … }`:
  it is stored as the Current state (published as `.the-class.w--current`),
  at breakpoints too. The style tool can't read it back; check the
  published CSS. For a class that **already exists** the importer does not
  add to it: it creates `the-class-1`. So import the full class under a
  new name with the state in it, move the elements over with `set_style`,
  remove the old class, and rename the new one to the old name (the
  selector follows the name).
- Status: workaround confirmed
- Found by: human + claude

### 2026-10-13 · Sitemap exclusion is plan-gated; site SEO settings have no API
- Area: mcp
- Symptom: `update_page_sitemap_status` and `list_pages_sitemap_status`
  answer 403 "Site plan doesn't support sitemap indexing controls" on a
  site without a site plan, also after Auto-generate sitemap is turned on.
  No tool reads or writes Site settings › SEO.
- Cause: plan gate; the settings page is dashboard-only.
- Fix: turn Auto-generate sitemap on in the dashboard (a person, or a
  browser session with their OK). Keep internal pages out of search with
  `noindex` in their head code until the plan exists, then exclude them
  from the sitemap. Staging with subdomain indexing off serves
  `Disallow: /` whatever the sitemap lists.
- Status: open
- Found by: claude

### 2026-10-13 · Building nested components through the MCP: what works
- Area: mcp
- Symptom: a four-layer button (link › colour › size › content) with an
  icon component inside had to be built without the Designer.
- Cause: none; this records the route that worked.
- Fix: build bottom-up. For each layer: build the wrapper element, insert
  the inner component as an instance, `transform_element_to_component`,
  `create_prop` the pass-through props, then bind the inner instance's
  props with `set_component_instance_prop_values` (`type: "bindable"`,
  `binding_source_type: "prop"`) inside `scope_component_id`. Inside a
  new component the root keeps the component's id and its children count
  up from it. Also confirmed: a custom `class` attribute bound to a text
  prop (an icon font's classes); an attribute *name* bound to a prop;
  `visibility` and a Link Block's `link` bound to props; a variant set on
  an instance by passing the variant id as a string to its Variant prop.
  Not possible: exposing a nested instance's Variant as a prop of the
  outer component (a Designer step, "Link to new prop").
  `transform_element_to_component` has no `scope_component_id`: an
  element inside a component definition is "not found". Splitting a
  piece out of an existing component is a Designer step (open the
  component › right-click › Create component).
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · `set_text` fails on imported blocks; a property can't be removed and set in one update
- Area: mcp
- Symptom: `set_text` on a div that the WHTML importer made from
  `<div>text</div>` answered "This element doesn't support text".
  Separately, an `update_style` that listed `padding-right` in both
  `remove_properties` and `properties` left the property unset.
- Cause: the element is a Block with a text child, not a Text Block; in
  one update the removal is applied after the write.
- Fix: write the text with `set_settings`, key `text`
  (`static_text`), which also accepts a prop binding. Remove a property in
  one call and set it in the next. The Block's `text` setting replaces
  all its children: a bound span inside was deleted by a later `text`
  write. Write the static text first (end it with U+00A0, or the trailing
  space is trimmed on publish), then build and bind the span; read
  children back after any `text` write.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · Element builder: a DOM element's attributes can't be set at creation; `query_elements` style and text filters find nothing
- Area: mcp
- Symptom: creating a `DOM` element (a `source`) with `settings`
  holding `attributes` failed: "Setting attributes is not applicable to
  this element". Separately, `query_elements` with `element_filter.style`
  ("Form Input") or `.text` returned no match for elements that exist on
  the page.
- Cause: not known; the builder accepts the `settings` list only for
  some keys at creation.
- Fix: create the element bare, then write `attributes` (with prop
  bindings) through `set_settings` and visibility through
  `set_visibility`. To find elements, filter by `attribute_name` /
  `attribute_value` (a section's id) or `type`, or pass `element_id`
  with `children_depth`, and walk down from there. A Heading's text lives
  in a child String element, so a text filter combined with type Heading
  never matches: filter by text without a type and take the parent, or
  list by type and read each one's text. A heading imported with a `<br>`
  can make every filtered query on its page fail with "Element does not
  have a configurable visibility setting": there, query by `element_id`
  with `children_depth` instead.
- Status: workaround confirmed
- Found by: claude

### 2026-10-07 · Variant overrides on a combo element never apply
- Area: mcp
- Symptom: every instance of a section component set to its Reversed
  variant rendered the base layout. The section published
  `data-wf--<component>--variant="reversed"` and the CSS had
  `.cta-grid:where(.w-variant-…)`, but no element carried that class.
- Cause: `set_variant_styles` takes a `style_name` and resolves it to the
  global class (`.cta-grid`). The element's own style is the combo at the
  end of its chain (`.s-wrapper.is-wide.cta-grid`), and Webflow adds the
  `w-variant-…` class only to elements whose own style has the override.
  Button variants worked because their elements carry a single class.
- Fix: set the override in the Designer with the element selected inside
  the variant (a manual step). Through the API, give variant targets a
  single class, and check the published class list after
  `set_variant_styles`.
- Status: open
- Found by: claude

### 2026-10-07 · CMS template: list sources, item roles and bound line breaks
- Area: mcp
- Symptom: building a CMS template page:
  - `set_settings` source `{collectionId, fieldId}` on a nested Collection
    List reported success but read back as `{collectionId}` only;
  - a list filter can't exclude the current item (`slug` is "Unknown
    field"), and system fields (`updated-on`) can't be bound;
  - `role="row"` set on a Collection Item published as `role="listitem"`
    (and the inner list as `role="list"`), breaking a table built from it;
  - a plain-text field holding "\n", bound to a heading, publishes the
    newline as a space, so the line break is lost.
- Cause: MCP surface limits; Webflow writes list roles on every Collection
  List (see designer.md, "Webflow rewrites roles and drops attributes on
  publish").
- Fix:
  - on a template page the stored `{collectionId}` resolves to the item's
    first multi-reference field to that collection, so a single such field
    works without the Designer. With two fields to the same collection the
    second list shows the first field's items until its source is set in
    the Designer. See also "Nested Collection Lists: Show defaults to 5,
    and the source shape";
  - a multi-image field can't be a list source through the API (`{fieldId}`
    is rejected; `{collectionId, fieldId}` stores the plain collection):
    build the list on its parent collection, then switch the source and
    bind the image in the Designer;
  - "exclude current item" and date bindings are Designer steps;
  - roles: put `data-aria-role` on the element and let the starter's
    `aria-roles` module set it at runtime;
  - line breaks: a combo with `white-space: pre-line` on the heading;
  - an Option field bound to text or a custom attribute publishes the
    option's display name, not a slug: a script keying on it must
    slugify. A bound attribute on a Designer-made Collection Item works
    through `set_settings` key `attributes` with `value_binding`;
  - image alt from the CMS: `set_settings` key `altText` with a `cms`
    binding to a Plain text field works in a list and on a template; an
    Image field's own alt can't be bound.
- Status: open
- Found by: claude

### 2026-10-07 · Restructuring a component copy: List Items and prop ids
- Area: mcp
- Symptom: building a compact card from a `duplicate_component` copy,
  inserting an instance failed with "List Item can only be placed in a
  List" after the copy's `<li>`s were moved into a DOM `ul`.
- Cause: Webflow List Items must sit in a Webflow List element, and the
  element builder can't create one (no `List` type; a DOM `ul` doesn't
  count). Separately, `duplicate_component` keeps the source's prop ids,
  so bindings copy over 1:1 to the new component's instances.
- Fix: reuse an existing List as the new container (move it, restyle it)
  and turn items that must leave it into Blocks. Link props bound to the
  current item still need Current <Item> set in the Designer on each new
  instance.
- Status: workaround confirmed
- Found by: claude

### 2026-10-07 · CMS images over 4 MB are dropped silently; updates need name and slug
- Area: mcp
- Symptom: creating a CMS item with an image field `url` succeeded, but
  the field came back `null`. An update without `name` and `slug` failed
  with "Missing fields".
- Cause: Webflow's CMS image limit is 4 MB, and the API drops an image
  over it instead of returning an error. Item updates validate the
  required fields every time.
- Fix: crop and convert images to WebP locally before writing them (under
  4 MB, ideally far under), then set `{fileId, url}` or a public URL and
  read the item back to confirm the image is there. Always send `name`
  and `slug` in `fieldData` on updates. Not only those: a partial
  `update_collection_items` must resend every required field of the
  collection unchanged, or it fails with 400 "Missing fields", and one
  failing item fails the whole call. Read the item first and test on one
  item before a batch. Setting an Image field also failed with "Request
  is malformed: Missing fields" in batches of 10 or more, while the same
  items went through one or two at a time (Webflow re-hosts each image
  on update): send image updates in small batches, retry failures one
  item per call, and pass `{fileId, url}` without `alt`.
- Status: workaround confirmed
- Found by: claude

### 2026-10-07 · Month-only CMS dates display a month early
- Area: mcp
- Symptom: an item dated March 2026 rendered "February 2026".
- Cause: the date was written as `YYYY-MM-01T00:00Z`. The site timezone
  is behind UTC, so Webflow formats it as the last day of the previous
  month.
- Fix: store month-only dates as the 15th at 12:00 UTC
  (`YYYY-MM-15T12:00:00Z`), which formats as the same month in every
  timezone. Check existing items too: imported ones had the same bug.
  Full dates written at `T00:00:00Z` display a day early on a site whose
  time zone is behind UTC: write dates at `T12:00:00Z`.
- Status: fixed (CMS data)
- Found by: claude

### 2026-10-08 · Page SEO through the API: what sticks and where
- Area: mcp
- Symptom: `update_page_settings` on a CMS template took dynamic SEO text
  and published it per item. `jsonLdSchema` reported success but was
  neither stored nor published. `openGraph.imageUrl` rejects anything but
  an http URL.
- Cause: MCP/API surface limits.
- Fix: dynamic title and description use Webflow's token syntax, e.g.
  `{{wf {"path":"name","type":"PlainText"\} }} | Site` (field slug as
  path). JSON-LD and a CMS share image go in the page's head code with
  `data_scripts_tool › set_page_freeform_code`; the same tokens work there
  with HTML-escaped quotes
  (`{{wf {&quot;path&quot;:&quot;image&quot;,&quot;type&quot;:&quot;ImageRef&quot;\} }}`)
  and render per item. A `"` typed into a CMS field breaks JSON-LD built
  from it (see designer.md, "CMS text bindings inside JSON-LD can break
  the schema"). In the Designer, page settings › "+ Add field" inserts the
  same token; type plain text around it. The page settings' own Schema
  markup field on a CMS template can only be filled in the Designer (see
  designer.md, "CMS text bindings inside JSON-LD can break the schema",
  update 2026-10-16).
  `bulk_update_pages` ignores `jsonLdSchema` without an error; write a
  static page's schema with `bulk_update_pages_schema_markup` and read it
  back with `query_pages_schema_markup`. A static page's share image
  takes `openGraph.imageAssetId`; a template's CMS-bound one (`imageUrl`
  with an `ImageRef` token) fails validation, so bind it in the Designer.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · Unlinked instances lose conditional classes; link `rel` doesn't publish
- Area: mcp
- Symptom: after `unlink_component_instance`, the former root and a child
  kept an empty custom `class=""` attribute and lost their conditional
  combos. Separately, a Link created with `static_link` `rel: "noopener"`
  read back correctly through `get_settings` but published without `rel`.
- Cause: conditional classes are a typed `class` attribute driven by a
  prop (see designer.md, "Conditional classes are typed slugs, not linked
  styles"), so there is nothing to resolve once the instance is unlinked.
  The link setting's `rel` isn't written to the published markup.
- Fix: after unlinking, apply the combos as real styles (`set_style` with
  the class chain) and remove the empty `class` attribute. Set `rel` as a
  custom attribute with `set_attributes`. Check the published HTML for
  both.
  Update 2026-11-05: the setting's `rel` does publish, as a separate
  `<link rel="noopener" href="…">` element right after the `<a>`. Once
  `rel` is a custom attribute, rewrite the link setting without `rel`
  (`static_link` with `to` and `open_in_new_tab` only), or the stray
  `<link>` stays.
- Status: workaround confirmed
- Found by: claude

### 2026-10-13 · Three "manual" steps the API can do after all
- Area: mcp
- Symptom: a background image on a class, the loader's HTML Embeds and the
  site's head and footer code were listed as Designer steps.
- Cause: the routes are not obvious from the tool names.
- Fix:
  - background image: `update_style` with `background-image: url("<the
    asset's cdn.prod.website-files.com URL>")` is stored and reads back;
    position, size and repeat sent in the same call are kept (sent without
    an image they are dropped silently, so read back). The shorthand
    `background-position` was dropped even with the image on the class;
    write the longhands `background-position-x` / `background-position-y`,
    which are kept. A write's echo is not proof: read back with
    `get_styles`;
  - an HtmlEmbed's content is the setting `code` (`set_settings`, with
    `scope_component_id` inside a component). `get_all_elements` lists the
    Embed without its code, which made one project think the MCP can't
    reach it: look with `get_settings`. If `code` really is missing, read
    the code from the published HTML and have a person change it;
  - Site settings › head and footer code is `set_site_freeform_code`.
  Both read back. Check the starter site's Embed 2a still pointing at a
  placeholder URL, and empty head and footer code, before comparing
  staging with the prototype: nothing from the repo loads until they are
  set.
- Status: workaround confirmed
- Found by: claude

### 2026-10-14 · Collection List writes fail inside a slot or a component
- Area: mcp
- Symptom: `filters` writes on a Collection List inside a page-shell slot
  either reported "applied" and read back empty, or failed with
  "[Conflict] The operation could not be applied to the component map";
  one combined write (filters + sort + limit) left the list refusing every
  later write. Inside a component definition, `filters` failed with "No
  source connected. Set a source first." although source and limit read
  back correctly.
- Cause: unconfirmed; the same writes on a list at body level work.
- Fix: build the Collection List at body level, write `source`, then
  `filters`, `sort`, `limit` and `pagination` in separate `set_settings`
  calls (one key each), fill and bind the item, then `move_element` the
  list into the slot (ids, settings and bindings are kept). In a component,
  pin items with `queryMode: "curated"` and `curatedItemIds`, or set the
  filter in the Designer. A filter "field = current item" or "exclude
  current item" has no API value shape that works: Designer step. The
  element builder can't bind a CMS field at creation ("not inside a CMS
  context"): create, then bind. If a list refuses a query write once,
  stop and hand it to the Designer; later writes won't take.
  Update 2026-10-15: on another project one page's list refused sort in
  the Designer as well; a script that sorted the items from a bound
  `data-order` was written, and removed again the same day when a person
  rebuilt the list with a native sort. Report a refused native setting
  as a Designer step first, before writing workaround code.
  Update 2026-10-30, lists inside a component definition: build the list
  with `data_element_builder` (`CMSCollection`, `scope_component_id`) and
  set `source` and `limit` (one call each); every field binding inside the
  definition answers "Element is not inside a CMS context", and
  `curatedItemIds` failed with "[Conflict] … component map" after
  `queryMode: "curated"` took (sent with `static_text`, not
  `static_json`). Filters, sort, curated items and field bindings in a
  component are Designer steps; `queryMode` back to `dynamic` still
  worked. Route that worked: add the list in the Designer inside the
  component (Components panel › Edit), set source and sort there, then
  move the item content in through the API (`move_element` with
  `scope_component_id`); bindings and links survive the move. A link to
  the item in a list: Link settings › Connect › the collection's URL
  path, not Type › Collection page.
  Also: a Reference-field filter with a bound value fails ("itemRef …
  does not support bound filter values"), and `source` can't be set to a
  Multi-Reference field (the field id is dropped). Plain Text fields
  accept bound filter values: add a Plain Text slug field to the child
  collection and filter `field equals <current item Slug>`.
- Status: workaround confirmed
- Found by: claude

### 2026-10-14 · A section containing a Collection List can't become a component
- Area: mcp
- Symptom: `transform_element_to_component` on sections holding Collection
  Lists was refused: "Components can't hold a live CMS binding".
- Cause: platform limit. Unbinding the list first lets the conversion
  through, but the list inside the component can't be bound again ("not
  inside a CMS context").
- Fix: only static sections become components. Sections with lists are
  rebuilt per page or template, so a change to a card must be repeated on
  every copy; list them in the handoff. The refusal is API-only: in the
  Designer, Navigator › right-click › Create component (untick "Create N
  properties") works, the list keeps source, filter and sort, and the
  instance works on CMS templates; then add props through the API
  (`create_prop`, bind with `set_settings` and `scope_component_id`).
  Separately: a collection takes at most 60 custom fields; count before
  planning new ones.
- Status: workaround confirmed
- Found by: claude

### 2026-10-14 · An imported combo can publish as a bare class
- Area: mcp
- Symptom: tags on one page were 19.5px instead of 13px, and small
  buttons, badges and icons elsewhere picked up a heading's font size.
- Cause: the WHTML importer created `.post-card-title.is-small` while other
  "Is Small" combos existed; Webflow published its properties as a bare
  `.is-small { … }`, so every element with an `is-small` combo got them.
  The style API still reported the selector as `.post-card-title.is-small`.
- Fix: rename the imported combo (e.g. Is Compact Title) so it publishes
  under its own class. After any import, grep the published CSS for bare
  `.is-…` rules. Related: never hide a shared combo at a breakpoint to hide
  one instance; give that instance its own combo.
- Status: fixed in that project's Webflow styles
- Found by: claude

### 2026-10-15 · Keep a CMS template off the site with its toggle, not with draft
- Area: mcp
- Symptom: templates were set to draft through the API to keep their item
  pages off the site.
- Cause: `update_page_settings` exposes `draft` but not the template's
  "Publish this Collection Template page" setting (the API reads it back
  as `shouldPublish`, read-only).
- Fix: switch "Publish this Collection Template page" off in the
  template's page settings in the Designer (the template moves under
  "Unpublished Collections"), then set `draft: false` through the API.
  Draft is for static pages. Read back `shouldPublish: false`.
- Status: fixed
- Found by: human

### 2026-10-15 · Bulk rich-text content: the Designer's CSV import, not the API
- Area: mcp
- Symptom: dozens of blog posts (close to 1 MB of HTML) from an old site
  had to go into a collection; sending each body through
  `create_collection_items` means pasting every article into a tool call.
- Cause: the MCP only takes field data inline.
- Fix: clean the export into a CSV whose headers match the field names
  (a script: rewrite internal links, drop the body's own `<h1>`, strip
  `<strong>` inside headings and zero-width joiners), then CMS › the
  collection › Import in the Designer (a browser `file_upload` on the
  dialog's file input). Columns map by name; take the offered backup.
  What comes out: cover and body images are re-hosted on the site's CDN;
  items arrive staged, not draft; a `<table>` becomes one run-together
  paragraph (rebuild it as a list); image alt in rich text becomes
  `__wf_reserved_inherit`; reference fields still need an API write after
  the import. Correction: a Reference column of the referenced items'
  slugs does import, although the preview says "does not exist" for every
  row (it matches by name). The import resets `loading="lazy"` on
  rich-text images. Scheduled posts on a source site: check
  `lastPublished`, not only `isDraft`, or future-dated items go live.
- Status: workaround confirmed
- Found by: claude

### 2026-10-16 · Nested Collection Lists: Show defaults to 5, and the source shape
- Area: mcp
- Symptom: a nested list of a multi-reference field published 5 items per
  card where cards have up to 7. `get_settings` read `limit: 100` the
  whole time.
- Cause: a new nested list gets Show = 5 in the Designer, and the API's
  read-back doesn't report it. Webflow allows up to 100 nested items, so
  it isn't a platform cap.
- Fix: `set_settings` key `limit` with an explicit value, then check the
  published HTML. Don't add a second offset list to get past 5. The
  source for a nested list is `{"collectionId": <referenced collection>,
  "fieldId": <multi-reference field>}`; it binds although the read-back
  shows only `collectionId` (the Designer shows the field). Reference
  fields bind as `<refFieldId>:::<targetFieldId>`. A link to a referenced
  item's page is a Designer step. A new collection appears in the
  Designer's Pages panel only after a reload.
- Status: fixed in that project
- Found by: human

### 2026-10-16 · Custom form messages: build inside the component, keep display off the class
- Area: mcp
- Symptom: replacing Webflow's default success and error text (grey and
  pink boxes, centred, with padding), `data_whtml_builder` into a footer
  component's Form Block failed with "Parent element … not found".
- Cause: the WHTML importer only reaches elements of the page in context,
  not component definitions.
- Fix: `data_element_builder` with `scope_component_id` builds inside the
  component (a DivBlock with Paragraph children, then `set_text`). Give the
  success and error boxes a class that resets Webflow's padding,
  background and centring but sets no `display`: webflow.js shows them with
  an inline `display: block`, and a display on the class would show them
  all the time. A message that replaces a form in a shrink-wrapped column
  needs the form's width, or it jumps sideways. Check by forcing each
  state, not by sending a form.
- Status: done
- Found by: claude

### 2026-10-16 · Imported divs reject conditional visibility; a Collection List can't sit in a Link Block
- Area: mcp
- Symptom: on a CMS template, every Designer "Create conditional" on a div
  that came from the WHTML importer failed with "[Conflict] The operation
  could not be applied to the component map", on plain and reference
  fields alike. Paragraphs from the same import, and divs made with
  `data_element_builder`, took conditions fine. Separately, a nested
  Collection List (a card's tags) was refused inside a whole-card Link
  Block ("Collection List Wrapper can not be placed in a Link"), and
  `set_text ""` on a paragraph after adding child spans wiped the spans.
- Cause: unknown for the import (some state on imported Block elements;
  see also "TextBlock builder makes an uneditable Block; WHTML drops fs-*
  attributes"); the link rule is a Webflow constraint.
- Fix: for every block that needs a condition, build a DivBlock with the
  same classes before it (`data_element_builder`), `move_element` the
  children in (bindings are kept), remove the imported div, then set the
  condition in the Designer. Conditions on a reference's subfields work on
  builder divs. A card that needs a nested list is a div card with an
  absolute overlay Link Block (its `aria-label` bound to the item name).
  Clear a paragraph's text before adding spans, never after. When
  selecting in the Designer by script, check the breadcrumb before
  applying a condition: the Navigator scrolls and a stale row selects the
  wrong element.
- Status: workaround confirmed
- Found by: claude

### 2026-10-09 · A variable create can come back suffixed; `rename_variable` works
- Area: mcp
- Symptom: in a batch of ~200 variable writes (all reported success, no
  429 at 20 per call), `create_color_variable` "Group/Name 4" came back
  named "Group/Name 4-9" (CSS `--…name-4-9`). No other live variable had
  that name.
- Cause: unconfirmed; most likely a deleted variable of the starter still
  holds the name. Webflow suffixes silently and reports success.
- Fix: check the `name` in every create result, and rename any suffixed
  one: `rename_variable` now works through the MCP (ids and aliases kept;
  the CSS name follows), so AGENTS.md › Webflow MCP limits "No variable
  rename" is out of date. Also seen: a variable created in a collection
  with modes takes its base value in every mode (no gaps on read-back), so
  only the modes that differ need a write; an update without `mode_id`
  writes Base only, so a value that must hold at every breakpoint is one
  write per mode.
- Status: workaround confirmed
- Found by: claude

### 2026-10-15 · Links in CMS copy: RichText companion fields; nested link styles are Designer-only
- Area: mcp
- Symptom: final copy added ~180 links inside running text, but most of it
  sat in PlainText fields, which can't hold a link. Once the links were in,
  they were invisible (global links are plain: inherited colour, no
  underline), and the style API couldn't write a `.copy-class a` rule.
- Cause: a field's type can't be changed, and a Paragraph can't bind to a
  RichText field. Nested ("When nested inside of") styles aren't in the
  API, and a bound RichText in the Designer has no child link to select.
- Fix:
  - add a RichText companion field per PlainText field ("Intro Rich"),
    fill it (the linked version where the text has links, the plain text
    wrapped in `<p>` otherwise), then in the template build a `RichText`
    element next to the paragraph with the same classes
    (`data_element_builder`), bind `richText` to the new field
    (`set_settings`) and remove the paragraph. Keep the PlainText fields
    filled: "is set" visibility conditions still read them. A RichText
    built through the API starts with Webflow's sample content; the
    binding replaces it on publish;
  - static text with a link: rebuild the paragraph with the WHTML builder
    (`<p>… <a href>…</a> …</p>`), then remove the custom `href` attribute
    the importer adds to the link;
  - link style: build a temporary **unbound** RichText with the same
    classes through the API (its sample content has links), select a link
    in it in the Designer, selector › All Links › "Nest selector inside
    of", set the styles, then remove the temporary block: the nested
    style stays. Point the sample link away from the current page, or the
    selector picks up a Current state. Bind colours with the variable dot:
    a colour typed into the Custom value editor published as
    `color: @var_variable-…` (invalid CSS). After publishing, grep the
    CSS for `@var_`. Plain Link elements in a paragraph can take a class
    instead, which the API can write (`text-decoration-thickness`,
    `text-underline-offset`, `text-decoration-color`). A `var(--…)` typed
    into the custom-value editor can also publish as `@var_variable-…`:
    Option-click the property label to reset it, enter it again (or bind
    with the dot), republish. Nested selectors made in the Designer stay
    invisible to the API (`update_style` "… > All Paragraphs not found");
    for headings, set the nested selector's Typography Styles mode and
    override only what differs;
  - `ul`/`li`/`p` in a bound Rich Text: in the temporary unbound copy,
    pick the HTML tag in the selector with Down + Return (clicking the
    menu item often doesn't stick), then tick "Nest selector inside of
    <class>". Setting a property on a classless child without that step
    creates a stray class named after the element: undo it;
  - transitions: `update_style` with `property_name: "transition"` and a
    shorthand value (`height 350ms cubic-bezier(…)`) is stored, reads
    back and publishes; variant styles take it too;
  - a field's type can't change, and deleting a field and re-creating it
    with the same name gives slug `<slug>-2` (the old slug stays
    reserved): re-bind templates to it and re-apply field groups. Decide
    Plain vs Rich text per field before importing: does the source text
    link inside it?
- Status: workaround confirmed
- Found by: claude
