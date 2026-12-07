import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { isUsableShortcut, keysFromEvent, matchesShortcut, ShortcutSheet } from "./ShortcutSheet";
import type { ShortcutBindings, ShortcutDef } from "./types";

const SHORTCUTS: ShortcutDef[] = [
  { id: "palette", label: "Command palette", group: "General", defaultKeys: ["mod", "K"] },
  { id: "settings", label: "Settings", group: "General", defaultKeys: ["mod", ","] },
  { id: "find", label: "Find in files", group: "Code", defaultKeys: ["shift", "mod", "F"] },
  { id: "save", label: "Save", group: "Code", defaultKeys: ["mod", "S"] },
  { id: "widths", label: "All widths", group: "View", defaultKeys: null },
];

const press = (over: Partial<Parameters<typeof keysFromEvent>[0]>) => ({
  key: "a",
  code: "KeyA",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...over,
});

describe("shortcut helpers", () => {
  it("reads a key press as Kbd keys, in the Mac order, by physical key", () => {
    expect(keysFromEvent(press({ key: "ƒ", code: "KeyF", altKey: true, metaKey: true }))).toEqual([
      "alt",
      "mod",
      "F",
    ]);
    expect(keysFromEvent(press({ key: "ArrowUp", code: "ArrowUp", ctrlKey: true, shiftKey: true }))).toEqual([
      "ctrl",
      "shift",
      "up",
    ]);
    expect(keysFromEvent(press({ key: "!", code: "Digit1", shiftKey: true, metaKey: true }))).toEqual([
      "shift",
      "mod",
      "1",
    ]);
    expect(keysFromEvent(press({ key: "Meta", code: "MetaLeft", metaKey: true }))).toBeNull();
  });

  it("needs Command, Control or Option, or a function key", () => {
    expect(isUsableShortcut(["shift", "A"])).toBe(false);
    expect(isUsableShortcut(["A"])).toBe(false);
    expect(isUsableShortcut(["mod", "A"])).toBe(true);
    expect(isUsableShortcut(["F5"])).toBe(true);
  });

  it("matches a search by name, group or key", () => {
    const find = SHORTCUTS[2] as ShortcutDef;
    expect(matchesShortcut(find, find.defaultKeys, "find")).toBe(true);
    expect(matchesShortcut(find, find.defaultKeys, "code")).toBe(true);
    expect(matchesShortcut(find, find.defaultKeys, "cmd shift f")).toBe(true);
    expect(matchesShortcut(find, find.defaultKeys, "⇧⌘F")).toBe(true);
    expect(matchesShortcut(find, find.defaultKeys, "cmd k")).toBe(false);
    // A single letter only matches a key, not any name with that letter in it.
    expect(matchesShortcut(SHORTCUTS[0] as ShortcutDef, ["mod", "K"], "n")).toBe(false);
  });
});

function Sheet(props: {
  onBindingsChange?: (b: ShortcutBindings) => void;
  defaultBindings?: ShortcutBindings;
}) {
  return <ShortcutSheet shortcuts={SHORTCUTS} onClose={() => {}} {...props} />;
}

