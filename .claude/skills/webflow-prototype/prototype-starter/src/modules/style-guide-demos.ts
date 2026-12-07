// The style guide's demos can be used, and never affect the page.
//   [data-sg-demo]   links don't leave or jump, forms don't send
//   [data-live]      a framed page: it catches the mouse and the wheel only
//                    after a click, until Done, Escape or a click outside
//   [data-copy]      copies its value
//   [data-copy-file] copies a file: an SVG’s code, or a PNG as a picture
//   [data-type-test] type over a text style
//   [data-play]      plays a motion sample
import { glideTo } from './glide';

export function initStyleGuideDemos() {
  // A page shown in one of the guide's frames (?embed=1, the navbar on
  // Home): nothing leaves the frame, its scroll stays in it, and Escape
  // hands the mouse back to the guide when no menu is open.
  if (new URLSearchParams(location.search).has('embed') && window.parent !== window) {
    document.documentElement.style.overscrollBehavior = 'contain';
    document.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) e.preventDefault(); }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('[data-nav-panel].is-open')) parent.postMessage('sg-live-stop', location.origin); });
  }
  const guide = document.querySelector<HTMLElement>('.sg-content');
  if (!guide) return;

  // One quiet message, fixed in the corner, so nothing on the page moves.
  const note = document.createElement('div');
  note.className = 'sg-note';
  note.setAttribute('role', 'status');
  document.body.append(note);
  let timer = 0;
  const say = (text: string) => {
    note.textContent = text;
    note.classList.add('is-on');
    clearTimeout(timer);
    timer = window.setTimeout(() => note.classList.remove('is-on'), 1800);
  };

  const DEMO = '[data-sg-demo], .sg-preview, .sg-theme-frame, .sg-ramp, .sg-tiles, .sg-row-demo > p, .sg-row-demo > [data-sg-type]';
  guide.addEventListener('click', (e) => {
    const t = e.target as Element;
    const a = t.closest('a');
    if (a?.closest(DEMO)) {
      e.preventDefault();
      const to = a.getAttribute('href') ?? '';
      say(!to || to.startsWith('#') ? 'Works. This is a demo, so nothing opens.' : `On the site this opens ${to}`);
    }
    const c = t.closest<HTMLElement>('[data-copy]');
    if (c) {
      const v = c.dataset.copy!;
      const done = () => say(`Copied ${v}`);
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(done, () => say(v));
      else say(v);
    }
    const file = t.closest<HTMLElement>('[data-copy-file]');
    if (file) {
      // An SVG is copied as its code, a PNG as a picture. The promise goes in
      // the clipboard item itself: Safari drops a copy made after a wait.
      const url = file.dataset.copyFile!;
      const svg = url.endsWith('.svg');
      const get = fetch(url).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return svg ? new Blob([await r.text()], { type: 'text/plain' }) : new Blob([await r.arrayBuffer()], { type: 'image/png' }); });
      navigator.clipboard.write([new ClipboardItem({ [svg ? 'text/plain' : 'image/png']: get })]).then(() => say(svg ? 'SVG code copied' : 'PNG copied'), () => say('This browser can’t copy it. Use Download.'));
    }
    const pick = t.closest<HTMLElement>('[data-type-class]');
    if (pick) {
      const box = pick.closest('[data-type-test]')!;
      box.querySelectorAll('[data-type-class]').forEach((b) => { const on = b === pick; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
      box.querySelector('[data-type-text]')!.className = pick.dataset.typeClass!;
    }
    const play = t.closest('[data-play]');
    if (play) {
      const dot = play.parentElement!.querySelector('.sg-motion-dot')!;
      dot.classList.remove('is-playing');
      void (dot as HTMLElement).offsetWidth;
      dot.classList.add('is-playing');
    }
  });
  guide.addEventListener('submit', (e) => { e.preventDefault(); say('Works. Nothing was sent.'); });
  guide.querySelectorAll('[data-sg-demo] input, [data-sg-demo] textarea').forEach((i) => i.setAttribute('autocomplete', 'off'));
  // Enter would add lines, and a paste could bring styles.
  guide.querySelectorAll<HTMLElement>('[data-type-text]').forEach((x) => {
    x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); x.blur(); } });
    x.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s+/g, ' ')); });
    const first = x.textContent;
    x.addEventListener('blur', () => { if (!x.textContent?.trim()) x.textContent = first; });
  });

  // Framed pages.
  const frames = Array.from(guide.querySelectorAll<HTMLElement>('[data-live]'));
  const stop = (f: HTMLElement) => { f.classList.remove('is-on'); f.querySelector('iframe')!.tabIndex = -1; };
  frames.forEach((f) => {
    const frame = f.querySelector('iframe')!;
    f.querySelector('[data-live-start]')!.addEventListener('click', () => {
      frames.forEach((x) => x !== f && stop(x));
      f.classList.add('is-on');
      frame.tabIndex = 0;
      frame.focus({ preventScroll: true });
    });
    f.querySelector('[data-live-stop]')!.addEventListener('click', () => { stop(f); f.querySelector<HTMLElement>('[data-live-start]')!.focus({ preventScroll: true }); });
  });
  document.addEventListener('pointerdown', (e) => frames.forEach((f) => { if (f.classList.contains('is-on') && !f.contains(e.target as Node)) stop(f); }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') frames.forEach(stop); });
  // Escape pressed inside a frame, when the frame itself had nothing to close.
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'sg-live-stop') frames.forEach(stop); });

  // The list of sections: a section of this page is a jump that doesn't fill
  // the Back button's history; another page of the guide opens as usual.
  // Either way the section's heading lands 1.5em under whatever covers the
  // top of the screen: the nav (--nav-bottom, from nav.ts), and on tablets
  // and phones the strip of links under it. The nav changes on the way (its
  // strip hides going down and comes back going up, the pill widens past
  // half a screen), so the glide aims again on every frame and ends in the
  // right place: no correction afterwards, no snap.
  const trim = (p: string) => p.replace(/\/$/, '');
  const list = document.querySelector<HTMLElement>('[data-sg-nav]');
  const headOf = (section: HTMLElement) => section.querySelector<HTMLElement>('.sg-section-head') ?? section;
  const land = (section: HTMLElement, glide: boolean) => glideTo(headOf(section), { under: list, glide });
  document.querySelectorAll<HTMLAnchorElement>('[data-sg-nav] a[href*="#"], .sg-hero-link').forEach((a) => a.addEventListener('click', (e) => {
    if (!a.hash || trim(a.pathname) !== trim(location.pathname)) return;
    const to = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!to) return;
    e.preventDefault();
    land(to, true);
    history.replaceState(null, '', a.hash);
    to.tabIndex = -1;
    to.focus({ preventScroll: true });
  }));
  // Opened from another page at a section (/design/foundations#colors): the
  // browser has jumped by the section's scroll margin; put the heading under the nav.
  const opened = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (opened?.classList.contains('sg-section')) window.addEventListener('load', () => requestAnimationFrame(() => land(opened, false)), { once: true });
}
