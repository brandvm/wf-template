import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cx } from "../../lib/cx";
import { Button } from "../Button/Button";

export interface MessageScrollerProps {
  /** The conversation or the log: messages, lines, steps. */
  children: ReactNode;
  /** What it holds, for screen readers: "Dev server", "Conversation with the assistant". */
  label: string;
  /**
   * How many items it holds. When it grows while you have scrolled up, the Jump to latest button counts the new
   * ones. Leave it out and the button shows without a count.
   */
  count?: number;
  /** "log" (the default) announces what is added politely; "region" for content that shouldn't be read as it comes. */
  role?: "log" | "region";
  /** Called when it starts or stops following the newest content: you scrolled up, or came back down. */
  onFollowChange?: (following: boolean) => void;
  className?: string;
  /** Give it a height (or let a flex parent give it one): the content scrolls inside it. */
  style?: CSSProperties;
}

/** How close to the end counts as at the end, in px: a line's rounding shouldn't stop it following. */
const NEAR = 8;
/** The most the button counts before it says "99+". */
const MAX_COUNT = 99;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * A scroll container for a conversation or a log that stays at the newest content while it arrives. Scroll up and
 * it stops following; a Jump to latest button (with how many new items came since) shows until you are back at the
 * end. The jump glides there, or jumps straight there with reduced motion.
 */
export function MessageScroller({
  children,
  label,
  count,
  role = "log",
  onFollowChange,
  className,
  style,
}: MessageScrollerProps) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [following, setFollowingState] = useState(true);
  const followingRef = useRef(true);
  const lastTop = useRef(0);
  const [unseen, setUnseen] = useState(0);

  const setFollowing = useCallback(
    (next: boolean) => {
      if (followingRef.current === next) return;
      followingRef.current = next;
      setFollowingState(next);
      if (next) setUnseen(0);
      onFollowChange?.(next);
    },
    [onFollowChange],
  );

  const toEnd = useCallback(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    lastTop.current = el.scrollTop;
  }, []);

  // New content while following: stay at the end. After every render, since any child may have grown.
  useLayoutEffect(() => {
    if (followingRef.current) toEnd();
  });

  // Content that grows on its own (an image loading, text streaming into a message) keeps it at the end too.
  useEffect(() => {
    const el = content.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => {
      if (followingRef.current) toEnd();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [toEnd]);

  // Count what arrived while you were scrolled up: state that follows a prop, adjusted while rendering as React
  // recommends. A count that grows while following was seen; one that grows while not is new.
  const [seen, setSeen] = useState(count);
  if (count !== seen) {
    setSeen(count);
    if (!following && count !== undefined && seen !== undefined && count > seen)
      setUnseen((n) => n + (count - seen));
  }

  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const top = el.scrollTop;
    const atEnd = el.scrollHeight - top - el.clientHeight <= NEAR;
    // Back at the end: follow again. Moving up (a wheel, a drag, the keys): stop following. Content arriving only
    // ever moves the end down, never the scroll position up, so it doesn't stop it.
    if (atEnd) setFollowing(true);
    else if (top < lastTop.current - 1) setFollowing(false);
    lastTop.current = top;
  };

  const jump = () => {
    const el = box.current;
    if (!el) return;
    setFollowing(true);
    if (reducedMotion() || typeof el.scrollTo !== "function") toEnd();
    else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const shown = unseen > MAX_COUNT ? `${MAX_COUNT}+` : String(unseen);
  return (
    <div className={cx("w-msgscroll", className)} style={style}>
      <div
        ref={box}
        role={role}
        aria-label={label}
        // Scrollable regions must be reachable from the keyboard.
        tabIndex={0}
        className="sc"
        onScroll={onScroll}
      >
        <div ref={content} className="ct">
          {children}
        </div>
      </div>
      {!following && (
        <div className="jump">
          <Button size="sm" icon="arrow-down" onClick={jump}>
            {unseen > 0 ? `Jump to latest · ${shown} new` : "Jump to latest"}
          </Button>
        </div>
      )}
    </div>
  );
}
