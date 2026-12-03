// Ratio audit: load each page at 14 screen shapes (heights as well as
// widths: short laptops, ultrawide, tall tablets, rotated phones) and report
// every pinned stage (a sticky element one screen tall) whose content
// spills past the bottom of the screen, and any page that scrolls sideways.
//   pnpm ratios [/path …]
// Pages: the ones given, else every index.html in the prototype. The dev
// server is used if it runs, started for the run if not.
// `pnpm screens` checks widths at one height, so a pinned section that
// only breaks on a short or very wide screen passes it; this check is for
// pages with pinned or full-screen sections.
// Not counted: content inside a box that clips it, anything hidden or
// `aria-hidden="true"` (backgrounds), and anything inside
// `[data-ratio-exempt]` (media meant to be cut by the fold, such as a hero
// image that grows past the screen).
// Fails when any stage spills or any page scrolls sideways at any shape.
import { args, pages, devServer, chromium } from './lib.mjs';

const { pos } = args();
const SHAPES = [
  [1440, 900], [1440, 700], [1280, 600], [986, 520], [1366, 768], [2560, 1080], [2240, 1260],
  [1024, 1366], [820, 1180], [1080, 1920], [390, 844], [360, 640], [844, 390], [667, 375],
];
const list = pos.length ? pos : pages();

const server = await devServer();
const browser = await (await chromium()).launch();
let bad = 0;
try {
  for (const p of list) {
    console.log(p);
    for (const [w, h] of SHAPES) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      await page.goto(server.url + p, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      const res = await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const name = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '');
        document.documentElement.style.scrollBehavior = 'auto';
        const out = [];
        const stages = [...document.querySelectorAll('*')].filter((el) => getComputedStyle(el).position === 'sticky'
          && el.clientHeight >= innerHeight - 2 && el.children.length && !el.matches('canvas'));
        for (const st of stages) {
          const track = st.parentElement;
          // Scroll so the stage is pinned (a little into its track).
          scrollTo(0, track.getBoundingClientRect().top + scrollY + Math.min(40, track.offsetHeight - innerHeight));
          await wait(250);
          const sb = st.getBoundingClientRect();
          let worst = 0, who = '';
          st.querySelectorAll('*').forEach((el) => {
            if (el.closest('[aria-hidden="true"], [data-ratio-exempt]')) return;
            const cs = getComputedStyle(el);
            if (cs.visibility === 'hidden' || cs.display === 'none') return;
            // Content clipped by an inner overflow box is fine.
            for (let a = el.parentElement; a && a !== st; a = a.parentElement) {
              if (/hidden|clip/.test(getComputedStyle(a).overflowY)) return;
            }
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) return;
            const over = r.bottom - sb.bottom;
            if (over > worst) { worst = over; who = name(el); }
          });
          out.push({ stage: name(st).slice(0, 40), spill: Math.round(worst), who });
        }
        return { out, wide: document.documentElement.scrollWidth - innerWidth };
      });
      const spills = res.out.filter((o) => o.spill > 1);
      if (spills.length || res.wide > 0) bad++;
      console.log(`  ${w}×${h}${res.wide > 0 ? `  scrolls sideways +${res.wide}px` : ''}${res.out.length ? '' : '  (no pinned stage)'}`);
      for (const o of res.out) {
        console.log(`    ${o.spill > 1 ? 'SPILL' : 'ok   '} ${o.stage}${o.spill > 1 ? `  ${o.spill}px past the screen (${o.who.slice(0, 60)})` : ''}`);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop();
}
console.log(bad ? `\n${bad} page shape(s) with problems` : `\nevery pinned stage fits at all ${SHAPES.length} shapes`);
process.exit(bad ? 1 : 0);
