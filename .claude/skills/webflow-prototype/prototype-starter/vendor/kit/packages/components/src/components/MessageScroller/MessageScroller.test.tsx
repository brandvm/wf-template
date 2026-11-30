import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MessageScroller } from "./MessageScroller";

/** jsdom lays nothing out: give the scroll box a size, 20 px a line in a 100 px box. */
function sizeBox(el: HTMLElement, lines: () => number) {
  let top = 0;
  Object.defineProperty(el, "clientHeight", { configurable: true, get: () => 100 });
  Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => lines() * 20 });
  Object.defineProperty(el, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (v: number) => {
      top = Math.max(0, Math.min(v, lines() * 20 - 100));
    },
  });
  el.scrollTo = ((opts: ScrollToOptions) => {
    el.scrollTop = opts.top ?? 0;
    fireEvent.scroll(el);
  }) as typeof el.scrollTo;
}

function Log({ n }: { n: number }) {
  return (
    <MessageScroller label="Dev server" count={n} style={{ height: 100 }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i}>line {i + 1}</div>
      ))}
    </MessageScroller>
  );
}

function setup(start: number) {
  let n = start;
  const view = render(<Log n={n} />);
  const box = screen.getByRole("log", { name: "Dev server" });
  sizeBox(box, () => n);
  const grow = (by: number) => {
    n += by;
    view.rerender(<Log n={n} />);
  };
  grow(0);
  return { box, grow };
}

describe("MessageScroller", () => {
  it("is a named, focusable log that stays at the newest content", () => {
    const { box, grow } = setup(10);
    expect(box).toHaveAttribute("tabindex", "0");
    expect(box.scrollTop).toBe(100);
    grow(5);
    expect(box.scrollTop).toBe(200);
    expect(screen.queryByRole("button", { name: /Jump to latest/ })).not.toBeInTheDocument();
  });

  it("stops following when you scroll up, and counts what arrives", () => {
    const { box, grow } = setup(10);
    box.scrollTop = 40;
    fireEvent.scroll(box);
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeInTheDocument();
    grow(3);
    expect(box.scrollTop).toBe(40);
    expect(screen.getByRole("button", { name: "Jump to latest · 3 new" })).toBeInTheDocument();
    grow(200);
    expect(screen.getByRole("button", { name: "Jump to latest · 99+ new" })).toBeInTheDocument();
  });

  it("jumps to the newest content and follows again", async () => {
    const onFollowChange = vi.fn();
    let n = 10;
    const chat = () => (
      <MessageScroller label="Chat" count={n} onFollowChange={onFollowChange}>
        <p>Hello</p>
      </MessageScroller>
    );
    const { rerender } = render(chat());
    const box = screen.getByRole("log", { name: "Chat" });
    sizeBox(box, () => n);
    rerender(chat());
    expect(box.scrollTop).toBe(100);
    box.scrollTop = 0;
    fireEvent.scroll(box);
    expect(onFollowChange).toHaveBeenLastCalledWith(false);
    n = 12;
    rerender(chat());
    await press(screen.getByRole("button", { name: "Jump to latest · 2 new" }));
    expect(box.scrollTop).toBe(140);
    expect(onFollowChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("button", { name: /Jump to latest/ })).not.toBeInTheDocument();
  });

  it("follows again when you scroll back to the end yourself", () => {
    const { box } = setup(10);
    box.scrollTop = 20;
    fireEvent.scroll(box);
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeInTheDocument();
    box.scrollTop = 100;
    fireEvent.scroll(box);
    expect(screen.queryByRole("button", { name: /Jump to latest/ })).not.toBeInTheDocument();
  });

  it("stops following when you move up with the keyboard", async () => {
    const { box } = setup(10);
    box.focus();
    // The browser scrolls the focused box on ArrowUp; jsdom doesn't, so move it as the browser would.
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        box.scrollTop -= 40;
        fireEvent.scroll(box);
      }
    });
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeInTheDocument();
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
