// scripts/progress.mjs against a throwaway repo with this template's skills,
// and against the fixtures in tests/fixtures/progress/ (kit's @weftly/progress
// runs the same fixtures, so the two can't drift). Run by `pnpm test` with
// node --test (not Playwright). After a deliberate change to the rules,
// rewrite the golden files with WF_UPDATE_FIXTURES=1 and copy the folder to
// kit's packages/progress/test/fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as progress from '../scripts/progress.mjs';

const { itemId, parseChecklists, serialize, empty, migrate, applies, cycleMonth } = progress;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function repo() {
  // Inside a workspace folder of its own, so ../prototype is this test's.
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wf-progress-')), 'repo');
  fs.cpSync(path.join(root, '.claude/skills'), path.join(dir, '.claude/skills'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'docs/handoff'), { recursive: true });
  fs.copyFileSync(path.join(root, 'docs/handoff/progress.json'), path.join(dir, 'docs/handoff/progress.json'));
  fs.writeFileSync(path.join(dir, 'webflow-build.config.json'), JSON.stringify({ pages: ['/', '/about'] }));
  return dir;
}
const run = (dir, ...args) => execFileSync('node', [path.join(root, 'scripts/progress.mjs'), ...args], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const fails = (dir, ...args) => {
  try {
    run(dir, ...args);
  } catch (err) {
    return err.stderr.toString();
  }
  assert.fail(`expected pnpm progress ${args.join(' ')} to fail`);
};
const read = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'docs/handoff/progress.json'), 'utf8'));

test('the seed file is empty and in the current format', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'docs/handoff/progress.json'), 'utf8')), empty());
});

test('item ids are sha1 of group and text', () => {
  assert.equal(
    itemId('build/Before building', 'Final designs approved in writing, every page at every breakpoint (an approved localhost prototype counts).'),
    'aee8a1a351c7',
  );
});

test('the parser keeps tagged items only, with Markdown made plain', () => {
  const [g] = parseChecklists('## Checks (a hint)\n\nSome prose.\n- [Claude] Run **pnpm build**\n  and look\n- not an item\n');
  assert.equal(g.title, 'Checks');
  assert.equal(g.hint, 'a hint');
  assert.deepEqual(g.items, [{ owner: 'claude', text: 'Run pnpm build and look' }]);
});

test('tick finds the item by the start of its text and records who', () => {
  const dir = repo();
  run(dir, 'tick', 'before building', 'final designs', '--by', 'you');
  // The first build tick starts the build plan; ticks are keyed by plan and checklist.
  assert.deepEqual(read(dir).plans.map((x) => [x.id, x.kind, x.status]), [['build', 'new-build', 'active']]);
  const t = read(dir).ticks['build/build/Before building'];
  const [id] = Object.keys(t);
  assert.equal(id, 'aee8a1a351c7');
  assert.equal(t[id].by, 'you');
  run(dir, 'untick', 'before building', 'final designs');
  assert.deepEqual(read(dir).ticks, {});
});

test('per-page checklists need --page, and vague names say what they match', () => {
  const dir = repo();
  assert.match(fails(dir, 'tick', 'page done', 'x'), /--page/);
  assert.match(fails(dir, 'tick', 'pre-launch', 'x'), /matches/);
  assert.match(fails(dir, 'tick', 'nope', 'x'), /No checklist/);
  const page = parseChecklists(fs.readFileSync(path.join(root, '.claude/skills/webflow-build/checklists.md'), 'utf8')).find((g) => g.title === 'Page done');
  run(dir, 'tick', 'page done', page.items[0].text.slice(0, 30), '--page', '/about', '--by', 'check');
  assert.ok(read(dir).ticks['build/build/page//about']);
});

test('one tick per line, sorted, so two Macs merge cleanly', () => {
  const p = empty();
  p.ticks = { 'b/x': { z: { text: 'Z', by: 'you', at: 't' }, a: { text: 'A', by: 'claude', at: 't' } } };
  const lines = serialize(p).split('\n');
  const a = lines.findIndex((l) => l.includes('"a": {'));
  const z = lines.findIndex((l) => l.includes('"z": {'));
  assert.ok(a > 0 && z === a + 1, 'each tick is one line, in id order');
  assert.deepEqual(JSON.parse(serialize(p)), p);
});

