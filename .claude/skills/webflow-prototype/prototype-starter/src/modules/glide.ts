// Glide to an element so its top lands a gap under whatever covers the top
// of the screen: the nav (--nav-bottom, which a project's nav script writes;
// 0 when none does), and any sticky strip passed in `under`. What covers the
// top can change on the way, so the glide aims again on every frame and ends
// in the right place: no correction afterwards, no snap. Scrolling or a key
// gives the page back. Used by the style guide's sections.
// A project with the smooth-scroll recipe can glide with Lenis instead: pass
// its instance where this calls window.scrollTo.

let chase = 0;
const release = () => { cancelAnimationFrame(chase); chase = 0; };
for (const t of ['wheel', 'touchstart', 'keydown']) window.addEventListener(t, release, { passive: true });

const navBottom = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-bottom')) || 0;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function glideTo(target: HTMLElement, { gap = 1.5, under = null as HTMLElement | null, glide = true } = {}) {
  const cover = () => Math.max(navBottom(), under && getComputedStyle(under).flexDirection === 'row' ? under.getBoundingClientRect().bottom : 0);
  const off = () => target.getBoundingClientRect().top - cover() - gap * parseFloat(getComputedStyle(document.body).fontSize);
  release();
  if (!glide || reduced()) { window.scrollTo({ top: window.scrollY + off(), behavior: 'instant' }); return; }
  const t0 = performance.now();
  let still = 0;
  const step = () => {
    const d = off();
    still = Math.abs(d) < 0.5 ? still + 1 : 0;
    // A long way is a quick glide (lerp), and never longer than 2.5s.
    window.scrollTo({ top: window.scrollY + (Math.abs(d) < 1 ? d : d * 0.16), behavior: 'instant' });
    if (still < 12 && performance.now() - t0 < 2500) chase = requestAnimationFrame(step); else chase = 0;
  };
  step();
}
