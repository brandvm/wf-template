import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, Notice } from "../Overlays/Overlays";
import { Select } from "../Select/Select";
import { ContextMenu, Modal, NoticeStack, Popover, SplitPane, useNotices } from "./Shell";

describe("SplitPane", () => {
  it("resizes with the arrow keys and stops at its limits", async () => {
    const onSizeChange = vi.fn();
    render(
      <SplitPane
        label="Left panel"
        side={<p>Side</p>}
        defaultSize={200}
        min={180}
        max={220}
        onSizeChange={onSizeChange}
      >
        <p>Main</p>
      </SplitPane>,
    );
    const bar = screen.getByRole("separator", { name: "Left panel" });
    bar.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{Home}");
    expect(onSizeChange.mock.calls.map(([v]) => v)).toEqual([216, 220, 180]);
    expect(bar).toHaveAttribute("aria-valuenow", "180");
  });

  it("grows the other way when the side is on the right", async () => {
    const onSizeChange = vi.fn();
    render(
      <SplitPane
        label="Right panel"
        position="right"
        side={<p>Side</p>}
        defaultSize={272}
        onSizeChange={onSizeChange}
      >
        <p>Main</p>
      </SplitPane>,
    );
    screen.getByRole("separator").focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onSizeChange).toHaveBeenCalledWith(288);
  });

  it("jumps to the widest with End", async () => {
    const onSizeChange = vi.fn();
    render(
      <SplitPane
        label="Left panel"
        side={<p>Side</p>}
        defaultSize={200}
        max={420}
        onSizeChange={onSizeChange}
      >
        <p>Main</p>
      </SplitPane>,
    );
    screen.getByRole("separator").focus();
    await userEvent.keyboard("{End}");
    expect(onSizeChange).toHaveBeenLastCalledWith(420);
  });

  it("goes back to its default size on a double-click of the divider", async () => {
    render(
      <SplitPane label="Left panel" side={<p>Side</p>} defaultSize={240}>
        <p>Main</p>
      </SplitPane>,
    );
    const bar = screen.getByRole("separator");
    bar.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(bar).toHaveAttribute("aria-valuenow", "272");
    await userEvent.dblClick(bar);
    expect(bar).toHaveAttribute("aria-valuenow", "240");
  });

  it("is a vertical separator with its range, controlling the side", () => {
    render(
      <SplitPane label="Left panel" side={<p>Side</p>} min={160} max={400}>
        <p>Main</p>
      </SplitPane>,
    );
    const bar = screen.getByRole("separator", { name: "Left panel" });
    expect(bar).toHaveAttribute("aria-orientation", "vertical");
    expect(bar).toHaveAttribute("aria-valuemin", "160");
    expect(bar).toHaveAttribute("aria-valuemax", "400");
    expect(document.getElementById(bar.getAttribute("aria-controls") ?? "")).toHaveTextContent("Side");
  });
});

function ModalExample({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Modal
          onClose={() => {
            setOpen(false);
            onClose();
          }}
        >
          <Dialog title="Rename" actions={<button>Save</button>}>
            <input aria-label="Name" />
          </Dialog>
        </Modal>
      )}
    </>
  );
}