test('a plan’s stage is derived until it is set, and requests are listed', () => {
  const dir = repo();
  assert.match(run(dir, 'show'), /No plan running/);
  run(dir, 'plan', 'add', 'new-build');
  assert.match(run(dir, 'show'), /build \(new-build\) · stage: Before building/);
  fs.mkdirSync(path.join(dir, '../prototype'), { recursive: true });
  fs.writeFileSync(path.join(dir, '../prototype/package.json'), '{}');
  assert.match(run(dir, 'show'), /build \(new-build\) · stage: Prototype/, 'a site with a prototype starts at the Prototype stage');
  fs.rmSync(path.join(dir, '../prototype'), { recursive: true });
  run(dir, 'stage', 'pre-launch');
  assert.equal(read(dir).plans[0].stage, 'Pre-launch QA');
  run(dir, 'stage', 'auto');
  assert.equal(read(dir).plans[0].stage, undefined);
  run(dir, 'todo', 'Send the client the staging link');
  assert.match(run(dir, 'show'), /Requests:\n {2}☐ Send the client the staging link/);
  run(dir, 'todo-done', 'send the client');
  assert.equal(read(dir).todos[0].done, true);
});

test('plans: add, list and end; a second of a kind is refused; recurring ones get a cycle', () => {
  const dir = repo();
  run(dir, 'plan', 'add', 'seo');
  assert.match(fails(dir, 'plan', 'add', 'seo'), /running already/);
  assert.match(fails(dir, 'plan', 'add', 'nope'), /Plan kinds/);
  run(dir, 'plan', 'add', 'new-build');
  const p = read(dir);
  assert.deepEqual(p.plans.map((x) => x.id), ['seo', 'build']);
  assert.ok(p.plans[0].cycle.day >= 1);
  run(dir, 'plan', 'end', 'build');
  assert.equal(read(dir).plans[1].status, 'done');
  assert.deepEqual(read(dir).history.map((h) => h.text), ['Started seo', 'Started new-build', 'Finished new-build']);
  assert.match(fails(dir, 'tick', 'before building', 'final designs'), /No checklist called "before building"/);
});

test('format 1 reads as one New build plan, ticks moved under build/, ids kept', () => {
  const p = migrate({ format: 1, stage: 'Pages', ticks: { 'build/Before building': { aee8a1a351c7: { text: 'x', by: 'you', at: 't' } } }, todos: [], components: ['Nav'] });
  assert.equal(p.format, 3);
  assert.deepEqual(p.plans.map((x) => [x.id, x.stage]), [['build', 'Pages']]);
  assert.ok(p.ticks['build/build/Before building'].aee8a1a351c7);
  assert.deepEqual(p.components, ['Nav']);
});

test('SEO, Maintenance and Optimization checklists tick into their own plan', () => {
  const dir = repo();
  run(dir, 'plan', 'add', 'optimization');
  assert.match(fails(dir, 'tick', 'baseline', 'search console has'), /No item in "Baseline"/);
  run(dir, 'plan', 'add', 'seo');
  assert.match(fails(dir, 'tick', 'baseline', 'search console has'), /matches/);
  run(dir, 'tick', 'baseline', 'search console has', '--by', 'check', '--plan', 'seo');
  const ticks = read(dir).ticks;
  const key = Object.keys(ticks).find((k) => k.startsWith('seo/'));
  assert.equal(key, 'seo/seo/Baseline');
  assert.match(run(dir, 'show'), /seo \(seo\) · cycle \d{4}-\d{2}\n(?: {2}.*\n)* {2}☐ seo\/Baseline {2}1\/5/);
});

// ── Format 3: profile, conditions, [Ask client], skips, reviews, months ──

