// Task progress: the client's plans (New build, SEO, Maintenance…), which
// checklist items are done, skipped or asked of the client and who did it,
// and the requests, in docs/handoff/progress.json (format 3; formats 1 and 2
// are read too). Claude (through this script) and Weftly read and write it;
// it's committed, so every Mac sees the same progress (docs/progress.md).
//   pnpm progress show [--json]
//   pnpm progress tick   ["<checklist>"] "<item, or the start of it>" [--page /about] [--component Nav] [--by claude|check|you] [--plan build] [--month 2026-11]
//   pnpm progress untick ["<checklist>"] "<item>" [--page …] [--component …] [--plan …] [--month …]
//   pnpm progress skip   ["<checklist>"] "<item>" --reason "<why>" [--by you|claude]   not needed for this project
//   pnpm progress unskip ["<checklist>"] "<item>"
//   pnpm progress ask    ["<checklist>"] "<item>" [--via email|call|meeting]   an [Ask client] item: asked, waiting
//   pnpm progress answer ["<checklist>"] "<item>" yes|no [--note "<text>"]   the client's answer
//   pnpm progress review ["<checklist>"] "<item>" pass|fail|accept [--output <file>]   a check run waiting for review
//   pnpm progress custom add "<checklist>" "[Person] <text>" | custom hide ["<checklist>"] "<item>" | custom reword ["<checklist>"] "<item>" --text "<new text>"
//   pnpm progress profile [--platform webflow] [--type new-build] [--features cms,forms] [--package seo=growth]
//   pnpm progress todo "<text>"          a request (a to-do for the person)
//   pnpm progress todo-done "<text or id>"
//   pnpm progress stage <name|auto> [--plan build]   pin a plan's stage, or derive it again
//   pnpm progress plan list | plan add <kind> | plan end <id>
//     kinds: new-build, migration, optimization, seo, maintenance
// <checklist> is a checklist heading from the skills, e.g. "Before building",
// "Pre-launch QA · Content" or "Page done" (with --page). Matching ignores
// case and takes the start of the text, as long as it's unique. With the
// item alone, every checklist of the running plans is searched.
// kit's @weftly/progress is a port of this file's rules: change both, and
// the fixtures in tests/fixtures/progress/ with them.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
export const FILE = 'docs/handoff/progress.json';
export const FORMAT = 3;

// ── Checklists ───────────────────────────────────────────────────────────
const OWNERS = { claude: 'claude', 'claude checks': 'claude-checks', person: 'person', 'ask client': 'ask-client' };
/** An item kind's tag, as the lists write it. */
export const TAGS = { claude: 'Claude', 'claude-checks': 'Claude checks', person: 'Person', 'ask-client': 'Ask client' };
const TAG = '(Claude checks|Claude|Person|Ask client)';
const ITEM = new RegExp(`^- \\[${TAG}\\]\\s+(.*)$`, 'i');
const ADDED = new RegExp(`^\\[${TAG}\\]\\s+(.*)$`, 'i');
const IF = /\s*\{if\s+([^}]*)\}/gi;
const THEN = /\s*(?:→|->)\s*\[(Claude checks|Claude|Person)\]\s*$/i;
const EXTENDS = /^extends:\s*(.+?)\s*$/i;

export function plain(s) {
  return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
}

/** One `{if …}` term, normalised: lower case, `not x` as `!x`, `key: value` as `key:value`, `a | b` as `a|b`. */
function term(t) {
  return t
    .split('|')
    .map((a) => a.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(?:not\s+|!\s*)/, '!').replace(/\s*:\s*/, ':'))
    .filter((a) => a && a !== '!')
    .join('|');
}

/** The `{if …}` conditions in a line, and the line without them. Comma-separated terms all have to hold. */
export function conditions(s) {
  const when = [];
  const rest = s.replace(IF, (_, body) => {
    for (const t of body.split(',')) {
      const n = term(t);
      if (n) when.push(n);
    }
    return '';
  });
  return { rest: rest.trim(), when };
}

/** An item's text, kind, follow-up kind (`→ [Claude]` after an [Ask client] question) and conditions. */
function finish(item, groupWhen) {
  const { rest, when } = conditions(item.text);
  let text = rest;
  if (item.owner === 'ask-client') {
    const m = THEN.exec(text);
    if (m) {
      item.then = OWNERS[m[1].toLowerCase()];
      text = text.slice(0, m.index);
    }
  }
  item.text = plain(text);
  const all = [...groupWhen, ...when];
  if (all.length) item.when = all;
  return item;
}

/** A project's own item (`custom.added`): "[Person] Check the booking widget". */
export function parseAdded(line) {
  const m = ADDED.exec(line.trim());
  return m ? finish({ owner: OWNERS[m[1].toLowerCase()], text: m[2] }, []) : null;
}

/**
 * The checklists in one Markdown file: `## Heading (hint)` groups (a short
 * line right before a run of items is a sub-group, "Heading · Sub"), with
 * their tagged items. `{if …}` after a heading or an item is kept as `when`
 * (the heading's go on each of its items); `extends: <list>` lines before
 * the first heading put that list's groups first (`resolve(ref)` returns its
 * Markdown), and a group with the same title adds its items to the
 * inherited one.
 */
