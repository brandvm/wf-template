// Style guide sidebar: marks the link of the section in view with
// `w--current`, the class Webflow itself puts on a link to the section
// being read. In Webflow nothing is needed (style the link's Current
// state); here this module stands in for it.
// Markup: [data-sg-nav] holding the same links on every page of the guide:
// each page (/design/foundations), and its sections (/design/foundations#colors).
// Only the sections of the page being read are followed; the page's own link
// carries w--current in the markup, as Webflow writes it.
export function initStyleGuideNav() {
  const nav = document.querySelector<HTMLElement>('[data-sg-nav]');
  if (!nav) return;
  const trim = (p: string) => p.replace(/\/$/, '');
  const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href*="#"]')).filter((a) => trim(a.pathname) === trim(location.pathname));
  const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  const update = () => {
    const line = window.innerHeight * 0.3;
    let current = 0;
    targets.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= line) current = i; });
    links.forEach((a, i) => a.classList.toggle('w--current', i === current));
  };
  // A list that scrolls (sideways on small screens, down when it is taller
  // than the window): bring a focused link, and its focus ring, fully into view.
  nav.addEventListener('focusin', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('a');
    if (!a || (nav.scrollWidth <= nav.clientWidth && nav.scrollHeight <= nav.clientHeight)) return;
    const r = a.getBoundingClientRect(), b = nav.getBoundingClientRect();
    if (r.left < b.left + 16) nav.scrollLeft -= b.left + 16 - r.left;
    else if (r.right > b.right - 16) nav.scrollLeft += r.right - b.right + 16;
    if (r.top < b.top + 8) nav.scrollTop -= b.top + 8 - r.top;
    else if (r.bottom > b.bottom - 8) nav.scrollTop += r.bottom - b.bottom + 8;
  });
  // On small screens the list is a strip that scrolls sideways: start it at
  // the page being read.
  const page = nav.querySelector<HTMLElement>('a[aria-current="page"]');
  if (page && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += page.getBoundingClientRect().left - nav.getBoundingClientRect().left - 16;
  if (!links.length) return;
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}
