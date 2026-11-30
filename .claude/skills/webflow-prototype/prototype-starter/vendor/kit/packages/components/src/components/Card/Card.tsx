import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { cx } from "../../lib/cx";
import { rovingIndex } from "../../lib/roving";
import { Icon } from "../Icon/Icon";

/**
 * Set by CardGroup: its cards leave their Tab stop to the group, which keeps one, and each registers how it's chosen,
 * so the arrow keys choose a card the same way a press does.
 */
const InGroup = createContext<Map<HTMLElement, () => void> | null>(null);

export interface CardProps {
  /** The card's name: "Push to Staging". A selectable card is called by it. */
  title?: ReactNode;
  /** A sentence under the title: what the card is about. */
  description?: ReactNode;
  /** A control at the end of the header: a Button, an IconButton, a Tag. Not on a selectable card. */
  action?: ReactNode;
  /** The inner card's body. On a selectable card, text only: the whole card is one control. */
  children?: ReactNode;
  /** Quiet text in the shell under the inner card: "Pushed 2 min ago". */
  footer?: ReactNode;
  /** Actions at the end of the footer: a ghost Button, an IconButton. Not on a selectable card. */
  footerActions?: ReactNode;
  /**
   * Makes it a choice, as a radio card: whether it is the chosen one. Put selectable cards in a CardGroup so the
   * arrow keys move between them.
   */
  selected?: boolean;
  /** Called when the card is chosen, by a press, Space or Enter (or the arrow keys, in a CardGroup). */
  onSelect?: () => void;
  /** A selectable card that can't be chosen now. */
  disabled?: boolean;
  className?: string;
  /** For sizing it in place: a width. */
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A nested card: a quiet shell holding a raised inner card with concentric corners, an optional header (title,
 * description, an action) and a footer in the shell below it. With `selected` or `onSelect` the whole card is a
 * choice, like a radio card.
 */
export function Card({
  title,
  description,
  action,
  children,
  footer,
  footerActions,
  selected,
  onSelect,
  disabled = false,
  className,
  style,
  ref,
}: CardProps) {
  const group = useContext(InGroup);
  const inGroup = group !== null;
  const id = useId();
  const selectable = selected !== undefined || onSelect !== undefined;
  const choose = () => {
    if (!disabled && !selected) onSelect?.();
  };
  // In a group, the card's element is how the group finds it: the ref is the caller's and the group's.
  const own = useRef<HTMLDivElement | null>(null);
  const setRef = (el: HTMLDivElement | null) => {
    own.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
  };
  const chooseRef = useRef(choose);
  useLayoutEffect(() => {
    chooseRef.current = choose;
  });
  useLayoutEffect(() => {
    const el = own.current;
    if (!group || !el || !selectable) return;
    group.set(el, () => chooseRef.current());
    return () => void group.delete(el);
  }, [group, selectable]);
  const head = (title || description || action || selectable) && (
    <div className="hd">
      <div className="tx-col">
        {title && (
          <div id={`${id}-t`} className="w-t-head ttl">
            {title}
          </div>
        )}
        {description && (
          <div id={`${id}-d`} className="desc">
            {description}
          </div>
        )}
      </div>
      {selectable ? (
        <span className={cx("mark", selected && "on")} aria-hidden="true">
          {selected && <Icon name="check" size={12} />}
        </span>
      ) : (
        action && <div className="act">{action}</div>
      )}
    </div>
  );
  const body = (
    <>
      <div className="in">
        {head}
        {children != null && (
          <div id={`${id}-b`} className="bd">
            {children}
          </div>
        )}
      </div>
      {(footer || (!selectable && footerActions)) && (
        <div className="ft">
          <div className="note">{footer}</div>
          {!selectable && footerActions && <div className="act">{footerActions}</div>}
        </div>
      )}
    </>
  );
  if (!selectable)
    return (
      <div ref={setRef} className={cx("w-ncard", className)} style={style}>
        {body}
      </div>
    );
  return (
    <div
      ref={setRef}
      role="radio"
      aria-checked={selected ?? false}
      // Called by its title and described by its description and body, rather than read as one long name.
      aria-labelledby={title ? `${id}-t` : undefined}
      aria-describedby={
        [description && `${id}-d`, children != null && `${id}-b`].filter(Boolean).join(" ") || undefined
      }
      aria-disabled={disabled || undefined}
      // Alone, a selectable card is its own Tab stop; in a CardGroup the group gives the one Tab stop to a card.
      tabIndex={inGroup || disabled ? -1 : 0}
      className={cx("w-ncard", "pick", selected && "on", disabled && "off", className)}
      style={style}
      onClick={choose}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          choose();
        }
      }}
    >
      {body}
    </div>
  );
}

export interface CardGroupProps {
  /** The choice's name for screen readers: "Push mode". */
  label: string;
  /** Selectable Cards. */
  children: ReactNode;
  /** Side by side (the default), or one under another. */
  orientation?: "horizontal" | "vertical";
  className?: string;
  style?: CSSProperties;
}

/**
 * Selectable Cards as one choice, a radio group: one Tab stop (the chosen card, or the first), and the arrow keys,
 * Home and End move to a card and choose it.
 */
export function CardGroup({ label, children, orientation = "horizontal", className, style }: CardGroupProps) {
  const root = useRef<HTMLDivElement>(null);
  const [choosers] = useState(() => new Map<HTMLElement, () => void>());
  const cards = () =>
    [...(root.current?.querySelectorAll<HTMLElement>(':scope > [role="radio"]') ?? [])].filter(
      (c) => c.getAttribute("aria-disabled") !== "true",
    );
  // One Tab stop: the chosen card, or the first that can be chosen. Run after every render, as choices change.
  useLayoutEffect(() => {
    const all = [...(root.current?.querySelectorAll<HTMLElement>(':scope > [role="radio"]') ?? [])];
    const usable = cards();
    const stop = usable.find((c) => c.getAttribute("aria-checked") === "true") ?? usable[0];
    for (const c of all) c.tabIndex = c === stop ? 0 : -1;
  });
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const usable = cards();
    const at = usable.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    const next = usable[rovingIndex(e.key, at, usable.length) ?? -1];
    if (!next) return;
    e.preventDefault();
    next.focus();
    // Moving to a radio chooses it, as in any radio group: the same choice a press makes.
    choosers.get(next)?.();
  };
  return (
    // The keys are handled for the radios inside it, which are the focusable elements.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      aria-orientation={orientation}
      className={cx("w-ncards", orientation === "vertical" && "v", className)}
      style={style}
      onKeyDown={onKeyDown}
    >
      <InGroup.Provider value={choosers}>{children}</InGroup.Provider>
    </div>
  );
}