export function parseChecklists(md, { resolve, seen = [] } = {}) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const groups = [];
  let inherited = [];
  let started = false;
  let h2 = null;
  let sub = null;
  let current = null;
  let item = null;
  let inFence = false;
  const groupFor = () => {
    const title = sub ? `${h2.title} · ${sub.title}` : h2.title;
    if (current?.title !== title) {
      current = { title, hint: h2.hint, items: [], when: [...h2.when, ...(sub?.when ?? [])] };
      groups.push(current);
    }
    return current;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const ex = !started && EXTENDS.exec(line.trim());
    if (ex) {
      for (const ref of ex[1].split(',').map((r) => r.trim()).filter(Boolean)) {
        if (seen.includes(ref)) throw new Error(`extends: ${[...seen, ref].join(' → ')} goes round in a circle.`);
        const text = resolve?.(ref);
        if (text == null) throw new Error(`extends: no list called "${ref}".`);
        inherited = [...inherited, ...parseChecklists(text, { resolve, seen: [...seen, ref] })];
      }
      continue;
    }
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading && !line.startsWith('###')) {
      started = true;
      const { rest, when } = conditions(heading[1]);
      const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(rest);
      h2 = { title: plain(m ? m[1] : rest), hint: m ? plain(m[2]) : undefined, when };
      sub = null;
      current = null;
      item = null;
      continue;
    }
    if (line.startsWith('#')) {
      h2 = null;
      item = null;
      continue;
    }
    if (!h2) continue;
    const tagged = ITEM.exec(line);
    if (tagged) {
      item = { owner: OWNERS[tagged[1].toLowerCase()], text: tagged[2] };
      groupFor().items.push(item);
      continue;
    }
    if (item && /^\s{2,}\S/.test(line)) {
      item.text += ' ' + line.trim();
      continue;
    }
    item = null;
    const next = lines[i + 1] ?? '';
    const { rest, when } = conditions(line);
    if (rest && !line.startsWith('-') && !/^\s/.test(line) && ITEM.test(next) && rest.length < 48 && !/[.:,]$/.test(rest)) {
      sub = { title: plain(rest), when };
    }
  }
  for (const g of groups) {
    for (const it of g.items) finish(it, g.when);
    delete g.when;
  }
  const out = inherited.map((g) => ({ ...g, items: [...g.items] }));
  for (const g of groups) {
    const same = out.find((x) => x.title === g.title);
    if (!same) out.push(g);
    else for (const it of g.items) if (!same.items.some((x) => x.text === it.text)) same.items.push(it);
  }
  return out.filter((g) => g.items.length > 0);
}

/**
 * An item's id: the first 12 hex of sha1("<group id>\n<item text>"), the
 * text without its tag, its `{if …}` conditions and an [Ask client] item's
 * `→ [Kind]`. Rewording an item changes it; retagging it or changing its
 * conditions doesn't.
 */
export const itemId = (group, text) => createHash('sha1').update(`${group}\n${text}`).digest('hex').slice(0, 12);

function skill(rel) {
  for (const base of [path.join(root, '.claude/skills'), path.join(root, '..', '.claude/skills')]) {
    try {
      return fs.readFileSync(path.join(base, rel), 'utf8');
    } catch { /* next */ }
  }
  return '';
}

/** `extends:` in the skills: a path from `.claude/skills`, `.md` optional (`webflow-seo/checklists`). */
const resolveSkill = (ref) => skill(ref.endsWith('.md') ? ref : `${ref}.md`) || undefined;

/**
 * Every checklist, with its group id prefix: build/… from webflow-build,
 * launch/… from webflow-launch, and seo/…, maintenance/…, optimization/…
 * from those plans' skills.
 */
export function checklists() {
  const parse = (rel) => parseChecklists(skill(rel), { resolve: resolveSkill });
  return [
    ...parse('webflow-build/checklists.md').map((g) => ({ ...g, set: 'build' })),
    ...parse('webflow-launch/SKILL.md').map((g) => ({ ...g, set: 'launch' })),
    ...['seo', 'maintenance', 'optimization'].flatMap((kind) => parse(`webflow-${kind}/checklists.md`).map((g) => ({ ...g, set: kind }))),
  ];
}

// ── Profile: which items are part of this project ────────────────────────
/** One term against the profile: true, false, or undefined when the profile doesn't say. */
function holds(t, profile, kind) {
  const results = t.split('|').map((alt) => {
    const neg = alt.startsWith('!');
    const a = neg ? alt.slice(1) : alt;
    const i = a.indexOf(':');
    const key = i < 0 ? 'features' : a.slice(0, i);
    const value = i < 0 ? a : a.slice(i + 1);
    const have = key === 'package' ? profile.packages?.[kind] : key === 'feature' ? profile.features : profile[key];
    let known;
    if (Array.isArray(have)) known = have.map((x) => String(x).toLowerCase()).includes(value);
    else if (typeof have === 'string') known = have.toLowerCase() === value;
    return known === undefined ? undefined : neg ? !known : known;
  });
  if (results.includes(true)) return true;
  if (results.includes(undefined)) return undefined;
  return false;
}

/**
 * Whether an item is part of a project: every `{if …}` term holds. A bare
 * word is a feature (`cms`); `platform:`, `type:` and `package:` (the
 * package of the plan's kind) compare one value; `not x` negates; `a | b` is
 * either. A term the profile says nothing about counts as true, so a
 * project with no profile sees every item.
 */
export const applies = (item, profile, kind) => !(item.when ?? []).some((t) => holds(t, profile ?? {}, kind) === false);

/** The profile written in one order: platform, type, features, packages (by plan kind), then any other key. `features: []` is kept: it says the site has none. */
export function normProfile(pr = {}) {
  const out = {};
  for (const k of ['platform', 'type', 'features', 'packages', ...Object.keys(pr).filter((k) => !['platform', 'type', 'features', 'packages'].includes(k)).sort()]) {
    const v = pr[k];
    if (v == null) continue;
    if (k === 'packages') {
      const keys = Object.keys(v).filter((x) => v[x] != null && v[x] !== '').sort();
      if (keys.length) out.packages = Object.fromEntries(keys.map((x) => [x, v[x]]));
    } else out[k] = v;
  }
  return out;
}