test('tags, {if …} conditions and an ask item’s follow-up never change an id', () => {
  const [g] = parseChecklists([
    '## G',
    '- [Person] Cookie consent banner?',
    '- [Claude] Cookie consent banner? {if cms}',
    '- [Ask client] Cookie consent banner? → [Claude] {if ecommerce, package: pro}',
    '- [Ask client] Cookie consent banner?',
    '  → [Person]',
    '- [Claude] Redirect map: every old URL → its closest new page.',
  ].join('\n'));
  const [person, claude, asked, wrapped, arrow] = g.items;
  assert.deepEqual(person, { owner: 'person', text: 'Cookie consent banner?' });
  assert.deepEqual(claude, { owner: 'claude', text: 'Cookie consent banner?', when: ['cms'] });
  assert.deepEqual(asked, { owner: 'ask-client', text: 'Cookie consent banner?', then: 'claude', when: ['ecommerce', 'package:pro'] });
  assert.deepEqual(wrapped, { owner: 'ask-client', text: 'Cookie consent banner?', then: 'person' });
  assert.equal(arrow.text, 'Redirect map: every old URL → its closest new page.', 'only an [Ask client] item has a follow-up');
});

test('heading and sub-heading conditions go on their items; the title has none', () => {
  const groups = parseChecklists('## Shop (once) {if ecommerce}\n\n- [Person] A test purchase.\n\n## QA\n\nLanguages {if multilingual}\n- [Claude] Each language checked.\n');
  assert.deepEqual(groups.map((g) => [g.title, g.hint, g.items[0].when]), [['Shop', 'once', ['ecommerce']], ['QA · Languages', undefined, ['multilingual']]]);
});

test('a profile keeps the items whose conditions hold; what it doesn’t say counts as true', () => {
  const it = (...when) => ({ owner: 'claude', text: 'x', when });
  const profile = { platform: 'webflow', type: 'new-build', features: ['cms', 'forms'], packages: { seo: 'growth' } };
  assert.ok(applies(it('cms'), profile, 'seo'));
  assert.ok(!applies(it('cms', 'ecommerce'), profile, 'seo'), 'every term holds');
  assert.ok(applies(it('ecommerce|cms'), profile, 'seo'), 'a | b is either');
  assert.ok(applies(it('!type:migration'), profile, 'seo'));
  assert.ok(!applies(it('type:migration'), profile, 'seo'));
  assert.ok(applies(it('package:growth'), profile, 'seo'), 'the package of the plan’s kind');
  assert.ok(!applies(it('package:growth'), profile, 'maintenance') === false, 'no maintenance package: unknown, so it applies');
  assert.ok(applies(it('ecommerce'), {}, 'seo'), 'no profile: every item');
  assert.ok(!applies(it('ecommerce'), { features: [] }, 'seo'), 'an empty feature list says the site has none');
});

test('extends: puts the other list first, merges same-titled groups, and refuses a loop or a missing list', () => {
  const lists = { a: '## One\n- [Person] From a.\n', b: 'extends: a\n\n## One\n- [Claude] From b.\n## Two\n- [Person] Only b.\n', loop: 'extends: loop\n## X\n- [Person] y\n' };
  const resolve = (ref) => lists[ref];
  assert.deepEqual(parseChecklists(lists.b, { resolve }).map((g) => [g.title, g.items.map((i) => i.text)]), [['One', ['From a.', 'From b.']], ['Two', ['Only b.']]]);
  assert.throws(() => parseChecklists(lists.loop, { resolve }), /circle/);
  assert.throws(() => parseChecklists('extends: nope\n', { resolve }), /no list called "nope"/);
});

test('a recurring plan’s month starts on its cycle day', () => {
  const plan = { id: 'seo', kind: 'seo', cycle: { day: 2 } };
  assert.equal(cycleMonth(plan, '2026-11-01T23:00:00.000Z'), '2026-10');
  assert.equal(cycleMonth(plan, '2026-11-02'), '2026-11');
  assert.equal(cycleMonth(plan, '2026-01-01'), '2025-12');
});

// ── The fixtures, shared with kit's @weftly/progress ────────────────────
const FIX = path.join(root, 'tests/fixtures/progress');
const fixture = (name) => fs.readFileSync(path.join(FIX, name), 'utf8');
const UPDATE = process.env.WF_UPDATE_FIXTURES === '1';
function golden(name, actual) {
  if (UPDATE) fs.writeFileSync(path.join(FIX, name), actual);
  assert.equal(actual, fixture(name), `${name} (WF_UPDATE_FIXTURES=1 rewrites it after a deliberate change)`);
}
const resolveFixture = (ref) => {
  try {
    return fixture(`lists/${ref}.md`);
  } catch {
    return undefined;
  }
};
const fixtureLists = () => ['build', 'seo'].flatMap((set) => parseChecklists(fixture(`lists/${set}.md`), { resolve: resolveFixture }).map((g) => ({ ...g, set })));

