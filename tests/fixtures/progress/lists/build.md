# Build checklists

Prose with **bold** before the first heading, and a line about extends: that
is not a directive because it doesn't start the line.

## Before building (design handoff)

- [Person] Final designs approved in **writing**, every page at every
  breakpoint.
- [Ask client] A cookie consent banner? → [Claude]
- [Ask client] A newsletter sign-up, and which list it adds people to?
  → [Person]
- [Ask client] Redirect map from the old site? {if type: migration}
- [Claude] Migration crawl saved. {if type: migration | type: redesign}
- [Claude] Fresh site, no old URLs. {if not type: migration}

```md
- [Claude] Inside a code fence: not an item.
```

## Page done (per page)

- [Claude checks] No broken links (`links`).
- [Claude] CMS fields bound. {if cms}

## Pre-launch QA

Content
- [Person] Proofread every page.
- [Ask client] An accessibility statement page? → [Claude]

Shop {if ecommerce}
- [Person] Payments: a test purchase and a refund.

Languages {if multilingual, cms}
- [Claude] Every language's CMS items translated.