describe("ShortcutSheet", () => {
  it("lists every shortcut by group in a modal, starting in the search field", () => {
    render(<Sheet />);
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Find a shortcut" })).toHaveFocus();
    const code = screen.getByRole("region", { name: "Code" });
    expect(within(code).getAllByRole("listitem")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "Change the shortcut for Find in files, now Shift Command F" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Change the shortcut for All widths, now none" }),
    ).toHaveTextContent("None");
  });

  it("filters by name or key, and Escape clears the search before closing", async () => {
    const onClose = vi.fn();
    render(<ShortcutSheet shortcuts={SHORTCUTS} onClose={onClose} />);
    const search = screen.getByRole("textbox", { name: "Find a shortcut" });
    await userEvent.type(search, "cmd s");
    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.queryByText("Command palette")).not.toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, "zzz");
    expect(screen.getByText("No shortcuts match")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(search).toHaveValue("");
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("records new keys for a shortcut, and resets it", async () => {
    const onChange = vi.fn();
    render(<Sheet onBindingsChange={onChange} />);
    const save = screen.getByRole("button", { name: /shortcut for Save/ });
    await userEvent.click(save);
    expect(save).toHaveAccessibleName("Press the new keys for Save");
    expect(save).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Alt>}{Meta>}s{/Meta}{/Alt}");
    expect(onChange).toHaveBeenLastCalledWith({ save: ["alt", "mod", "S"] });
    expect(save).toHaveAccessibleName("Change the shortcut for Save, now Option Command S");

    await userEvent.click(screen.getByRole("button", { name: "Reset Save to Command S" }));
    expect(onChange).toHaveBeenLastCalledWith({});
    expect(screen.getByRole("button", { name: /shortcut for Save/ })).toHaveAccessibleName(
      "Change the shortcut for Save, now Command S",
    );
  });

  it("won't take keys without Command, Control or Option, and Escape keeps the old ones", async () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(<ShortcutSheet shortcuts={SHORTCUTS} onClose={onClose} onBindingsChange={onChange} />);
    const save = screen.getByRole("button", { name: /shortcut for Save/ });
    await userEvent.click(save);
    await userEvent.keyboard("q");
    expect(
      screen.getByText("Use Command, Control or Option with a key, or a function key."),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(save).toHaveAccessibleName("Change the shortcut for Save, now Command S");
  });

  it("removes a shortcut with Backspace", async () => {
    const onChange = vi.fn();
    render(<Sheet onBindingsChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /shortcut for Settings/ }));
    await userEvent.keyboard("{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith({ settings: null });
    expect(screen.getByRole("button", { name: /shortcut for Settings/ })).toHaveAccessibleName(
      "Change the shortcut for Settings, now none",
    );
  });

  it("shows a clash with another shortcut, and Replace moves the keys over", async () => {
    const onChange = vi.fn();
    render(<Sheet onBindingsChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /shortcut for All widths/ }));
    await userEvent.keyboard("{Meta>}k{/Meta}");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("is already used by “Command palette”");
    expect(within(alert).getByRole("img", { name: "Command K" })).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(within(alert).getByRole("button", { name: "Replace" }));
    expect(onChange).toHaveBeenLastCalledWith({ palette: null, widths: ["mod", "K"] });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("Cancel on a clash changes nothing", async () => {
    const onChange = vi.fn();
    render(<Sheet onBindingsChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /shortcut for Save/ }));
    await userEvent.keyboard("{Shift>}{Meta>}f{/Meta}{/Shift}");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("resets every shortcut at once, with controlled bindings", async () => {
    function Controlled() {
      const [b, setB] = useState<ShortcutBindings>({ save: ["alt", "S"], widths: ["mod", "3"] });
      return <ShortcutSheet shortcuts={SHORTCUTS} bindings={b} onBindingsChange={setB} onClose={() => {}} />;
    }
    render(<Controlled />);
    expect(screen.getByRole("button", { name: /shortcut for All widths/ })).toHaveAccessibleName(
      "Change the shortcut for All widths, now Command 3",
    );
    await userEvent.click(screen.getByRole("button", { name: "Reset all to default" }));
    expect(screen.getByRole("button", { name: /shortcut for All widths/ })).toHaveAccessibleName(
      "Change the shortcut for All widths, now none",
    );
    expect(screen.getByRole("button", { name: "Reset all to default" })).toBeDisabled();
  });

  it("is a Dialog; Escape while recording stays with the recorder, and closes the sheet otherwise", async () => {
    const onClose = vi.fn();
    render(<ShortcutSheet shortcuts={SHORTCUTS} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(dialog).toHaveClass("w-dialog", "w-wf-keys");
    expect(dialog).toHaveAccessibleDescription(/Click a shortcut, then press keys\..*Remove.*Keep/);
    const save = screen.getByRole("button", { name: /shortcut for Save/ });
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: save },
      { keys: "[/MouseLeft]", target: save },
    ]);
    expect(save).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(save).toHaveAttribute("aria-pressed", "false");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
