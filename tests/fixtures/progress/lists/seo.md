# SEO plan: the general list, plus its own items

extends: general

## Baseline (once, at the start)

- [Person] Search Console and analytics shared with the agency.
- [Claude] Baseline recorded: clicks, impressions, top queries.

## Every cycle

- [Claude checks] No broken links on the live site (`links`).
- [Claude] CMS items' SEO fields filled for new items. {if cms}
- [Claude] Each language has its own title and description. {if multilingual}
- [Ask client] Blog posts this cycle: the topics, and who writes them? → [Claude] {if cms}
- [Claude] A brief for each new page or post. {if package: growth}
- [Claude] A content audit of the oldest pages. {if package: starter}

## Extras {if ecommerce}

- [Claude] Product schema valid on every product page.