/** ops.json applied with the exported functions; kit's tests run the same script with its own. */
function runOps(script) {
  const lists = fixtureLists();
  const p = migrate(JSON.parse(fixture(script.start)));
  for (const op of script.ops) {
    if (op.op === 'profile') {
      progress.setProfile(p, op.patch);
      continue;
    }
    if (op.op === 'plan-add') {
      p.plans.push(progress.newPlan(op.kind, p.plans.map((x) => x.id), op.on));
      continue;
    }
    const plan = p.plans.find((x) => x.id === op.plan);
    const g = lists.find((x) => x.set === op.set && x.title === op.group);
    const group = progress.viewGroup(p, plan, g, op.page ? `build/page/${op.page}` : `${g.set}/${g.title}`);
    if (op.op === 'add') {
      progress.addItem(p, plan, group, op.text);
      continue;
    }
    const item = progress.findItem(group, op.item);
    const month = progress.isMonthly(plan, group) ? (op.month ?? cycleMonth(plan, op.at ?? script.now)) : undefined;
    const t = { plan, group, item, month };
    if (op.op === 'tick') progress.tick(p, t, { by: op.by, at: op.at });
    else if (op.op === 'untick') progress.untick(p, t);
    else if (op.op === 'skip') progress.skip(p, t, { reason: op.reason, by: op.by, at: op.at });
    else if (op.op === 'unskip') progress.unskip(p, t);
    else if (op.op === 'ask') progress.ask(p, t, { via: op.via, at: op.at });
    else if (op.op === 'answer') progress.answer(p, t, { answer: op.answer, note: op.note, at: op.at });
    else if (op.op === 'review') progress.review(p, t, { result: op.result, ran: op.ran, output: op.output, at: op.at });
    else if (op.op === 'accept') progress.accept(p, t, { at: op.at });
    else if (op.op === 'hide') progress.hideItem(p, plan, group, item);
    else if (op.op === 'reword') progress.rewordItem(p, plan, group, item, op.text);
    else throw new Error(`Unknown op ${op.op}`);
  }
  return p;
}

/** What each running plan shows at `now`: its groups, their keys and counts, each item's id and state, the stage. */
function views(p, lists, script) {
  return p.plans.filter((x) => x.status === 'active').map((plan) => {
    const month = progress.isRecurring(plan) ? cycleMonth(plan, script.now) : undefined;
    const groups = progress.planGroups(p, plan, lists, { pages: script.pages, prototype: false });
    const builds = plan.kind === 'new-build' || plan.kind === 'migration';
    return {
      id: plan.id,
      ...(month ? { month } : {}),
      ...(builds ? { stage: progress.stageOf(p, plan, groups) } : {}),
      groups: groups.map((g) => ({
        id: g.id,
        key: progress.groupKey(plan, g, month),
        counts: progress.counts(p, plan, g, month),
        items: g.items.map((it) => ({ id: it.id, owner: it.owner, text: it.text, ...(it.then ? { then: it.then } : {}), state: progress.itemState(p, plan, g, it, month).state })),
      })),
    };
  });
}

test('fixtures: the lists parse to lists.expected.json', () => {
  const parsed = Object.fromEntries(['build', 'seo'].map((set) => [set, parseChecklists(fixture(`lists/${set}.md`), { resolve: resolveFixture })]));
  golden('lists.expected.json', `${JSON.stringify(parsed, null, 2)}\n`);
});

test('fixtures: format 2 reads as it is and writes as format 3', () => {
  golden('format-2.out.json', serialize(migrate(JSON.parse(fixture('format-2.json')))));
});

test('fixtures: a format 3 file is written back byte for byte', () => {
  assert.equal(serialize(migrate(JSON.parse(fixture('format-3.json')))), fixture('format-3.json'));
});

