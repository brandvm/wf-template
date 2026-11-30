import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select } from "./Select";

const FRAMES = ["Home — 1440", "Home — 991", "Home — 767"] as const;

describe("Select", () => {
  it("shows the current choice and is closed at first", () => {
    render(<Select label="Frame" options={FRAMES} />);
    expect(screen.getByRole("button", { name: "Frame: Home — 1440" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens, picks with the keyboard and returns focus to the field", async () => {
    const onValueChange = vi.fn();
    render(<Select label="Frame" options={FRAMES} onValueChange={onValueChange} />);
    const field = screen.getByRole("button");
    field.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Home — 1440" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("Home — 991");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(field).toHaveFocus();
  });

  it("closes on Escape without changing the choice", async () => {
    const onValueChange = vi.fn();
    render(<Select label="Frame" options={FRAMES} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toHaveFocus();
  });

  it("is a chip with option objects: the chosen option's dot on the trigger, notes in the menu, actions after", async () => {
    const onValueChange = vi.fn();
    const onManage = vi.fn();
    render(
      <Select
        variant="chip"
        label="Environment"
        value="staging"
        onValueChange={onValueChange}
        options={[
          { value: "dev", label: "Dev", tone: "neutral", note: "Not running" },
          { value: "staging", label: "Staging", tone: "ok", note: "acme.webflow.io" },
        ]}
        actions={[{ label: "Manage environments", onSelect: onManage }]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Environment: Staging" });
    expect(trigger).toHaveClass("w-chip-menu");
    expect(trigger.querySelector(".w-dot.ok")).not.toBeNull();
    await press(trigger);
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(screen.getByRole("menuitemradio", { name: /Staging/ })).toHaveFocus();
    expect(screen.getByText("Not running")).toHaveClass("k");
    await press(screen.getByRole("menuitemradio", { name: /Dev/ }));
    expect(onValueChange).toHaveBeenCalledWith("dev");
    await press(trigger);
    await press(screen.getByRole("menuitem", { name: "Manage environments" }));
    expect(onManage).toHaveBeenCalled();
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("is quiet inline text in another control, with a status colour and an icon", async () => {
    render(
      <Select
        variant="inline"
        label="Permission mode"
        tone="warn"
        defaultValue="auto"
        options={[
          { value: "ask", label: "Ask", icon: "pencil" },
          { value: "auto", label: "Auto", icon: "play" },
        ]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Permission mode: Auto" });
    expect(trigger).toHaveClass("w-select-inline", "warn");
    await press(trigger);
    await press(screen.getByRole("menuitemradio", { name: /Ask/ }));
    expect(screen.getByRole("button", { name: "Permission mode: Ask" })).toHaveFocus();
  });

  it("shows a placeholder when nothing is chosen, and opens on ArrowUp too", async () => {
    render(
      <Select variant="chip" label="Account" value="" placeholder="Choose an account" options={["Agency"]} />,
    );
    const trigger = screen.getByRole("button", { name: "Account: Choose an account" });
    trigger.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menu", { name: "Account" })).toBeInTheDocument();
  });

  it("keeps a chip one width whichever option is chosen: every label sizes it, only the chosen one reads", () => {
    const options = [
      { value: "dev", label: "Dev" },
      { value: "staging", label: "Staging" },
      { value: "release", label: "Release" },
    ];
    render(<Select label="Environment" variant="chip" options={options} defaultValue="dev" />);
    const trigger = screen.getByRole("button", { name: "Environment: Dev" });
    const ghosts = [...trigger.querySelectorAll<HTMLElement>(".w-select-size > .ghost")];
    expect(ghosts.map((g) => g.dataset.l)).toEqual(["Dev", "Staging", "Release"]);
    expect(ghosts.every((g) => g.getAttribute("aria-hidden") === "true" && g.textContent === "")).toBe(true);
    expect(trigger.querySelector(".w-select-size > .cur")).toHaveTextContent("Dev");
  });

  it("lists more options in labelled sections, sized in too, and keeps room for its widest state", async () => {
    const onValueChange = vi.fn();
    render(
      <Select
        label="Environment"
        variant="chip"
        value="staging"
        onValueChange={onValueChange}
        options={[{ value: "staging", label: "Staging", trigger: "Staging · 3 behind" }]}
        sections={[
          { label: "Live · acme.com", options: [{ value: "r1", label: "1.2.0", trigger: "Live · 1.2.0" }] },
        ]}
        sizes={["Staging · 99+ behind"]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Environment: Staging · 3 behind" });
    expect([...trigger.querySelectorAll<HTMLElement>(".ghost")].map((g) => g.dataset.l)).toEqual([
      "Staging",
      "Staging · 3 behind",
      "1.2.0",
      "Live · 1.2.0",
      "Staging · 99+ behind",
    ]);
    await userEvent.click(trigger);
    expect(screen.getByText("Live · acme.com")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitemradio", { name: /^1\.2\.0/ }));
    expect(onValueChange).toHaveBeenCalledWith("r1");
  });

  it("leaves the field-style Select to fill its place, with no sizer", () => {
    render(<Select label="Font" options={["Inter", "Arial"]} />);
    expect(screen.getByRole("button", { name: "Font: Inter" }).querySelector(".w-select-size")).toBeNull();
  });
});

const FONTS = [
  { value: "arial", label: "Arial" },
  { value: "avenir", label: "Avenir" },
  { value: "barlow", label: "Barlow", disabled: true },
  { value: "bitter", label: "Bitter" },
  { value: "inter", label: "Inter" },
  { value: "inconsolata", label: "Inconsolata" },
  { value: "zilla", label: "Zilla", disabled: true },
];

describe("Select, as Base UI's", () => {
  afterEach(() => vi.restoreAllMocks());

  it("picks by type-ahead on the closed field, the same letter stepping on, without opening", async () => {
    const onValueChange = vi.fn();
    render(<Select label="Font" options={FONTS} onValueChange={onValueChange} />);
    screen.getByRole("button").focus();
    await userEvent.keyboard("a");
    expect(onValueChange).toHaveBeenLastCalledWith("avenir");
    await userEvent.keyboard("a");
    expect(onValueChange).toHaveBeenLastCalledWith("arial");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("searches by several letters typed together, and the search ends after a pause", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Select label="Font" options={FONTS} />);
    screen.getByRole("button").focus();
    await user.keyboard("inc");
    expect(screen.getByRole("button", { name: "Font: Inconsolata" })).toBeInTheDocument();
    vi.advanceTimersByTime(800);
    await user.keyboard("a");
    expect(screen.getByRole("button", { name: "Font: Arial" })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("passes over options that can't be chosen, typing or with the arrow keys", async () => {
    const onValueChange = vi.fn();
    render(<Select label="Font" options={FONTS} defaultValue="avenir" onValueChange={onValueChange} />);
    screen.getByRole("button").focus();
    await userEvent.keyboard("b");
    expect(onValueChange).toHaveBeenLastCalledWith("bitter");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Bitter" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitemradio", { name: "Avenir" })).toHaveFocus();
    expect(screen.getByRole("menuitemradio", { name: "Barlow" })).toBeDisabled();
  });

  it("goes to the first and last option that can be chosen with Home and End", async () => {
    render(<Select label="Font" options={FONTS} defaultValue="bitter" />);
    screen.getByRole("button").focus();
    await userEvent.keyboard("{ArrowDown}{End}");
    expect(screen.getByRole("menuitemradio", { name: "Inconsolata" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("menuitemradio", { name: "Arial" })).toHaveFocus();
  });

  it("moves focus by type-ahead in the open list without choosing, and Enter then picks", async () => {
    const onValueChange = vi.fn();
    render(<Select label="Font" options={FONTS} onValueChange={onValueChange} />);
    screen.getByRole("button").focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("in");
    expect(screen.getByRole("menuitemradio", { name: "Inter" })).toHaveFocus();
    await userEvent.keyboard("c");
    expect(screen.getByRole("menuitemradio", { name: "Inconsolata" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("inconsolata");
  });

  it("scrolls the chosen option into sight as it opens", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Select label="Font" options={FONTS} defaultValue="inter" />);
    await userEvent.click(screen.getByRole("button"));
    expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
    expect(scroll.mock.contexts[0]).toBe(screen.getByRole("menuitemradio", { name: "Inter" }));
  });

  it("opens above the field when there is no room under it, inside the window", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.getAttribute("role") === "menu" ? 200 : 26;
    });
    render(<Select label="Font" options={FONTS} />);
    const field = screen.getByRole("button");
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue({
      left: 20,
      right: 220,
      top: innerHeight - 40,
      bottom: innerHeight - 14,
      width: 200,
      height: 26,
    } as DOMRect);
    await userEvent.click(field);
    expect(screen.getByRole("menu")).toHaveStyle({ top: `${innerHeight - 40 - 200 - 4}px` });
    expect(screen.getByRole("menu")).toHaveClass("w-select-menu");
  });
});

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