// ── Stages: the order a site goes through, and the checklists in each ──
export const STAGES = [
  ['Prototype', (id) => id.startsWith('build/Prototype')],
  ['Before building', (id) => id.startsWith('build/Before building')],
  ['Foundation', (id) => id.startsWith('build/Foundation done') || id.startsWith('build/Media done')],
  ['Components', (id) => id.startsWith('build/component/')],
  ['Pages', (id) => id.startsWith('build/page/')],
  ['Build handoff', (id) => id.startsWith('build/Build handoff') || id.startsWith('build/Migration parity')],
  ['SEO plan', (id) => id.startsWith('launch/SEO plan')],
  ['Pre-launch QA', (id) => id.startsWith('launch/Pre-launch QA')],
  ['Launch day', (id) => id.startsWith('launch/Launch day')],
  ['Client handoff', (id) => id.startsWith('launch/Handoff to client')],
  ['After launch', (id) => id.startsWith('launch/After launch')],
];

// ── Plans ────────────────────────────────────────────────────────────────
export const KINDS = ['new-build', 'migration', 'optimization', 'seo', 'maintenance'];
export const RECURRING = ['seo', 'maintenance'];
const today = () => new Date().toISOString().slice(0, 10);
export const buildPlan = (on = today()) => ({ id: 'build', kind: 'new-build', status: 'active', started: on });

export function newPlan(kind, taken, on = today()) {
  if (!KINDS.includes(kind)) throw new Error(`Plan kinds: ${KINDS.join(', ')}.`);
  const base = kind === 'new-build' ? 'build' : kind;
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return { id, kind, status: 'active', started: on, ...(RECURRING.includes(kind) ? { cycle: { day: Math.min(28, Number(on.slice(8, 10))) } } : {}) };
}

/** The checklist sets a plan kind works through. */
export const setsOf = (kind) => (kind === 'new-build' ? ['build', 'launch'] : kind === 'migration' ? ['build'] : [kind]);

/** Which plan a build/launch checklist belongs to: the active build (or migration for build/…). */
export function planFor(p, set, wanted) {
  // A fresh project (no plan yet) is a build: the first build tick starts it.
  if (!p.plans.length && !wanted) p.plans.push(buildPlan());
  const active = p.plans.filter((x) => x.status === 'active');
  if (wanted) {
    const plan = active.find((x) => x.id === wanted);
    if (!plan) throw new Error(`No active plan "${wanted}". pnpm progress plan list shows them.`);
    return plan;
  }
  // SEO, Maintenance and Optimization checklists belong to their own plan.
  if (KINDS.includes(set)) {
    const plan = active.find((x) => x.kind === set);
    if (!plan) throw new Error(`No ${set} plan is running. Start one: pnpm progress plan add ${set}`);
    return plan;
  }
  const plan = active.find((x) => x.kind === 'new-build' || (set === 'build' && x.kind === 'migration'));
  if (!plan) throw new Error(`No active plan has the ${set} checklists. Start one: pnpm progress plan add new-build`);
  return plan;
}

/** An item's id within a plan: the build plan keeps format 1's ids. Months never change an id. */
export const planItemId = (plan, group, text) => itemId(plan.id === 'build' ? group : `${plan.id}/${group}`, text);

// ── Months: a recurring plan's list starts again each cycle ─────────────
export const isRecurring = (plan) => RECURRING.includes(plan.kind) && !!plan.cycle;

/** The cycle a date (yyyy-mm-dd…, UTC) falls in: the month whose cycle day it is on or after. */
export function cycleMonth(plan, at) {
  const [y, m, d] = String(at).slice(0, 10).split('-').map(Number);
  const back = d < (plan.cycle?.day ?? 1);
  const mm = back ? (m === 1 ? 12 : m - 1) : m;
  const yy = back && m === 1 ? y - 1 : y;
  return `${yy}-${String(mm).padStart(2, '0')}`;
}

/** A recurring plan's groups are kept per month, except a group whose hint starts with "once" (SEO's Baseline). */
export const isMonthly = (plan, group) => isRecurring(plan) && !/^once\b/i.test(group.hint ?? '');

/** Where a group's ticks, skips, asks and reviews go: `<plan>/<group>`, or `<plan>/<yyyy-mm>/<group>` for a month. */
export function groupKey(plan, group, month) {
  if (!isMonthly(plan, group)) return `${plan.id}/${group.id}`;
  if (!/^\d{4}-\d{2}$/.test(month ?? '')) throw new Error(`${plan.id} is monthly: which month (yyyy-mm)?`);
  return `${plan.id}/${month}/${group.id}`;
}

// ── The file ─────────────────────────────────────────────────────────────
/** The file a new project starts with: no plan yet (the first build tick adds one). */
export const empty = () => ({ format: FORMAT, profile: {}, plans: [], ticks: {}, skips: {}, asks: {}, reviews: {}, custom: {}, todos: [], components: [], history: [] });

/**
 * Formats 2 and 3 read as they are (format 2 has no profile, skips, asks,
 * reviews or custom). Format 1 (no plans) is one New build plan: its ticks
 * move under build/ and its stage onto the plan.
 */
export function migrate(raw) {
  if (raw.format === 2 || raw.format === 3) return { ...empty(), ...raw, format: FORMAT, profile: raw.profile ?? {} };
  const plan = { ...buildPlan(), ...(raw.stage ? { stage: raw.stage } : {}) };
  const ticks = {};
  for (const [g, t] of Object.entries(raw.ticks ?? {})) ticks[`build/${g}`] = t;
  return { ...empty(), plans: [plan], ticks, todos: raw.todos ?? [], components: raw.components ?? [] };
}

