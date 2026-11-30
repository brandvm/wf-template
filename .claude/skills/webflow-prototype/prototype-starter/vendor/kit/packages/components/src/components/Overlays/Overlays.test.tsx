import { act, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProgressBar, Step } from "../Feedback/Feedback";
import { Modal } from "../Shell/Shell";
import {
  CommandPalette,
  Dialog,
  Menu,
  MenuItem,
  MenuLabel,
  Notice,
  Tooltip,
  WithTooltip,
  rank,
} from "./Overlays";

const GROUPS = [
  {
    items: [
      { id: "dev", label: "Dev" },
      { id: "staging", label: "Staging", note: "current" },
      { id: "live", label: "Live", note: "production" },
    ],
  },
  { title: "Recent", items: [{ id: "w767", label: "Width 767", keys: ["⌃3"] }] },
];

describe("rank", () => {
  it("puts matches at the start of a name first, ignoring leading punctuation", () => {
    const items = [{ label: "IconButton" }, { label: "Button" }, { label: "<section>" }];
    expect(rank(items, "but").map((i) => i.label)).toEqual(["Button", "IconButton", "<section>"]);
    expect(rank(items, "sec")[0]?.label).toBe("<section>");
    expect(rank(items, "")).toEqual(items);
  });
});

describe("CommandPalette", () => {
  it("highlights the first result and runs it on Enter", async () => {
    const onRun = vi.fn();
    render(<CommandPalette groups={GROUPS} onRun={onRun} />);
    expect(screen.getByRole("option", { name: "Dev" })).toHaveAttribute("aria-selected", "true");
    await userEvent.type(screen.getByRole("combobox"), "{ArrowDown}{Enter}");
    expect(onRun).toHaveBeenCalledWith("staging");
  });

  it("filters as you type, hides empty groups and says when nothing matches", async () => {
    render(<CommandPalette groups={GROUPS} />);
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "wid");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Width 7673"]);
    expect(screen.getByRole("option", { name: /Width 767/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("img", { name: "Control 3" })).toBeInTheDocument();
    await userEvent.type(field, "zzz");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByText(/Nothing matches/)).toBeInTheDocument();
  });

  it("closes on Escape and backs out on Backspace in an empty field", async () => {
    const onClose = vi.fn();
    const onBack = vi.fn();
    render(<CommandPalette groups={GROUPS} crumb="Switch environment" onClose={onClose} onBack={onBack} />);
    await userEvent.type(screen.getByRole("combobox"), "{Backspace}{Escape}");
    expect(onBack).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("WithTooltip", () => {
  it("shows a sentence wrapped and lined up with its control's start when wide", async () => {
    render(
      <WithTooltip wide text="The loader expects localhost:3000; the dev server is on localhost:58886.">
        <button type="button">Local code won't load</button>
      </WithTooltip>,
    );
    await userEvent.tab();
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveClass("w-tip", "wide");
    expect(tip.parentElement).toHaveClass("w-tip-anchor", "wide");
    expect(tip).toHaveTextContent("The loader expects localhost:3000");
  });
});

describe("CommandPalette keywords", () => {
  it("finds an item by a keyword it doesn't show", async () => {
    const onRun = vi.fn();
    render(
      <CommandPalette
        groups={[
          {
            items: [
              {
                id: "/pricing",
                label: "Plans for every team",
                note: "/pricing",
                keywords: ["/pricing"],
              },
            ],
          },
        ]}
        onRun={onRun}
      />,
    );
    await userEvent.type(screen.getByRole("combobox"), "pric");
    expect(screen.getByText("Plans for every team")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(onRun).toHaveBeenCalledWith("/pricing");
  });
});

describe("Menu, Dialog, Notice", () => {
  it("marks a warning amber, with words and an icon, and keeps it quiet", () => {
    render(<Notice tone="warn" title="Clash with Ana" text="src/hero.css" />);
    const note = screen.getByRole("status");
    expect(note).toHaveClass("w-notice", "warn");
    expect(note).toHaveTextContent("Clash with Ana");
    expect(note.querySelector(".ic svg")).not.toBeNull();
  });

  it("shows something under way without a status colour, with its own icon", () => {
    render(<Notice tone="info" icon="download" title="Weftly 0.6.0 is on its way" text="Downloading: 14%" />);
    const note = screen.getByRole("status");
    expect(note).toHaveClass("w-notice", "info");
    expect(note.querySelector(".ic svg")).not.toBeNull();
  });

  it("moves between menu items with the arrows and reports the choice", async () => {
    const onSelect = vi.fn();
    render(
      <Menu
        label="Account"
        onSelect={onSelect}
        items={[
          { id: "add", label: "Add a Webflow account…" },
          "separator",
          { id: "open", label: "Open in browser" },
        ]}
      />,
    );
    screen.getByRole("menuitem", { name: "Add a Webflow account…" }).focus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith("open");
  });

  it("shows an item's detail as a quieter second line under its label", () => {
    render(
      <Menu label="Publish options">
        <MenuItem id="github" icon="github" label="Push to GitHub" detail="2 commits to push" />
        <MenuItem id="settings" label="Publish settings…" />
      </Menu>,
    );
    const item = screen.getByRole("menuitem", { name: /Push to GitHub/ });
    expect(item).toHaveClass("two");
    expect(item.querySelector(".lines .tx")).toHaveTextContent("Push to GitHub");
    expect(item.querySelector(".lines .d")).toHaveTextContent("2 commits to push");
    expect(screen.getByRole("menuitem", { name: "Publish settings…" })).not.toHaveClass("two");
  });

  it("names the dialog by its title and closes on Escape", async () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Add a Webflow account" onClose={onClose} actions={<button>Cancel</button>}>
        <input aria-label="Name" />
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Add a Webflow account" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox"), "{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("is wider for a diff or code, and 440 px otherwise", () => {
    const { rerender } = render(
      <Dialog title="Give Example site its own port" actions={<button>Cancel</button>} />,
    );
    expect(screen.getByRole("dialog")).not.toHaveClass("wide");
    rerender(<Dialog title="Give Example site its own port" size="wide" actions={<button>Cancel</button>} />);
    expect(screen.getByRole("dialog")).toHaveClass("wide");
  });

  it("announces errors as alerts and can be dismissed", async () => {
    const onDismiss = vi.fn();
    render(<Notice tone="err" title="Push didn't go through" onDismiss={onDismiss} />);
    expect(document.querySelector(".w-notice")).toHaveClass("err");
    expect(screen.getByRole("alert")).toHaveTextContent("Push didn't go through");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});

describe("Feedback", () => {
  it("reports progress within 0 to 100", () => {
    render(<ProgressBar label="Setup" value={140} />);
    expect(screen.getByRole("progressbar", { name: "Setup" })).toHaveAttribute("aria-valuenow", "100");
  });

  it("carries the step's state in its text", () => {
    render(<Step state="err" command="install" summary="Couldn't reach the registry" time="12 s" />);
    expect(screen.getByText("Couldn't reach the registry")).toBeInTheDocument();
  });

  it("names a stage in words, not as a command, when it's plain", () => {
    const { container } = render(<Step state="ok" plain command="Download" summary="~/Weftly/Acme" />);
    expect(screen.getByText("Download").tagName).toBe("SPAN");
    expect(container.querySelector("code")).toBeNull();
  });
});

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

/** A trigger and its anchored menu, as a dropdown uses it. */
function Dropdown({ onSelect }: { onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" aria-haspopup="menu" onClick={() => setOpen(!open)}>
        Environment
      </button>
      {open && (
        <Menu anchor={button} label="Environment" onClose={() => setOpen(false)} onSelect={onSelect}>
          <MenuLabel>Where it runs</MenuLabel>
          <MenuItem id="dev" label="Dev" tone="neutral" note="Not running" checked={false} />
          <MenuItem id="staging" label="Staging" tone="ok" checked />
          <MenuItem id="live" label="Live" checked={false} />
          <hr />
          <MenuItem id="remove" label="Remove" danger />
        </Menu>
      )}
    </>
  );
}

describe("Menu, anchored", () => {
  it("floats as one menu (never a menu in a menu), focusing the checked item first", async () => {
    render(<Dropdown onSelect={vi.fn()} />);
    await press(screen.getByRole("button", { name: "Environment" }));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    const menu = screen.getByRole("menu", { name: "Environment" });
    expect(menu).toHaveClass("w-pop", "w-menu");
    expect(menu.querySelector('[role="menu"]')).toBeNull();
    expect(screen.getByRole("menuitemradio", { name: /Staging/ })).toHaveFocus();
    expect(screen.getByText("Where it runs")).toHaveClass("grp");
    // The checked item without a note shows a check; one with a note shows its note instead.
    expect(screen.getByRole("menuitemradio", { name: /Staging/ }).querySelector(".chk")).not.toBeNull();
    expect(screen.getByRole("menuitem", { name: "Remove" })).toHaveClass("danger");
  });

  it("moves once per arrow press, and wraps", async () => {
    render(<Dropdown onSelect={vi.fn()} />);
    await press(screen.getByRole("button", { name: "Environment" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: /Live/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: /Dev/ })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Remove" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("menuitemradio", { name: /Dev/ })).toHaveFocus();
  });

  it("closes on Escape or Tab and gives focus back to its control", async () => {
    render(<Dropdown onSelect={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: "Environment" });
    await press(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await press(trigger);
    await userEvent.keyboard("{Tab}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on a choice with a real press, refocuses its control and reports it", async () => {
    const onSelect = vi.fn();
    render(<Dropdown onSelect={onSelect} />);
    const trigger = screen.getByRole("button", { name: "Environment" });
    await press(trigger);
    await press(screen.getByRole("menuitemradio", { name: /Live/ }));
    expect(onSelect).toHaveBeenCalledWith("live");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on a press outside it", async () => {
    render(
      <>
        <Dropdown onSelect={vi.fn()} />
        <p>Outside</p>
      </>,
    );
    await press(screen.getByRole("button", { name: "Environment" }));
    await press(screen.getByText("Outside"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("draws an item's dot, shortcut and note", () => {
    render(
      <Menu
        label="Weftly menu"
        items={[
          { id: "updates", label: "Restart to update", dot: true },
          { id: "palette", label: "Command palette", shortcut: "mod+K" },
          { id: "acc", label: "Webflow", note: "Signed in" },
        ]}
      />,
    );
    expect(
      screen.getByRole("menuitem", { name: /Restart to update/ }).querySelector(".w-dot.on"),
    ).not.toBeNull();
    expect(screen.getByRole("img", { name: "Command K" })).toBeInTheDocument();
    expect(screen.getByText("Signed in")).toHaveClass("k");
  });
});

describe("Tooltip", () => {
  it("writes its keys as chips, or inline as a menu does, and takes a class and style for placing", () => {
    const { rerender } = render(<Tooltip text="Site" keys={["alt", "1"]} />);
    expect(document.querySelector(".w-tip .w-kbds")).not.toBeNull();
    rerender(
      <Tooltip text="Site" keys={["alt", "1"]} keysAs="inline" className="w-seg-tip" style={{ left: 20 }} />,
    );
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveClass("w-tip", "w-seg-tip");
    expect(tip.style.left).toBe("20px");
    expect(tip.querySelector(".w-shortcut")).not.toBeNull();
  });
});

describe("Dialog additions", () => {
  it("describes itself by its text, takes a class, and can leave out the body padding and the actions", () => {
    render(
      <Dialog title="Keyboard shortcuts" text="Click a shortcut." textId="help" className="w-wf-keys" flush>
        <div data-testid="list">rows</div>
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(dialog).toHaveClass("w-dialog", "w-wf-keys");
    expect(dialog).toHaveAttribute("aria-describedby", "help");
    expect(screen.getByText("Click a shortcut.")).toHaveAttribute("id", "help");
    expect(screen.getByTestId("list").parentElement).toBe(dialog);
    expect(dialog.querySelector(".df")).toBeNull();
  });
});

describe("CommandPalette, ranked outside", () => {
  it("shows the groups as given, reports the typing, and draws icons and labels its own way", async () => {
    const onQueryChange = vi.fn();
    const onRun = vi.fn();
    render(
      <CommandPalette
        label="Go to file"
        inputLabel="File name"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- the palette's own prop, under test
        autoFocus
        onQueryChange={onQueryChange}
        onRun={onRun}
        renderLabel={(it, q) => `${it.label}${q ? " *" : ""}`}
        groups={[{ title: "Files", items: [{ id: "a.css", label: "a.css", icon: "file", note: "src" }] }]}
      />,
    );
    const field = screen.getByRole("combobox", { name: "File name" });
    expect(field).toHaveFocus();
    await userEvent.keyboard("zz");
    expect(onQueryChange).toHaveBeenLastCalledWith("zz");
    // Not filtered by the palette: the owner ranks.
    expect(screen.getByRole("option", { name: /a\.css \*/ })).toBeInTheDocument();
    await press(screen.getByRole("option", { name: /a\.css/ }));
    expect(onRun).toHaveBeenCalledWith("a.css");
  });
});

/* ---------- Ported from Base UI 1.9.0 and shadcn (2026-11-20): one test per behaviour ---------- */

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Fake timers that still run with real time (Testing Library waits on a real tick between events), moved well past
 * any tooltip that closed in an earlier test.
 */
function clock() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.advanceTimersByTime(10_000);
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

const FRUIT = [
  { id: "apple", label: "Apple" },
  { id: "banana", label: "Banana", disabled: true },
  { id: "blueberry", label: "Blueberry" },
  { id: "cherry", label: "Cherry" },
  { id: "cranberry", label: "Cranberry" },
];

describe("Menu, as Base UI's", () => {
  it("skips disabled items with the arrows", async () => {
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Apple" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Blueberry" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Apple" })).toHaveFocus();
  });

  it("wraps from the last item to the first and back", async () => {
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Cranberry" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Apple" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Cranberry" })).toHaveFocus();
  });

  it("moves to the next item starting with a typed letter, skipping disabled ones", async () => {
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Apple" }).focus();
    await userEvent.keyboard("b");
    expect(screen.getByRole("menuitem", { name: "Blueberry" })).toHaveFocus();
  });

  it("cycles through the items starting with a letter pressed again", async () => {
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Apple" }).focus();
    await userEvent.keyboard("c");
    expect(screen.getByRole("menuitem", { name: "Cherry" })).toHaveFocus();
    await userEvent.keyboard("c");
    expect(screen.getByRole("menuitem", { name: "Cranberry" })).toHaveFocus();
    await userEvent.keyboard("c");
    expect(screen.getByRole("menuitem", { name: "Cherry" })).toHaveFocus();
  });

  it("matches several letters typed quickly as one word", async () => {
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Apple" }).focus();
    await userEvent.keyboard("cr");
    expect(screen.getByRole("menuitem", { name: "Cranberry" })).toHaveFocus();
  });

  it("starts a new search after a pause", async () => {
    const user = clock();
    render(<Menu label="Fruit" items={FRUIT} />);
    screen.getByRole("menuitem", { name: "Apple" }).focus();
    await user.keyboard("c");
    act(() => vi.advanceTimersByTime(800));
    await user.keyboard("a");
    expect(screen.getByRole("menuitem", { name: "Apple" })).toHaveFocus();
  });

  it("checks with on/off items (menuitemcheckbox) that leave a floating menu open", async () => {
    function View() {
      const [open, setOpen] = useState(false);
      const [on, setOn] = useState({ grid: true, rulers: false });
      const button = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={button} type="button" onClick={() => setOpen(!open)}>
            View
          </button>
          {open && (
            <Menu
              anchor={button}
              label="View"
              onClose={() => setOpen(false)}
              onSelect={(id) => setOn((o) => ({ ...o, [id]: !o[id as keyof typeof o] }))}
            >
              <MenuItem id="grid" label="Grid" kind="checkbox" checked={on.grid} />
              <MenuItem id="rulers" label="Rulers" kind="checkbox" checked={on.rulers} />
            </Menu>
          )}
        </>
      );
    }
    render(<View />);
    await press(screen.getByRole("button", { name: "View" }));
    const rulers = screen.getByRole("menuitemcheckbox", { name: "Rulers" });
    expect(rulers).toHaveAttribute("aria-checked", "false");
    rulers.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("menu", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemcheckbox", { name: "Rulers" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemcheckbox", { name: "Rulers" })).toHaveFocus();
  });

  it("marks one of a set as a radio item (menuitemradio) with aria-checked", () => {
    render(
      <Menu label="Width">
        <MenuItem id="992" label="992" checked />
        <MenuItem id="767" label="767" checked={false} />
      </Menu>,
    );
    expect(screen.getByRole("menuitemradio", { name: "992" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "767" })).toHaveAttribute("aria-checked", "false");
  });

  it("highlights the item under the pointer in a floating menu, so only one is ever lit", async () => {
    render(<Dropdown onSelect={vi.fn()} />);
    await press(screen.getByRole("button", { name: "Environment" }));
    await userEvent.hover(screen.getByRole("menuitemradio", { name: /Live/ }));
    expect(screen.getByRole("menuitemradio", { name: /Live/ })).toHaveFocus();
  });
});

describe("CommandPalette, as cmdk's", () => {
  it("names each titled group by its heading", () => {
    render(<CommandPalette groups={GROUPS} />);
    const recent = screen.getByRole("group", { name: "Recent" });
    expect(recent).toContainElement(screen.getByRole("option", { name: /Width 767/ }));
    // The untitled group is only rows, not an unnamed group.
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });

  it("points the field's aria-activedescendant at the highlighted result as the arrows move", async () => {
    render(<CommandPalette groups={GROUPS} />);
    const field = screen.getByRole("combobox");
    expect(field).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Dev" }).id);
    await userEvent.type(field, "{ArrowUp}");
    const last = screen.getByRole("option", { name: /Width 767/ });
    expect(last).toHaveAttribute("aria-selected", "true");
    expect(field).toHaveAttribute("aria-activedescendant", last.id);
  });

  it("jumps to the last result on End and the first on Home", async () => {
    render(<CommandPalette groups={GROUPS} />);
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "{End}");
    expect(screen.getByRole("option", { name: /Width 767/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.type(field, "{Home}");
    expect(screen.getByRole("option", { name: "Dev" })).toHaveAttribute("aria-selected", "true");
  });

  it("says when nothing matches as a status, with no empty listbox", async () => {
    render(<CommandPalette groups={GROUPS} />);
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("Nothing matches “zzz”");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute("aria-activedescendant");
  });
});

describe("Dialog, alert", () => {
  it("is an alertdialog named by its title and described by its text", () => {
    render(
      <Dialog
        alert
        title="Remove Example site?"
        text="Its folder goes to the Trash."
        actions={<button>Cancel</button>}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Remove Example site?" });
    expect(dialog).toHaveAccessibleDescription("Its folder goes to the Trash.");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("marks its first action, the safe one, to take focus first", () => {
    render(
      <Dialog
        alert
        title="Remove Example site?"
        actions={
          <>
            <button type="button">Cancel</button>
            <button type="button">Remove</button>
          </>
        }
      />,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveAttribute("data-autofocus");
    expect(screen.getByRole("button", { name: "Remove" })).not.toHaveAttribute("data-autofocus");
  });

  it("keeps the caller's own choice of what takes focus first", () => {
    render(
      <Dialog
        alert
        title="Discard changes?"
        actions={
          <>
            <button type="button">Discard</button>
            <button type="button" data-autofocus>
              Keep editing
            </button>
          </>
        }
      />,
    );
    expect(screen.getByRole("button", { name: "Discard" })).not.toHaveAttribute("data-autofocus");
  });

  it("inside a Modal, opens with focus on Cancel and stays open on a click outside", async () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose}>
        <Dialog
          alert
          title="Remove Example site?"
          actions={
            <>
              <button type="button">Cancel</button>
              <button type="button">Remove</button>
            </>
          }
        />
      </Modal>,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await press(document.querySelector(".w-scrim") as Element);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("marks nothing when it isn't an alert", () => {
    render(<Dialog title="Rename" actions={<button type="button">Cancel</button>} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).not.toHaveAttribute("data-autofocus");
  });
});

describe("Notice, announced by tone", () => {
  it("announces an error at once (alert, assertive) and the rest politely (status)", () => {
    const { rerender } = render(<Notice tone="err" title="Push didn't go through" />);
    expect(screen.getByRole("alert")).toHaveAttribute("aria-live", "assertive");
    for (const tone of ["ok", "info", "warn"] as const) {
      rerender(<Notice tone={tone} title="Pushed" />);
      const note = screen.getByRole("status");
      expect(note).toHaveAttribute("aria-live", "polite");
      expect(note).toHaveAttribute("aria-atomic", "true");
    }
  });
});

describe("WithTooltip, as Base UI's", () => {
  function Toolbar() {
    return (
      <>
        <WithTooltip text="Reload" keys={["⌘", "R"]}>
          <button type="button">R</button>
        </WithTooltip>
        <WithTooltip text="All widths">
          <button type="button">W</button>
        </WithTooltip>
      </>
    );
  }

  it("shows after the pointer rests for 500 ms", async () => {
    const user = clock();
    render(<Toolbar />);
    await user.hover(screen.getByRole("button", { name: "R" }));
    act(() => vi.advanceTimersByTime(400));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Reload");
  });

  it("shows a neighbour's at once when the pointer moves on within 300 ms", async () => {
    const user = clock();
    render(<Toolbar />);
    await user.hover(screen.getByRole("button", { name: "R" }));
    act(() => vi.advanceTimersByTime(500));
    await user.unhover(screen.getByRole("button", { name: "R" }));
    await user.hover(screen.getByRole("button", { name: "W" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("All widths");
    expect(screen.getByRole("tooltip")).toHaveClass("now");
  });

  it("waits again once the pointer has been away longer than 300 ms", async () => {
    const user = clock();
    render(<Toolbar />);
    await user.hover(screen.getByRole("button", { name: "R" }));
    act(() => vi.advanceTimersByTime(500));
    await user.unhover(screen.getByRole("button", { name: "R" }));
    act(() => vi.advanceTimersByTime(400));
    await user.hover(screen.getByRole("button", { name: "W" }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("shows at once on keyboard focus, but not when a press focuses the control", async () => {
    render(<Toolbar />);
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Reload");
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("All widths");
    await userEvent.tab();
    await press(screen.getByRole("button", { name: "R" }));
    expect(screen.getByRole("button", { name: "R" })).toHaveFocus();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("hides on Escape, and that Escape goes no further", async () => {
    const onKeyDown = vi.fn();
    render(
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- listening for the Escape under test
      <div onKeyDown={(e) => onKeyDown(e.key)}>
        <Toolbar />
      </div>,
    );
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(onKeyDown).not.toHaveBeenCalledWith("Escape");
    // With nothing showing, the next Escape reaches the dialog or menu underneath.
    await userEvent.keyboard("{Escape}");
    expect(onKeyDown).toHaveBeenCalledWith("Escape");
  });

  it("describes its control while it shows (aria-describedby)", async () => {
    render(<Toolbar />);
    const reload = screen.getByRole("button", { name: "R" });
    expect(reload).not.toHaveAttribute("aria-describedby");
    await userEvent.tab();
    expect(reload).toHaveAccessibleDescription("Reload");
    await userEvent.tab();
    expect(reload).not.toHaveAttribute("aria-describedby");
  });
});
