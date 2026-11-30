import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Modal, Popover, SplitPane } from "../components/Shell/Shell";
import { EnvironmentChip } from "../components/Canvas/Canvas";
import { onLayersChange, openLayerCount, useAnyLayerOpen } from "./layers";

function Probe() {
  return <span>{useAnyLayerOpen() ? "covered" : "clear"}</span>;
}

function WithPopover() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor} type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <Popover anchor={anchor} label="Share" onClose={() => setOpen(false)}>
          <button type="button">Inside</button>
        </Popover>
      )}
    </>
  );
}

function PopoverWithDialog({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(true);
  const [asking, setAsking] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor} type="button">
        Anchor
      </button>
      {open && (
        <Popover anchor={anchor} label="History" onClose={() => setOpen(false)}>
          <button type="button" onClick={() => setAsking(true)}>
            Restore
          </button>
          {asking && (
            <Modal onClose={() => setAsking(false)}>
              <button type="button" onClick={onConfirm}>
                Yes, restore
              </button>
            </Modal>
          )}
        </Popover>
      )}
    </>
  );
}

describe("a popover whose content grows", () => {
  it("is placed again, so it stays whole above an anchor near the bottom", async () => {
    const hook: { resized?: () => void } = {};
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(cb: () => void) {
        hook.resized = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    try {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        left: 10,
        top: 700,
        right: 110,
        bottom: 730,
        width: 100,
        height: 30,
        x: 10,
        y: 700,
      } as DOMRect);
      let height = 40;
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => height);
      render(<WithPopover />);
      await userEvent.click(screen.getByRole("button", { name: "Open" }));
      const pop = screen.getByRole("dialog", { name: "Share" });
      const innerHeight = window.innerHeight;
      // Small at first: it fits below or just above.
      height = innerHeight; // now as tall as the window: only above, clamped to the top edge
      hook.resized?.();
      expect(pop.style.top).toBe("8px");
    } finally {
      globalThis.ResizeObserver = original;
      vi.restoreAllMocks();
    }
  });
});

describe("a dialog opened from a popover", () => {
  it("keeps the popover open while you click in the dialog", async () => {
    const onConfirm = vi.fn();
    render(<PopoverWithDialog onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, restore" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog", { name: "History" })).toBeInTheDocument();
  });
});

describe("open layers", () => {
  it("counts popovers and dialogs while they are open, and tells listeners", async () => {
    const seen = vi.fn();
    const stop = onLayersChange(seen);
    const { rerender } = render(
      <>
        <Probe />
        <WithPopover />
      </>,
    );
    expect(screen.getByText("clear")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByText("covered")).toBeInTheDocument();
    expect(openLayerCount()).toBe(1);
    await userEvent.keyboard("{Escape}");
    expect(screen.getByText("clear")).toBeInTheDocument();
    rerender(
      <>
        <Probe />
        <Modal onClose={() => {}}>
          <button type="button">x</button>
        </Modal>
      </>,
    );
    expect(screen.getByText("covered")).toBeInTheDocument();
    expect(seen.mock.calls.map(([n]) => n)).toEqual([1, 0, 1]);
    stop();
  });

  it("counts a menu opened from the canvas bar's environment chip", async () => {
    render(
      <>
        <Probe />
        <EnvironmentChip environments={[{ name: "Staging" }]} environment="Staging" />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: /Staging/ }));
    expect(screen.getByText("covered")).toBeInTheDocument();
  });
});

describe("SplitPane drags", () => {
  it("says when a pointer drag starts and ends", async () => {
    const onDragChange = vi.fn();
    render(
      <SplitPane label="Left panel" side={<div />} onDragChange={onDragChange}>
        <div />
      </SplitPane>,
    );
    const bar = screen.getByRole("separator");
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: bar, coords: { clientX: 248 } },
      { target: bar, coords: { clientX: 300 } },
      { keys: "[/MouseLeft]", target: bar },
    ]);
    expect(onDragChange.mock.calls.map(([d]) => d)).toEqual([true, false]);
  });
});
