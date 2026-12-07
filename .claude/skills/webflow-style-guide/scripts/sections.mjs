// The sections every style guide has: id, the title the sidebar shows, and
// the line under the heading that tells a new reader what the section is
// for. A section with no content is left out; no other section may be
// added. Grid, icons, motion, accessibility and editing only have what a
// project writes in design/style-guide/docs/. Shared by the generator and
// the check.
export const SECTIONS = [
  ['overview', 'Overview', ''],
  ['colors', 'Colors', 'The raw palette. Where a theme role exists for the job (a background, a text colour, a border), use the role and not the colour itself.'],
  ['themes', 'Themes', 'A theme is one mode of the semantic colours. Put its class on a section and everything inside follows: backgrounds, text, borders and buttons.'],
  ['typography', 'Typography', 'One class per text role. Sizes change per breakpoint through variables, so a text element needs one class and no overrides.'],
  ['utilities', 'Utilities', 'Single-purpose classes for a one-off change. Add one next to a type class before making a new combo.'],
  ['spacing', 'Spacing, radius and layout', 'The values every gap, padding, corner and container comes from. Pick one of these before typing a number.'],
  ['grid', 'Grid', 'The columns every section lines up with, and how the page grows with the screen.'],
  ['icons', 'Icons', 'The icon set, its sizes and its colours.'],
  ['buttons', 'Buttons and links', 'Every button and link style, with its variants. States (hover, focus, pressed) are named in each note.'],
  ['forms', 'Forms', 'Fields, labels and messages as they look inside a form.'],
  ['components', 'Components', 'Reusable blocks. In Webflow each one is a component: insert an instance, never copy the markup.'],
  ['motion', 'Motion', 'What moves, how long it takes, and what happens when someone asks for less of it.'],
  ['accessibility', 'Accessibility', 'What every page has to pass before it goes live.'],
  ['editing', 'For editors', 'How to change content and make a new page without breaking the design.'],
  ['page-sections', 'Page sections', 'Whole sections at half size. Each is removed from here once its page is built.'],
  ['other-classes', 'Other classes', 'Classes with no specimen above. They are applied here so Webflow’s “Clean up unused styles” can’t delete them.'],
];
// The pages the guide is split into, in this order, each at /design/<slug>.
// Visitors see it as the design system (gen-style-guide.mjs › NAME); its
// sources stay in design/style-guide/ (config.json, items, docs).
// slug, the title the page and the sidebar show, the line under the page's
// title, and its sections in page order. A page with no section that has
// content is left out. The first page is the start page (its own hero or
// title, the overview). A page with one section shows that section's intro
// and no second heading.
export const PAGES = [
  ['overview', 'Overview', '', ['overview']],
  ['foundations', 'Foundations', 'The values everything else is built from: colours, themes, spacing, the grid, icons and the single-purpose classes.', ['colors', 'themes', 'spacing', 'grid', 'icons', 'utilities']],
  ['typography', 'Typography', '', ['typography']],
  ['components', 'Components', 'Buttons, form parts and the blocks pages are made of. In Webflow each block is a component: insert an instance, never copy the markup.', ['buttons', 'forms', 'components']],
  ['sections', 'Page sections', '', ['page-sections']],
  ['how-to-edit', 'How to edit', 'How things move, what every page has to pass, and how to change content without breaking the design.', ['motion', 'accessibility', 'editing']],
  ['other-classes', 'Other classes', '', ['other-classes']],
];
export const pageOf = (id) => PAGES.find(([, , , ids]) => ids.includes(id));
// A page's address. Webflow URLs have no trailing slash.
export const hrefOf = (slug) => `/design/${slug}`;
// The id a section gets in the page. Webflow refuses "forms" as an element
// id (it drops it on import and on write), so that section is anchored as
// "form-elements"; every other section uses its own key.
export const anchorOf = (id) => (id === 'forms' ? 'form-elements' : id);
// Sections whose rows are specimens a project supplies (items or page blocks).
export const SPECIMEN_SECTIONS = ['buttons', 'forms', 'components', 'page-sections'];