test('fixtures: format 1 reads as one build plan with its ids', () => {
  const p = migrate(JSON.parse(fixture('format-1.json')));
  assert.deepEqual(p.ticks['build/build/Before building']['47f841f9d5e2'].by, 'you');
  assert.deepEqual([p.plans[0].id, p.plans[0].stage, p.format], ['build', 'Pages', 3]);
});

test('fixtures: ops.json gives ops.out.json and views.expected.json', () => {
  const script = JSON.parse(fixture('ops.json'));
  const p = runOps(script);
  golden('ops.out.json', serialize(p));
  golden('views.expected.json', `${JSON.stringify(views(migrate(JSON.parse(serialize(p))), fixtureLists(), script), null, 2)}\n`);
});

test('ask, answer, skip and profile from the command line; show lists them', () => {
  const dir = repo();
  run(dir, 'plan', 'add', 'new-build');
  assert.match(fails(dir, 'ask', 'proofread every page'), /isn't an \[Ask client\] item/);
  assert.match(run(dir, 'ask', 'a cookie consent banner', '--via', 'email'), /Asked by email, waiting for the client: build\/launch\/Pre-launch QA · SEO and tracking › A cookie consent banner\?/);
  assert.match(run(dir, 'show'), /Waiting on the client:\n {2}… build\/launch\/Pre-launch QA · SEO and tracking › A cookie consent banner\? \(asked \d{4}-\d{2}-\d{2} by email\)/);
  assert.match(run(dir, 'answer', 'pre-launch qa · seo', 'a cookie consent', 'no', '--note', 'Declined'), /Client declined/);
  const key = 'build/launch/Pre-launch QA · SEO and tracking';
  const [entry] = Object.values(read(dir).asks[key]);
  assert.deepEqual([entry.state, entry.via, entry.note, entry.by], ['no', 'email', 'Declined', 'you']);
  assert.match(run(dir, 'show'), /Not needed:\n {2}– build\/launch\/Pre-launch QA · SEO and tracking › A cookie consent banner\? \(client declined \d{4}-\d{2}-\d{2}: Declined\)/);
  assert.match(fails(dir, 'skip', 'payments: a test purchase'), /--reason/);
  run(dir, 'skip', 'payments: a test purchase', '--reason', 'No shop');
  assert.match(run(dir, 'show'), /– build\/launch\/Pre-launch QA · Function › Payments: a test purchase and a refund, if any\. \(No shop\)/);
  run(dir, 'unskip', 'payments: a test purchase');
  assert.equal(read(dir).skips['build/launch/Pre-launch QA · Function'], undefined);
  assert.match(run(dir, 'show'), /To ask the client:\n(?:.*\n)* {2}\? build\/launch\/Pre-launch QA · Content › An accessibility statement page\? → \[Claude\]/);
  // The profile drops the items whose conditions don't hold.
  assert.match(run(dir, 'show'), /☐ launch\/Pre-launch QA · Function {2}0\/6\n/, 'no profile: every item');
  assert.match(run(dir, 'profile', '--platform', 'Webflow', '--type', 'new-build', '--features', 'cms,forms', '--package', 'seo=growth'), /Profile: webflow · new-build · cms, forms · seo: growth/);
  assert.deepEqual(read(dir).profile, { platform: 'webflow', type: 'new-build', features: ['cms', 'forms'], packages: { seo: 'growth' } });
  assert.match(run(dir, 'show'), /☐ launch\/Pre-launch QA · Function {2}0\/4\n/, 'no payments or booking without ecommerce or booking');
  assert.match(fails(dir, 'skip', 'payments: a test purchase', '--reason', 'x'), /No item of the running plans/);
  assert.equal(read(dir).format, 3);
});

test('a recurring plan ticks into the month', () => {
  const dir = repo();
  run(dir, 'plan', 'add', 'seo');
  run(dir, 'tick', 'every cycle', 'one h1 per page', '--by', 'check', '--month', '2026-10');
  assert.ok(read(dir).ticks['seo/2026-10/seo/Every cycle']);
  assert.match(run(dir, 'show'), /☐ seo\/Every cycle {2}0\/7/, 'this month starts fresh');
});
