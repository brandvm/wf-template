// Behaviour checked against shadcn's Breadcrumb (Base UI has none; @base-ui/react 1.9.0 for the menu it opens): an
// ordered list named by its label, hidden separators, the last step marked current, and a long path's middle folded
// into a more button that lists the hidden steps. Not a nav landmark as shadcn's is: these steps are a path to show,
// not links, so a landmark per path would only clutter the page.
import { Fragment, useRef, useState } from "react";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Menu } from "../Overlays/Overlays";

export interface BreadcrumbProps {
  /** The steps, first to last: ["Webflow", "Site settings", "Custom code", "Head code"]. */
  items: readonly string[];
  /** What the path is, for screen readers: "Where it goes". */
  label: string;
  /**
   * The most places in the path, 3 or more (4 by default). A longer path keeps its first step and its last ones and
   * folds the middle into a more button that lists them.
   */
  max?: number;
}

/** A path to a place, step by step, with an arrow icon between the steps. The last step is the place itself. */
export function Breadcrumb({ items, label, max = 4 }: BreadcrumbProps) {
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  // The first step, the more button, then as many of the last steps as fit in `max`.
  const tail = Math.max(1, max - 2);
  const hidden = items.length > Math.max(3, max) ? items.slice(1, items.length - tail) : [];
  const shown: (string | null)[] = hidden.length
    ? [items[0] ?? "", null, ...items.slice(items.length - tail)]
    : [...items];

  return (
    <ol className="w-crumbs" aria-label={label}>
      {shown.map((item, i) => (
        <Fragment key={item === null ? "more" : `${i}-${item}`}>
          {i > 0 && (
            <li className="sep" aria-hidden="true">
              <Icon name="chevron-right" size={12} />
            </li>
          )}
          {item === null ? (
            <li className="more">
              <IconButton
                ref={more}
                icon="more"
                size="xs"
                label={`Show ${hidden.length} more steps`}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              />
              {open && (
                <Menu
                  label="Hidden steps"
                  anchor={more}
                  onClose={() => setOpen(false)}
                  items={hidden.map((step, n) => ({ id: String(n + 1), label: step }))}
                />
              )}
            </li>
          ) : (
            <li aria-current={i === shown.length - 1 ? "location" : undefined}>{item}</li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}