describe("Modal", () => {
  it("starts in the first field, keeps Tab inside, closes on Escape and returns focus", async () => {
    const onClose = vi.fn();
    render(<ModalExample onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("starts on the control marked data-autofocus", async () => {
    render(
      <Modal onClose={() => {}}>
        <Dialog title="Delete" actions={<button data-autofocus>Cancel</button>}>
          <input aria-label="Name" />
        </Dialog>
      </Modal>,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("closes on a click on the backdrop", async () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose}>
        <Dialog title="Rename" actions={<button>Save</button>} />
      </Modal>,
    );
    await userEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector(".w-scrim") as HTMLElement);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("locks the page's scrolling while open", async () => {
    const onClose = vi.fn();
    render(<ModalExample onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(document.documentElement.style.overflow).toBe("hidden");
    await userEvent.keyboard("{Escape}");
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("makes the rest of the page inert, except live regions, until it closes", async () => {
    const { container } = render(
      <>
        <ModalExample onClose={() => {}} />
        <div aria-live="polite">Saved</div>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const live = screen.getByText("Saved");
    expect(screen.getByRole("button", { name: "Open", hidden: true }).closest("[inert]")).not.toBeNull();
    expect(live.closest("[inert]")).toBeNull();
    expect(screen.getByRole("dialog").closest("[inert]")).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(container.querySelector("[inert]")).toBeNull();
    expect(document.body.querySelector("[inert]")).toBeNull();
  });

  it("as an alert, never closes on the backdrop", async () => {
    const onClose = vi.fn();
    render(
      <Modal alert onClose={onClose}>
        <Dialog title="Discard changes?" actions={<button>Discard</button>} />
      </Modal>,
    );
    await userEvent.click(document.querySelector(".w-scrim") as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("finds an alert dialog by its role: no backdrop close, focus on the safe action", async () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose}>
        <div role="alertdialog" aria-label="Delete site?">
          <button>Delete</button>
          <button data-autofocus>Cancel</button>
        </div>
      </Modal>,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(document.querySelector(".w-scrim") as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
  });
});

function PopoverExample() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor} onClick={() => setOpen(!open)}>
        Share
      </button>
      <button>After</button>
      <p>Outside</p>
      {open && (
        <Popover anchor={anchor} label="Share" onClose={() => setOpen(false)}>
          <button>Copy link</button>
          <button>Invite</button>
        </Popover>
      )}
    </>
  );
}

describe("Popover and ContextMenu", () => {
  it("opens focused, and closes on a click outside", async () => {
    render(<PopoverExample />);
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(screen.getByRole("button", { name: "Copy link" })).toHaveFocus();
    await userEvent.click(screen.getByText("Outside"));
    expect(screen.queryByRole("dialog", { name: "Share" })).not.toBeInTheDocument();
  });

  it("stays open while a menu opened inside it is used", async () => {
    function WithSelect() {
      const [open, setOpen] = useState(true);
      const [unit, setUnit] = useState("px");
      const anchor = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchor}>Anchor</button>
          {open && (
            <Popover anchor={anchor} label="Size" onClose={() => setOpen(false)}>
              <Select label="Unit" value={unit} onValueChange={setUnit} options={["px", "rem"]} />
            </Popover>
          )}
        </>
      );
    }
    render(<WithSelect />);
    await userEvent.click(screen.getByRole("button", { name: /Unit/ }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "rem" }));
    expect(screen.getByRole("dialog", { name: "Size" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unit/ })).toHaveTextContent("rem");
  });

  it("tells the anchor it is open and which popover it controls", async () => {
    render(<PopoverExample />);
    const share = screen.getByRole("button", { name: "Share" });
    await userEvent.click(share);
    expect(share).toHaveAttribute("aria-expanded", "true");
    expect(share).toHaveAttribute("aria-haspopup", "dialog");
    expect(share.getAttribute("aria-controls")).toBe(screen.getByRole("dialog", { name: "Share" }).id);
    await userEvent.keyboard("{Escape}");
    expect(share).toHaveAttribute("aria-expanded", "false");
    expect(share).not.toHaveAttribute("aria-controls");
  });

  it("closes on Escape and gives focus back to the anchor", async () => {
    render(<PopoverExample />);
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Invite" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toHaveFocus();
  });

  it("closes when Tab leaves it: on to the control after the anchor, or back to the anchor", async () => {
    render(<PopoverExample />);
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    await userEvent.tab({ shift: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toHaveFocus();
  });

  it("flips above its anchor when there is no room below, and shifts to stay inside the window", async () => {
    const size = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);
    const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(220);
    function Low() {
      const anchor = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchor}>Low</button>
          <Popover anchor={anchor} label="Low" align="start" onClose={() => {}}>
            <button>Inside</button>
          </Popover>
        </>
      );
    }
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(DOMRect.fromRect({ x: innerWidth - 40, y: innerHeight - 40, width: 32, height: 28 }));
    render(<Low />);
    const pop = screen.getByRole("dialog", { name: "Low" });
    expect(pop.style.top).toBe(`${innerHeight - 40 - 200 - 4}px`);
    expect(pop.style.left).toBe(`${innerWidth - 220 - 8}px`);
    rect.mockRestore();
    size.mockRestore();
    width.mockRestore();
  });

  it("opens a menu on right-click and reports the choice", async () => {
    const onSelect = vi.fn();
    render(
      <ContextMenu
        label="Layer"
        onSelect={onSelect}
        items={[
          { id: "rename", label: "Rename" },
          { id: "delete", label: "Delete" },
        ]}
      >
        <p>section_hero</p>
      </ContextMenu>,
    );
    await userEvent.pointer({ keys: "[MouseRight]", target: screen.getByText("section_hero") });
    // It is a Menu at the pointer: one floating menu, its first item focused.
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(screen.getByRole("menu", { name: "Layer" })).toHaveClass("w-pop", "w-menu");
    expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: screen.getByRole("menuitem", { name: "Delete" }) },
      { keys: "[/MouseLeft]", target: screen.getByRole("menuitem", { name: "Delete" }) },
    ]);
    expect(onSelect).toHaveBeenCalledWith("delete");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes the right-click menu on Escape without choosing", async () => {
    const onSelect = vi.fn();
    render(
      <ContextMenu label="Layer" onSelect={onSelect} items={[{ id: "rename", label: "Rename" }]}>
        <p>section_hero</p>
      </ContextMenu>,
    );
    await userEvent.pointer({ keys: "[MouseRight]", target: screen.getByText("section_hero") });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("opens from the keyboard with ⇧F10 under the focused control, and gives focus back on Escape", async () => {
    render(
      <ContextMenu label="Layer" items={[{ id: "rename", label: "Rename" }]}>
        <button>section_hero</button>
      </ContextMenu>,
    );
    const layer = screen.getByRole("button", { name: "section_hero" });
    const rect = vi
      .spyOn(layer, "getBoundingClientRect")
      .mockReturnValue(DOMRect.fromRect({ x: 40, y: 100, width: 200, height: 28 }));
    layer.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    const menu = screen.getByRole("menu", { name: "Layer" });
    expect(menu.style.top).toBe("128px");
    expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(layer).toHaveFocus();
    rect.mockRestore();
  });

  it("opens from the menu key too", async () => {
    render(
      <ContextMenu label="Layer" items={[{ id: "rename", label: "Rename" }]}>
        <button>section_hero</button>
      </ContextMenu>,
    );
    screen.getByRole("button", { name: "section_hero" }).focus();
    await userEvent.keyboard("{ContextMenu}");
    expect(screen.getByRole("menu", { name: "Layer" })).toBeInTheDocument();
  });

  it("closes on Tab, and when the page scrolls", async () => {
    render(
      <ContextMenu label="Layer" items={[{ id: "rename", label: "Rename" }]}>
        <p>section_hero</p>
      </ContextMenu>,
    );
    await userEvent.pointer({ keys: "[MouseRight]", target: screen.getByText("section_hero") });
    await userEvent.tab();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.pointer({ keys: "[MouseRight]", target: screen.getByText("section_hero") });
    fireEvent.scroll(window);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

function Notices({ limit }: { limit?: number }) {
  const { notices, push, dismiss } = useNotices();
  const count = useRef(0);
  return (
    <>
      <button onClick={() => push({ title: "Copied" })}>Add</button>
      <button onClick={() => push({ title: "Push failed", tone: "err" })}>Fail</button>
      <button onClick={() => push({ title: `Saved ${++count.current}` })}>Save</button>
      <NoticeStack notices={notices} onDismiss={dismiss} placement="inline" limit={limit} />
    </>
  );
}

describe("NoticeStack", () => {
  afterEach(() => vi.useRealTimers());

  it("removes a notice after its time, and keeps errors longer", () => {
    vi.useFakeTimers();
    render(<Notices />);
    act(() => screen.getByRole("button", { name: "Add" }).click());
    act(() => screen.getByRole("button", { name: "Fail" }).click());
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    act(() => vi.advanceTimersByTime(4600));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Push failed");
    act(() => vi.advanceTimersByTime(4600));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("is a named live region", () => {
    render(<Notices />);
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");
  });

  it("waits while the pointer is on the stack, then finishes the time that was left", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Notices />);
    act(() => screen.getByRole("button", { name: "Add" }).click());
    act(() => vi.advanceTimersByTime(3000));
    await user.hover(screen.getByRole("status"));
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole("status")).toBeInTheDocument();
    await user.unhover(screen.getByRole("status"));
    act(() => vi.advanceTimersByTime(1300));
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("waits while keyboard focus is in it", async () => {
    vi.useFakeTimers();
    render(<Notices />);
    act(() => screen.getByRole("button", { name: "Add" }).click());
    act(() => screen.getByRole("button", { name: "Dismiss" }).focus());
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("waits while the window is in the background", () => {
    vi.useFakeTimers();
    render(<Notices />);
    act(() => screen.getByRole("button", { name: "Add" }).click());
    act(() => {
      window.dispatchEvent(new FocusEvent("blur"));
    });
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new FocusEvent("focus"));
    });
    act(() => vi.advanceTimersByTime(4600));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("moves focus to the stack with F6, and Escape dismisses the focused notice", async () => {
    render(<Notices />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.keyboard("{F6}");
    expect(screen.getByRole("region", { name: "Notifications" })).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Saved 1")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dismiss" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it("shows the newest three, and an older one when a newer one goes", async () => {
    render(<Notices />);
    for (let i = 0; i < 4; i++) await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toEqual([
      "Saved 2",
      "Saved 3",
      "Saved 4",
    ]);
    await userEvent.click(screen.getAllByRole("button", { name: "Dismiss" })[2] as HTMLElement);
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toEqual([
      "Saved 1",
      "Saved 2",
      "Saved 3",
    ]);
  });

  it("stacks its children when the owner decides how long they stay, and passes its own props on", async () => {
    const onDismiss = vi.fn();
    const onEnter = vi.fn();
    const { container } = render(
      <NoticeStack className="mine" onPointerEnter={onEnter}>
        <div className="stand-in" />
        <Notice tone="info" title="Opening files arrives later" onDismiss={onDismiss} />
      </NoticeStack>,
    );
    const stack = container.querySelector(".w-notices");
    expect(stack).toHaveClass("corner", "mine");
    expect(stack?.firstElementChild).toHaveClass("stand-in");
    expect(screen.getByRole("status")).toHaveTextContent("Opening files arrives later");
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    const user = userEvent.setup();
    await user.hover(dismiss);
    await user.pointer([
      { keys: "[MouseLeft>]", target: dismiss },
      { keys: "[/MouseLeft]", target: dismiss },
    ]);
    expect(onEnter).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