export function load(dir = root) {
  try {
    return migrate(JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8')));
  } catch {
    return empty();
  }
}

/** `<group>: {<id>: <entry>, …}`, one entry per line, groups and ids sorted, empty groups left out. */
function entries(map = {}) {
  const groups = Object.keys(map).sort().filter((g) => Object.keys(map[g] ?? {}).length);
  const lines = groups.map((g) => {
    const rows = Object.keys(map[g]).sort().map((id) => `      ${JSON.stringify(id)}: ${JSON.stringify(map[g][id])}`);
    return `    ${JSON.stringify(g)}: {\n${rows.join(',\n')}\n    }`;
  });
  return `{${lines.length ? `\n${lines.join(',\n')}\n  ` : ''}}`;
}

/** A group's own edits on one line: added, hidden, reworded (by id), each left out when empty. */
function customLine(c = {}) {
  const out = {};
  if (c.added?.length) out.added = c.added;
  if (c.hidden?.length) out.hidden = c.hidden;
  const ids = Object.keys(c.reworded ?? {}).sort();
  if (ids.length) out.reworded = Object.fromEntries(ids.map((id) => [id, c.reworded[id]]));
  return out;
}

/**
 * Format 3: the profile on one line, then one plan, tick, skip, ask, review
 * and group of edits per line, groups and ids sorted, so two Macs ticking
 * different items merge without a conflict. kit's @weftly/progress writes
 * the same bytes.
 */
export function serialize(p) {
  const customs = Object.keys(p.custom ?? {}).sort().map((g) => [g, customLine(p.custom[g])]).filter(([, c]) => Object.keys(c).length);
  const custom = customs.map(([g, c]) => `    ${JSON.stringify(g)}: ${JSON.stringify(c)}`);
  const list = (xs) => `[${xs.length ? `\n${xs.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ` : ''}]`;
  return [
    '{',
    `  "format": ${FORMAT},`,
    `  "profile": ${JSON.stringify(normProfile(p.profile))},`,
    `  "plans": ${list(p.plans ?? [])},`,
    `  "ticks": ${entries(p.ticks)},`,
    `  "skips": ${entries(p.skips)},`,
    `  "asks": ${entries(p.asks)},`,
    `  "reviews": ${entries(p.reviews)},`,
    `  "custom": {${custom.length ? `\n${custom.join(',\n')}\n  ` : ''}},`,
    `  "todos": ${list(p.todos ?? [])},`,
    `  "components": ${JSON.stringify(p.components ?? [])},`,
    `  "history": ${list(p.history ?? [])}`,
    '}',
    '',
  ].join('\n');
}

export function save(p, dir = root) {
  const file = path.join(dir, FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serialize(p));
}

// ── A plan's list: its groups with the profile and the project's edits ──
/** One group of a plan (a checklist, or a page's or component's copy), its items filtered by the profile and edited by `custom`. */
export function viewGroup(p, plan, g, id) {
  const group = { id, set: g.set, title: g.title, hint: g.hint, items: [] };
  const custom = p.custom?.[`${plan.id}/${id}`] ?? {};
  const hidden = new Set(custom.hidden ?? []);
  for (const it of g.items) {
    if (!applies(it, p.profile, plan.kind)) continue;
    const iid = planItemId(plan, id, it.text);
    if (hidden.has(iid)) continue;
    const reworded = custom.reworded?.[iid];
    group.items.push({ ...it, id: iid, ...(reworded ? { text: reworded, template: it.text } : {}) });
  }
  for (const line of custom.added ?? []) {
    const it = parseAdded(line);
    if (!it || !applies(it, p.profile, plan.kind)) continue;
    const iid = planItemId(plan, id, it.text);
    if (hidden.has(iid) || group.items.some((x) => x.id === iid)) continue;
    group.items.push({ ...it, id: iid, custom: true });
  }
  return group;
}

/** A plan's groups, in list order: pages and components expanded, the Prototype only when there is one, empty groups left out. */
export function planGroups(p, plan, lists, { pages = ['/'], prototype = true, sets = setsOf(plan.kind) } = {}) {
  const out = [];
  for (const g of lists) {
    if (!sets.includes(g.set)) continue;
    if (!prototype && g.set === 'build' && g.title === 'Prototype') continue;
    const ids = g.set === 'build' && g.title === 'Page done' ? pages.map((pg) => `build/page/${pg}`)
      : g.set === 'build' && g.title === 'Component done' ? (p.components ?? []).map((c) => `build/component/${c}`) : [`${g.set}/${g.title}`];
    for (const id of ids) {
      const group = viewGroup(p, plan, g, id);
      if (group.items.length) out.push(group);
    }
  }
  return out;
}

/** A group's ticks for a month; a monthly group also reads format 2's month-less ticks, by the month they were made in. */
export function ticksOf(p, plan, group, month) {
  const own = p.ticks?.[groupKey(plan, group, month)] ?? {};
  if (!isMonthly(plan, group)) return own;
  const out = {};
  for (const [id, t] of Object.entries(p.ticks?.[`${plan.id}/${group.id}`] ?? {})) if (t?.at && cycleMonth(plan, t.at) === month) out[id] = t;
  return { ...out, ...own };
}

/**
 * An item's state: done (ticked), skipped (not needed, or the client said
 * no), failing or review (a check run), ask (an [Ask client] item nobody
 * has asked), waiting (asked), or todo.
 */
export function itemState(p, plan, group, item, month) {
  const key = groupKey(plan, group, month);
  const tick = ticksOf(p, plan, group, month)[item.id];
  const skip = p.skips?.[key]?.[item.id];
  const ask = p.asks?.[key]?.[item.id];
  const review = p.reviews?.[key]?.[item.id];
  const state = tick ? 'done'
    : skip || ask?.state === 'no' ? 'skipped'
      : review?.result === 'fail' ? 'failing'
        : review ? 'review'
          : item.owner === 'ask-client' && !ask ? 'ask'
            : ask?.state === 'waiting' ? 'waiting' : 'todo';
  return { state, ...(tick ? { tick } : {}), ...(skip ? { skip } : {}), ...(ask ? { ask } : {}), ...(review ? { review } : {}) };
}

/** A group's counts: open is what is neither done nor skipped. "14 of 31" is done of total − skipped. */
export function counts(p, plan, group, month) {
  const c = { total: group.items.length, done: 0, skipped: 0, open: 0, ask: 0, waiting: 0, failing: 0, review: 0 };
  for (const it of group.items) {
    const { state } = itemState(p, plan, group, it, month);
    if (state === 'done') c.done++;
    else if (state === 'skipped') c.skipped++;
    else {
      c.open++;
      if (state !== 'todo') c[state]++;
    }
  }
  return c;
}

/** A build plan's stage from its groups: the first stage with an open item. */
export function stageOf(p, plan, groups) {
  for (const [name, has] of STAGES) {
    if (groups.some((g) => has(g.id) && counts(p, plan, g).open > 0)) return name;
  }
  return STAGES[STAGES.length - 1][0];
}

// ── Changes: each one records who and when ──────────────────────────────
const put = (map, key, id, value) => {
  map[key] = { ...map[key], [id]: value };
};
const drop = (map, key, id) => {
  if (!map?.[key]?.[id]) return;
  delete map[key][id];
  if (!Object.keys(map[key]).length) delete map[key];
};
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const at = (o) => o.at ?? new Date().toISOString();

/** Tick an item (a target is {plan, group, item, month}); a tick clears its skip and its review. */
export function tick(p, { plan, group, item, month }, o = {}) {
  const by = o.by ?? 'claude';
  if (!['claude', 'check', 'you'].includes(by)) throw new Error('--by is claude, check or you.');
  const key = groupKey(plan, group, month);
  put(p.ticks, key, item.id, { text: item.text, by, at: at(o) });
  drop(p.skips, key, item.id);
  drop(p.reviews, key, item.id);
  return key;
}

export function untick(p, { plan, group, item, month }) {
  const key = groupKey(plan, group, month);
  drop(p.ticks, key, item.id);
  const legacy = `${plan.id}/${group.id}`;
  if (legacy !== key && p.ticks[legacy]?.[item.id]?.at && cycleMonth(plan, p.ticks[legacy][item.id].at) === month) drop(p.ticks, legacy, item.id);
  return key;
}

/** Not needed for this project, with the reason. */
export function skip(p, { plan, group, item, month }, o = {}) {
  if (!o.reason?.trim()) throw new Error('Say why it is not needed: --reason "<why>".');
  const key = groupKey(plan, group, month);
  put(p.skips, key, item.id, { reason: o.reason.trim(), by: o.by ?? 'you', at: at(o) });
  drop(p.ticks, key, item.id);
  return key;
}

export function unskip(p, { plan, group, item, month }) {
  const key = groupKey(plan, group, month);
  drop(p.skips, key, item.id);
  return key;
}

const VIA = ['email', 'call', 'meeting'];

/** An [Ask client] item is asked: waiting for the answer since now. */
export function ask(p, { plan, group, item, month }, o = {}) {
  if (item.owner !== 'ask-client') throw new Error(`"${item.text}" isn't an [Ask client] item.`);
  if (o.via && !VIA.includes(o.via)) throw new Error(`--via is ${VIA.join(', ')}.`);
  const key = groupKey(plan, group, month);
  put(p.asks, key, item.id, clean({ state: 'waiting', asked: at(o), via: o.via, by: o.by ?? 'you' }));
  return key;
}

/** The client's answer: yes makes it an ordinary item (its follow-up kind), no makes it not needed. */
export function answer(p, { plan, group, item, month }, o = {}) {
  if (item.owner !== 'ask-client') throw new Error(`"${item.text}" isn't an [Ask client] item.`);
  if (!['yes', 'no'].includes(o.answer)) throw new Error('The answer is yes or no.');
  const key = groupKey(plan, group, month);
  const before = p.asks[key]?.[item.id] ?? {};
  put(p.asks, key, item.id, clean({ state: o.answer, asked: before.asked, via: before.via, answered: at(o), note: o.note?.trim(), by: o.by ?? 'you' }));
  return key;
}

/** A check run waiting for review; a failure unticks a tick a check made. */
export function review(p, { plan, group, item, month }, o = {}) {
  if (!['pass', 'fail'].includes(o.result)) throw new Error('A run is pass or fail.');
  const key = groupKey(plan, group, month);
  put(p.reviews, key, item.id, clean({ result: o.result, ran: o.ran ?? at(o), output: o.output }));
  if (o.result === 'fail' && p.ticks[key]?.[item.id]?.by === 'check') drop(p.ticks, key, item.id);
  return key;
}

/** Accept a passing run: the item is ticked by the check. */
export function accept(p, target, o = {}) {
  const key = groupKey(target.plan, target.group, target.month);
  const r = p.reviews[key]?.[target.item.id];
  if (!r) throw new Error(`"${target.item.text}" has no run to review.`);
  if (r.result !== 'pass') throw new Error(`"${target.item.text}" failed its last run: fix it and run it again.`);
  return tick(p, target, { by: 'check', at: at(o) });
}

const customOf = (p, plan, group) => (p.custom[`${plan.id}/${group.id}`] ??= {});

/** An item of this project's own, in a group: "[Person] Check the booking widget". */
export function addItem(p, plan, group, line) {
  if (!parseAdded(line)) throw new Error('Start the item with its tag: [Person], [Claude], [Claude checks] or [Ask client].');
  const c = customOf(p, plan, group);
  c.added = [...(c.added ?? []), line.trim()];
}

/** Not for this project: a project's own item is removed, a template's is hidden by id. */
export function hideItem(p, plan, group, item) {
  const c = customOf(p, plan, group);
  if (item.custom) c.added = (c.added ?? []).filter((l) => parseAdded(l)?.text !== item.text);
  else if (!(c.hidden ?? []).includes(item.id)) c.hidden = [...(c.hidden ?? []), item.id];
}

/** This project's words for a template item; the id (and its ticks) stay the template's. */
export function rewordItem(p, plan, group, item, text) {
  const c = customOf(p, plan, group);
  const t = plain(text ?? '');
  if (!t) throw new Error('Give the new words: --text "<text>".');
  const reworded = { ...c.reworded };
  if (t === (item.template ?? item.text) && !item.custom) delete reworded[item.id];
  else reworded[item.id] = t;
  c.reworded = reworded;
}

/** Change the profile: a key set to null or an empty list is removed. */
export function setProfile(p, patch) {
  p.profile = normProfile({ ...p.profile, ...patch, packages: patch.packages ? { ...p.profile?.packages, ...patch.packages } : p.profile?.packages });
  return p.profile;
}

// ── Finding a checklist and an item ─────────────────────────────────────
/** The group a tick goes in: a checklist, or one page's or one component's copy of it. */
export function findGroup(lists, name, { page, component } = {}) {
  const q = name.trim().toLowerCase();
  const hits = lists.filter((g) => g.title.toLowerCase().startsWith(q));
  const exact = hits.filter((g) => g.title.toLowerCase() === q);
  const pick = exact.length === 1 ? exact : hits;
  if (!pick.length) throw new Error(`No checklist called "${name}". Run pnpm progress show for the list.`);
  if (pick.length > 1) throw new Error(`"${name}" matches ${pick.map((g) => `"${g.title}"`).join(', ')}. Say more of it.`);
  const g = pick[0];
  if (g.title === 'Page done') {
    if (!page) throw new Error('Page done is per page: add --page /path.');
    return { ...g, id: `build/page/${page}` };
  }
  if (g.title === 'Component done') {
    if (!component) throw new Error('Component done is per component: add --component <name>.');
    return { ...g, id: `build/component/${component}` };
  }
  return { ...g, id: `${g.set}/${g.title}` };
}

export function findItem(group, text) {
  const q = plain(text).toLowerCase();
  const hits = group.items.filter((i) => i.text.toLowerCase().startsWith(q));
  const loose = hits.length ? hits : group.items.filter((i) => i.text.toLowerCase().includes(q));
  if (!loose.length) throw new Error(`No item in "${group.title}" starts with "${text}".`);
  if (loose.length > 1) throw new Error(`"${text}" matches ${loose.length} items in "${group.title}". Say more of it.`);
  return loose[0];
}

/**
 * Whether the Prototype stage counts: a site whose workspace has a localhost
 * prototype (`new-project` makes ../prototype) or one with a Prototype tick.
 */
export function fromFigma(p, plan, dir = root) {
  if (Object.keys(p.ticks[`${plan.id}/build/Prototype`] ?? {}).length) return true;
  return fs.existsSync(path.join(dir, '../prototype/package.json'));
}

/** A plan's first stage with something left to do (pages from the config; components from the file). */
export function deriveStage(p, lists, pages, plan = p.plans.find((x) => x.status === 'active') ?? buildPlan()) {
  return stageOf(p, plan, planGroups(p, plan, lists, { pages, prototype: fromFigma(p, plan), sets: ['build', 'launch'] }));
}

// ── CLI ──────────────────────────────────────────────────────────────────
function main(argv) {
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const args = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
  const [cmd, a, b] = args;
  const p = load();
  const lists = checklists();
  const now = new Date().toISOString();
  const pages = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(root, 'webflow-build.config.json'), 'utf8')).pages ?? ['/'];
    } catch {
      return ['/'];
    }
  })();
  const monthOf = (plan) => {
    const m = opt('month');
    if (m && !/^\d{4}-\d{2}$/.test(m)) throw new Error('--month is yyyy-mm.');
    return m ?? cycleMonth(plan, now);
  };

  /** A checklist by name, among the plans that are running (or --plan): SEO and Optimization both have a Baseline, for one. */
  const checklist = (name) => {
    const wanted = opt('plan') && p.plans.find((x) => x.id === opt('plan'));
    const running = wanted ? [wanted] : p.plans.filter((x) => x.status === 'active');
    const mine = new Set(running.length ? running.flatMap((x) => setsOf(x.kind)) : ['build', 'launch']);
    const pool = lists.filter((g) => mine.has(g.set));
    return findGroup(pool.length ? pool : lists, name, { page: opt('page'), component: opt('component') });
  };
  /** The item a command names: "<checklist>" "<item>", or "<item>" alone across the running plans. */
  const target = (words) => {
    if (!words.length) throw new Error(`Usage: pnpm progress ${cmd} ["<checklist>"] "<item>"`);
    if (words.length >= 2) {
      const found = checklist(words[0]);
      const plan = planFor(p, found.set, opt('plan'));
      const group = viewGroup(p, plan, found, found.id);
      if (!group.items.length) throw new Error(`"${found.title}" has nothing in it for this project's profile.`);
      return { plan, group, item: findItem(group, words[1]), month: monthOf(plan) };
    }
    const q = plain(words[0]).toLowerCase();
    const running = p.plans.filter((x) => x.status === 'active' && (!opt('plan') || x.id === opt('plan')));
    const plans = running.length ? running : opt('plan') ? [] : [buildPlan()];
    const all = plans.flatMap((plan) => planGroups(p, plan, lists, { pages }).flatMap((group) => group.items.map((item) => ({ plan, group, item }))));
    const starts = all.filter((t) => t.item.text.toLowerCase().startsWith(q));
    const hits = starts.length ? starts : all.filter((t) => t.item.text.toLowerCase().includes(q));
    if (!hits.length) throw new Error(`No item of the running plans starts with "${words[0]}".`);
    if (hits.length > 1) throw new Error(`"${words[0]}" matches ${hits.length} items (${hits.slice(0, 4).map((t) => `${t.group.id}`).join(', ')}…). Name the checklist first, or say more of it.`);
    const t = hits[0];
    if (!p.plans.includes(t.plan)) p.plans.push(t.plan);
    return { ...t, month: monthOf(t.plan) };
  };
  const where = (t, key) => `${key} › ${t.item.text}`;

  if (cmd === 'tick' || cmd === 'untick') {
    const t = target(args.slice(1));
    let key;
    if (cmd === 'tick') {
      key = tick(p, t, { by: opt('by') ?? 'claude', at: now });
      if (opt('component') && !p.components.includes(opt('component'))) p.components.push(opt('component'));
    } else key = untick(p, t);
    save(p);
    console.log(`${cmd === 'tick' ? 'Ticked' : 'Unticked'} ${where(t, key)}`);
    return;
  }
  if (cmd === 'skip' || cmd === 'unskip') {
    const t = target(args.slice(1));
    const key = cmd === 'skip' ? skip(p, t, { reason: opt('reason'), by: opt('by') ?? 'you', at: now }) : unskip(p, t);
    save(p);
    console.log(`${cmd === 'skip' ? `Not needed (${opt('reason').trim()}):` : 'Needed again:'} ${where(t, key)}`);
    return;
  }
  if (cmd === 'ask') {
    const t = target(args.slice(1));
    const key = ask(p, t, { via: opt('via'), at: now });
    save(p);
    console.log(`Asked${opt('via') ? ` by ${opt('via')}` : ''}, waiting for the client: ${where(t, key)}`);
    return;
  }
  if (cmd === 'answer' || cmd === 'review') {
    const words = args.slice(1);
    const last = words.pop()?.toLowerCase();
    const t = target(words);
    let key;
    if (cmd === 'answer') {
      key = answer(p, t, { answer: last, note: opt('note'), at: now });
      console.log(`${last === 'no' ? 'Client declined; not needed' : `Client said yes; now ${t.item.then ? `a [${TAGS[t.item.then]}] item` : 'an ordinary item'}`}: ${where(t, key)}`);
    } else if (last === 'accept') {
      key = accept(p, t, { at: now });
      console.log(`Accepted, ticked by the check: ${where(t, key)}`);
    } else {
      key = review(p, t, { result: last, ran: now, output: opt('output') });
      console.log(`${last === 'pass' ? 'Passed, to review' : 'Failing'}: ${where(t, key)}`);
    }
    save(p);
    return;
  }
  if (cmd === 'custom') {
    if (a === 'add') {
      if (!args[2] || !args[3]) throw new Error('Usage: pnpm progress custom add "<checklist>" "[Person] <text>"');
      const found = checklist(args[2]);
      const plan = planFor(p, found.set, opt('plan'));
      addItem(p, plan, found, args[3]);
      save(p);
      console.log(`Added to ${plan.id}/${found.id}: ${args[3].trim()}`);
      return;
    }
    if (a !== 'hide' && a !== 'reword') throw new Error('Usage: pnpm progress custom add | hide | reword');
    const t = target(args.slice(2));
    if (a === 'hide') hideItem(p, t.plan, t.group, t.item);
    else rewordItem(p, t.plan, t.group, t.item, opt('text'));
    save(p);
    console.log(`${a === 'hide' ? 'Hidden for this project' : `Reworded for this project as "${plain(opt('text'))}"`}: ${t.plan.id}/${t.group.id} › ${t.item.text}`);
    return;
  }
  if (cmd === 'profile') {
    const patch = {};
    for (const k of ['platform', 'type']) if (opt(k) !== undefined) patch[k] = opt(k).trim().toLowerCase() || null;
    if (opt('features') !== undefined) patch.features = opt('features').split(',').map((f) => f.trim().toLowerCase()).filter(Boolean);
    const packs = argv.flatMap((x, i) => (x === '--package' ? [argv[i + 1] ?? ''] : []));
    if (packs.length) {
      patch.packages = {};
      for (const pk of packs) {
        const [kind, tier] = pk.split('=').map((s) => s?.trim().toLowerCase());
        if (!kind) throw new Error('--package is <plan kind>=<tier>, e.g. seo=growth.');
        patch.packages[kind] = tier || null;
      }
    }
    if (Object.keys(patch).length) {
      setProfile(p, patch);
      save(p);
    }
    console.log(`Profile: ${describeProfile(p.profile)}`);
    return;
  }
  if (cmd === 'plan') {
    if (a === 'add') {
      if (p.plans.some((x) => x.kind === b && x.status === 'active')) throw new Error(`A ${b} plan is running already.`);
      const plan = newPlan(b, p.plans.map((x) => x.id));
      p.plans.push(plan);
      p.history.push({ at: now, text: `Started ${b}` });
      save(p);
      console.log(`Started ${plan.kind} (${plan.id})`);
      return;
    }
    if (a === 'end') {
      const plan = p.plans.find((x) => x.id === b && x.status === 'active');
      if (!plan) throw new Error(`No active plan "${b}".`);
      Object.assign(plan, { status: 'done', ended: today() });
      p.history.push({ at: now, text: `Finished ${plan.kind}` });
      save(p);
      console.log(`Finished ${plan.kind} (${plan.id}); its ticks stay.`);
      return;
    }
    for (const x of p.plans) console.log(`${x.status === 'active' ? '●' : '○'} ${x.id}  ${x.kind}  since ${x.started}${x.ended ? ` · ended ${x.ended}` : ''}${x.cycle ? ` · monthly from day ${x.cycle.day}` : ''}`);
    return;
  }
  if (cmd === 'todo') {
    if (!a?.trim()) throw new Error('Usage: pnpm progress todo "<text>"');
    p.todos.push({ id: `t-${randomUUID().slice(0, 8)}`, text: a.trim(), done: false });
    save(p);
    console.log(`Added a to-do: ${a.trim()}`);
    return;
  }
  if (cmd === 'todo-done') {
    const t = p.todos.find((x) => x.id === a) ?? p.todos.find((x) => x.text.toLowerCase().startsWith((a ?? '').toLowerCase()));
    if (!t) throw new Error(`No to-do "${a}".`);
    t.done = true;
    save(p);
    console.log(`Done: ${t.text}`);
    return;
  }
  if (cmd === 'stage') {
    const plan = planFor(p, 'build', opt('plan'));
    if (a === 'auto') delete plan.stage;
    else {
      const s = STAGES.find(([n]) => n.toLowerCase().startsWith((a ?? '').toLowerCase()));
      if (!s) throw new Error(`Stages: ${STAGES.map(([n]) => n).join(', ')}, or auto.`);
      plan.stage = s[0];
    }
    save(p);
    console.log(`${plan.id} stage: ${plan.stage ?? `${deriveStage(p, lists, pages, plan)} (derived)`}`);
    return;
  }
  // show
  const active = p.plans.filter((x) => x.status === 'active');
  const builds = (plan) => plan.kind === 'new-build' || plan.kind === 'migration';
  const view = active.map((plan) => {
    const month = isRecurring(plan) ? monthOf(plan) : undefined;
    const groups = planGroups(p, plan, lists, { pages, prototype: builds(plan) ? fromFigma(p, plan) : true });
    return { plan, month, groups: groups.map((g) => ({ ...g, counts: counts(p, plan, g, month), states: g.items.map((it) => itemState(p, plan, g, it, month)) })) };
  });
  if (argv.includes('--json')) {
    console.log(JSON.stringify({
      profile: p.profile,
      plans: view.map(({ plan, month, groups }) => ({
        ...plan,
        stage: plan.stage ?? (builds(plan) ? deriveStage(p, lists, pages, plan) : null),
        pinned: !!plan.stage,
        ...(month ? { month } : {}),
        groups: groups.map((g) => ({ id: g.id, ...g.counts })),
      })),
      ticks: p.ticks,
      skips: p.skips,
      asks: p.asks,
      reviews: p.reviews,
      custom: p.custom,
      todos: p.todos,
    }, null, 2));
    return;
  }
  if (Object.keys(p.profile ?? {}).length) console.log(`Profile: ${describeProfile(p.profile)}`);
  if (!active.length) console.log('No plan running. Start one: pnpm progress plan add new-build (or migration, seo, maintenance, optimization).');
  const toAsk = [];
  const waiting = [];
  const notNeeded = [];
  for (const { plan, month, groups } of view) {
    console.log(`${plan.id} (${plan.kind})${builds(plan) ? ` · stage: ${plan.stage ?? deriveStage(p, lists, pages, plan)}${plan.stage ? ' (set by hand)' : ''}` : ''}${month ? ` · cycle ${month}` : ''}`);
    for (const g of groups) {
      const c = g.counts;
      const extra = [
        c.skipped && `${c.skipped} not needed`,
        c.ask && `${c.ask} to ask`,
        c.waiting && `${c.waiting} waiting on the client`,
        c.failing && `${c.failing} failing`,
        c.review && `${c.review} to review`,
      ].filter(Boolean);
      console.log(`  ${c.open === 0 ? '☑' : '☐'} ${g.id}  ${c.done}/${c.total - c.skipped}${extra.length ? ` · ${extra.join(' · ')}` : ''}`);
      g.items.forEach((it, i) => {
        const s = g.states[i];
        const line = `${plan.id}/${g.id} › ${it.text}`;
        if (s.state === 'ask') toAsk.push(`  ? ${line}${it.then ? ` → [${TAGS[it.then]}]` : ''}`);
        if (s.state === 'waiting') waiting.push(`  … ${line} (asked ${s.ask.asked?.slice(0, 10) ?? '?'}${s.ask.via ? ` by ${s.ask.via}` : ''})`);
        if (s.state === 'skipped') notNeeded.push(`  – ${line} (${s.skip ? s.skip.reason : `client declined ${s.ask.answered?.slice(0, 10) ?? ''}${s.ask.note ? `: ${s.ask.note}` : ''}`.trim()})`);
      });
    }
  }
  if (toAsk.length) console.log(`To ask the client:\n${toAsk.join('\n')}`);
  if (waiting.length) console.log(`Waiting on the client:\n${waiting.join('\n')}`);
  if (notNeeded.length) console.log(`Not needed:\n${notNeeded.join('\n')}`);
  const open = p.todos.filter((t) => !t.done);
  if (open.length) console.log(`Requests:\n${open.map((t) => `  ☐ ${t.text}`).join('\n')}`);
}

function describeProfile(pr = {}) {
  const parts = [pr.platform, pr.type, pr.features?.length ? pr.features.join(', ') : null, ...Object.entries(pr.packages ?? {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'not set (every item applies). Set it: pnpm progress profile --platform webflow --type new-build --features cms,forms --package seo=growth';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
