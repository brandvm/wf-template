# Task progress

`docs/handoff/progress.json` holds the client's plans, which checklist items are done, not needed or asked of the client in each, who did them, and the requests. It lives in the repo, so every Claude Code session, Weftly and the other Mac see the same progress. Claude records ticks with `pnpm progress` (`scripts/progress.mjs`); `pnpm progress show` prints where the client stands. A client with only a Webflow site (no repo) keeps the same file as `<Client>/progress.json`. Weftly reads and writes it through kit's `@weftly/progress`, a port of the same rules tested against the same fixtures (`tests/fixtures/progress/`).

```json
{
  "format": 3,
  "profile": {"platform":"webflow","type":"new-build","features":["cms","forms"],"packages":{"seo":"growth"}},
  "plans": [
    {"id":"build","kind":"new-build","status":"active","started":"2026-10-01"},
    {"id":"seo","kind":"seo","status":"active","started":"2026-11-02","cycle":{"day":2}}
  ],
  "ticks": {
    "build/build/Before building": {
      "aee8a1a351c7": {"text":"Final designs approved in writing, …","by":"you","at":"2026-10-31T12:00:00.000Z"}
    },
    "seo/2026-11/seo/Every cycle": {
      "…": {"text":"…","by":"check","at":"…"}
    }
  },
  "skips": {"build/launch/Pre-launch QA · Function": {"…": {"reason":"No payments on this site","by":"you","at":"…"}}},
  "asks": {"build/launch/Pre-launch QA · SEO and tracking": {"…": {"state":"no","asked":"…","via":"email","answered":"…","note":"Declined cookie banner","by":"you"}}},
  "reviews": {"seo/2026-11/seo/Every cycle": {"…": {"result":"pass","ran":"…","output":"reports/seo/2026-11/links.txt"}}},
  "custom": {"seo/seo/Every cycle": {"added":["[Person] Check the booking widget"],"hidden":["…"],"reworded":{"…":"…"}}},
  "todos": [{"id":"t-1a2b3c4d","text":"Swap the hero photo","done":false,"from":"the client"}],
  "components": ["Nav", "Footer"],
  "history": [{"at":"2026-11-02T10:00:00.000Z","text":"Started seo"}]
}
```

| Field | Meaning |
|---|---|
| `profile` | What decides which items are part of this project: `platform` (webflow, astro, wix, wordpress, shopify, squarespace, custom), `type` (new-build, redesign, migration, maintenance-only, seo-only, optimization), `features` (cms, ecommerce, multilingual, forms, memberships, booking, integrations) and `packages`, the client's tier per recurring plan kind (`{"seo":"growth","maintenance":"pro"}`). Set it with `pnpm progress profile`. A field that isn't set says nothing, so a project with no profile sees every item; `"features": []` says the site has none. |
| `plans` | The work on this client: `new-build`, `migration`, `optimization`, `seo` or `maintenance`. Several can run at once; a finished plan keeps `status: "done"` and its ticks. `stage` is set only when someone picked it by hand; otherwise it's derived (below). Recurring plans (SEO, Maintenance) have a `cycle` day; Optimization can have `targets` (e.g. `{"lcp": 2.5}`). |
| `ticks` | By `<plan>/<group>`, then by item. A group is `build/<checklist>` (from `webflow-build/checklists.md`), `launch/<checklist>` (from `webflow-launch/SKILL.md`), `build/page/<path>` or `build/component/<name>`; SEO, Maintenance and Optimization use their skills' checklists (`webflow-<kind>/checklists.md`) when the template has them. A checklist with sub-headings uses `<heading> · <sub-heading>`, e.g. `launch/Pre-launch QA · Content`. A New build has the build and launch checklists; a Migration has the build ones. |
| months | A recurring plan's ticks, skips, asks and reviews go under `<plan>/<yyyy-mm>/<group>` (`seo/2026-11/seo/Every cycle`), so each month is a fresh list and the past months stay. A month runs from the plan's cycle day (UTC) to the day before it in the next month. A group whose heading hint starts with "once" (SEO's **Baseline (once, at the start)**) is kept once per plan, as `<plan>/<group>`. A format 2 tick in a monthly group, with no month in its key, counts for the month it was made in. |
| `skips` | Not needed for this project: `reason`, `by`, `at`. Counted as done for the stage, and shown as "not needed", not as ticked. `pnpm progress skip … --reason "…"`, `unskip` to undo. |
| `asks` | **[Ask client]** items: `state` is `waiting` (asked: `asked`, `via` email, call or meeting), `yes` (the client agreed: the item is now its follow-up kind, to do and tick) or `no` (the client declined: not needed), with `answered`, an optional `note`, and `by`. `pnpm progress ask …`, `pnpm progress answer … yes|no --note "…"`. |
| `reviews` | A check run waiting for a person: `result` (`pass` or `fail`), `ran`, `output` (a report next to the file, `reports/<plan>/<yyyy-mm>/…`). A pass shows "to review" until it's accepted (`pnpm progress review … accept`, a tick `by: "check"`); a fail shows "failing" and unticks a tick a check made. |
| `custom` | This project's own edits per `<plan>/<group>` (no month): `added` items (a tagged line), `hidden` ids (not part of this project) and `reworded` text by id (the id and its ticks stay the template's). Never written back to the skills. `pnpm progress custom add|hide|reword`. |
| item id | The first 12 hex characters of `sha1("<group>\n<item text>")` for the `build` plan, and of `sha1("<plan>/<group>\n<item text>")` for any other, where the text is the item without its tag, without its `{if …}` conditions and an [Ask client] item's `→ [Kind]`, with Markdown emphasis and links removed and spaces collapsed. Months, tags and conditions never change an id: an item can become an [Ask client] item, or gain a condition, and keep its ticks. Rewording an item changes its id, so an old tick shows as "changed", not done. |
| `by` | `you` (a person ticked it), `claude` (Claude did the work) or `check` (a `pnpm wf:*` script passed). |
| stage | Derived per build plan: the first stage with an item neither ticked nor not needed, in the order Prototype (when the workspace has a `prototype/` folder, or there's a Prototype tick), Before building, Foundation, Components, Pages, Build handoff, SEO plan, Pre-launch QA, Launch day, Client handoff, After launch. |
| `todos` | Requests: the person's (or the client's) to-dos, across plans. Claude reads them; it adds one only when asked. |
| `components` | The components that get a Component done group. |
| `history` | Plans started and finished. |

