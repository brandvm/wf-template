import { useId, type AriaRole, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Icon } from "../Icon/Icon";

export interface DisclosureProps {
  /** The row you click: what is inside, said in a line (a push's message, a check's name, a file). */
  summary: ReactNode;
  /** What opens under it. Without it the row is plain text with no chevron: nothing to open. */
  children?: ReactNode;
  /** Whether it is open. Pass this to control it from outside. */
  open?: boolean;
  /** Whether it starts open when it manages itself. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Where the chevron sits: before the summary (the default), or at the row's end. */
  chevron?: "start" | "end";
  /** The outer element: a `li` inside a list. */
  as?: "div" | "li";
  /** The outer element's role, inside a structure that needs one: "rowgroup" in a grid. */
  role?: AriaRole;
  /** Puts the row's button in a `div.hd-row` with this role: "row" in a grid. */
  headRole?: AriaRole;
  /** The outer element's class: the part's own look ("open" is added while open). */
  className?: string;
  /** The row's class, beside its own "hd". */
  headClassName?: string;
  /** The body's class, beside its own "bd". */
  bodyClassName?: string;
  /** More for the row's button: a key handler, a name, data attributes. */
  headProps?: Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "type" | "onClick" | "className" | "aria-expanded" | "aria-controls" | "children"
  > & { [data: `data-${string}`]: string | undefined };
}

/**
 * A row that opens to show more under it: a chevron, a summary, and the body. The row is one button; the body is
 * only drawn while open. Each part keeps its own look through `className`; Disclosure owns the behaviour.
 */
export function Disclosure({
  summary,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  chevron = "start",
  as: Root = "div",
  role,
  headRole,
  className,
  headClassName,
  bodyClassName,
  headProps,
}: DisclosureProps) {
  const [shown, setShown] = useControllable(open, defaultOpen, onOpenChange);
  const id = useId();
  const openable = children !== undefined && children !== null && children !== false;
  const chev = <Icon name={shown ? "chevron-down" : "chevron-right"} size={12} className="chev" />;
  const button = (
    <button
      type="button"
      className={cx("hd", headClassName)}
      aria-expanded={shown}
      aria-controls={id}
      onClick={() => setShown(!shown)}
      {...headProps}
    >
      {chevron === "start" && chev}
      {summary}
      {chevron === "end" && chev}
    </button>
  );
  return (
    <Root role={role} className={cx("w-disclosure", openable && shown && "open", className)}>
      {openable ? (
        headRole ? (
          <div role={headRole} className="hd-row">
            {button}
          </div>
        ) : (
          button
        )
      ) : (
        <div className={cx("hd", headClassName)}>{summary}</div>
      )}
      {openable && (
        <div id={id} className={cx("bd", bodyClassName)} hidden={!shown}>
          {shown && children}
        </div>
      )}
    </Root>
  );
}