A fresh project's file has no plan; the first build tick treats it as a New build. A format 2 file reads as it is (no profile, nothing skipped or asked) and is written back as format 3 on the next change. A format 1 file (no `plans`, from a pre-release of 0.13.0) reads as one `build` plan with its ticks moved under `build/`; the ids don't change. A copy of `pnpm progress` older than 0.25.0 can't read format 3: update the template on every Mac before ticking from it.

**Writing it:** the profile on one line, then one plan, tick, skip, ask, review and group of edits per line, groups and ids sorted by key, two-space indent, as `pnpm progress` writes it (and `@weftly/progress`, byte for byte). Two Macs ticking different items then change different lines, and git merges them without a conflict.

**Items a check proves:** a `[Claude checks]` item that names its script in brackets right after its plain words, as in "No serious or critical accessibility failures at any width (`a11y`)", is proved by that check: tick it `by: "check"` when the check passes, and untick it when a later run fails. Write such an item only when the check tests exactly what it says; anything else (a walkthrough, a report to read) goes in its own item, and a script named elsewhere in an item (`` `pnpm wf:seo --live` … ``) doesn't link it.

**Manual Designer steps** stay in `docs/handoff/MANUAL-TODO.md`: a person writes `☑` in a row's Done cell when it's done.

`new-project` creates an empty file, and `update-skills` adds one to projects that don't have it.

## In the checklists

- **Tags:** `[Person]`, `[Claude]`, `[Claude checks]`, and `[Ask client]`, a question the person asks the client. An [Ask client] item can end with the kind a yes turns it into: `- [Ask client] A cookie consent banner? → [Claude]`.
- **Conditions:** `{if …}` at the end of an item, or after a heading or sub-heading (for all its items), keeps it to the projects whose profile matches. A bare word is a feature (`{if cms}`); `platform:`, `type:` and `package:` (the package of the plan's kind) compare one value (`{if package: pro}`, `{if type: migration}`); terms separated by commas must all hold (`{if ecommerce, multilingual}`); `a | b` is either; `not x` is the opposite. Items whose conditions don't hold aren't shown and aren't counted: they aren't "not needed", they aren't part of this project.
- **`extends: <list>`** on a line before a list's first `##` heading puts that list's groups first (a path from `.claude/skills`, `.md` optional); a group with the same title adds its items to the inherited one. A list for a variation is a short file of differences.
