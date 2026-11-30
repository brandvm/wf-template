import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountMenu, ClientTabs, LensSwitch, Rail } from "./Bar";

/** A stylesheet's rules, as [selector, declarations] pairs (comments dropped; no nesting in these files). */
function rules(file: string) {
  const css = readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
    ([, selector = "", body = ""]) => [selector.trim().replace(/\s+/g, " "), body] as const,
  );
}
/** One declaration's value in the rule for exactly `selector`: the last one, as the cascade takes it. */
function decl(file: string, selector: string, property: string) {
  const body = rules(file).find(([s]) => s === selector)?.[1] ?? "";
  return [...body.matchAll(new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`, "g"))].at(-1)?.[1]?.trim();
}
const BAR_CSS = "src/components/Bar/Bar.css";
const TOKENS = "src/styles/tokens.css";

const OPEN = [
  { id: "c1", name: "Example site", tone: "ok" as const },
  { id: "c2", name: "Site A", tone: "warn" as const },
];

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element, button: "left" | "middle" = "left") {
  const key = button === "left" ? "MouseLeft" : "MouseMiddle";
  await userEvent.setup().pointer([
    { keys: `[${key}>]`, target: el },
    { keys: `[/${key}]`, target: el },
  ]);
}

describe("ClientTabs", () => {
  const TABS = [...OPEN, { id: "c3", name: "Site C" }];
  /** Places the tabs side by side, 100 px each, as the browser would. */
  function layOut() {
    document.querySelectorAll<HTMLElement>(".w-tab").forEach((el, i) => {
      el.getBoundingClientRect = () => ({ left: i * 100, width: 100, top: 0, height: 28 }) as DOMRect;
    });
  }
  const tab = (name: string) => screen.getByRole("button", { name });

  it("shows each client's push dot and name, marks the one shown, and chooses with a real press", async () => {
    const onSelect = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onSelect={onSelect} />);
    expect(tab("Example site")).toHaveAttribute("aria-current", "page");
    expect(tab("Example site").closest(".w-tab")).toHaveClass("on");
    expect(tab("Site A").querySelector(".w-dot")).toHaveClass("warn");
    await press(tab("Site C"));
    expect(onSelect).toHaveBeenCalledWith("c3");
  });

  it("closes a tab from its close button, with a real press, without choosing it", async () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onSelect={onSelect} onClose={onClose} onReorder={vi.fn()} />);
    const close = screen.getByRole("button", { name: "Close Site A" });
    // Two buttons side by side, never one inside the other; Close is an IconButton row action, out of the Tab order.
    expect(close.closest(".w-tab-btn")).toBeNull();
    expect(close).toHaveClass("w-ib", "xs", "reveal", "x");
    expect(close).toHaveAttribute("tabindex", "-1");
    await press(close);
    expect(onClose).toHaveBeenCalledWith("c2");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("closes a tab on a middle-click, as a browser does", async () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onSelect={onSelect} onClose={onClose} />);
    await press(tab("Site C"), "middle");
    expect(onClose).toHaveBeenCalledWith("c3");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("doesn't capture the pointer on a plain press or on Close, so a press stays a click", async () => {
    const capture = vi.fn();
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onSelect={onSelect} onClose={onClose} onReorder={vi.fn()} />);
    layOut();
    document.querySelectorAll<HTMLElement>(".w-tab").forEach((el) => (el.setPointerCapture = capture));
    await press(tab("Site A"));
    expect(onSelect).toHaveBeenCalledWith("c2");
    // A press on Close that wanders a little is still a close, never a drag.
    const close = screen.getByRole("button", { name: "Close Site C" });
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: close, coords: { clientX: 290 } },
      { target: close, coords: { clientX: 300 } },
      { keys: "[/MouseLeft]", target: close, coords: { clientX: 300 } },
    ]);
    expect(capture).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith("c3");
  });

  it("reorders by dragging past a neighbour's middle, capturing only after 4 px, without choosing", async () => {
    const capture = vi.fn();
    const onReorder = vi.fn();
    const onSelect = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onReorder={onReorder} onSelect={onSelect} />);
    layOut();
    document.querySelectorAll<HTMLElement>(".w-tab").forEach((el) => (el.setPointerCapture = capture));
    const t = tab("Example site");
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: t, coords: { clientX: 50 } },
      { target: t, coords: { clientX: 53 } },
    ]);
    expect(capture).not.toHaveBeenCalled();
    await userEvent.pointer([
      { target: t, coords: { clientX: 120 } },
      { target: t, coords: { clientX: 160 } },
      { keys: "[/MouseLeft]", target: t, coords: { clientX: 160 } },
    ]);
    expect(capture).toHaveBeenCalled();
    expect(onReorder).toHaveBeenCalledWith(["c2", "c1", "c3"]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("moves a tab with Option-Shift and the arrows, and closes it with Delete", async () => {
    const onReorder = vi.fn();
    const onClose = vi.fn();
    render(<ClientTabs tabs={TABS} active="c1" onReorder={onReorder} onClose={onClose} />);
    tab("Site A").focus();
    await userEvent.keyboard("{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}");
    expect(onReorder).toHaveBeenLastCalledWith(["c1", "c3", "c2"]);
    await userEvent.keyboard("{Delete}");
    expect(onClose).toHaveBeenCalledWith("c2");
  });

  it("opens Home from +, after the strip, and shows no tab as current there", async () => {
    const onAdd = vi.fn();
    const { container } = render(<ClientTabs tabs={TABS} active={null} onAdd={onAdd} />);
    expect(screen.queryByRole("button", { current: "page" })).toBeNull();
    // "+" sits outside the strip, so it stays put when the strip scrolls.
    expect(container.querySelector(".w-tabstrip .w-tab-add")).toBeNull();
    await press(screen.getByRole("button", { name: "Open another client" }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("hides the separators either side of the open tab and of the hovered one, and nothing else", async () => {
    const FOUR = [...TABS, { id: "c4", name: "Northwind" }];
    render(<ClientTabs tabs={FOUR} active="c1" onAdd={vi.fn()} />);
    // Which separators show: before each tab after the first, and before "+".
    const shown = () =>
      [...document.querySelectorAll<HTMLElement>(".w-tab, .w-tab-add")]
        .slice(1)
        .map((el) => el.getAttribute("data-sep") !== "hidden");
    // At rest, Example site open: the one after it hides; BV|Site C, Site C|Northwind and Northwind|+ show.
    expect(shown()).toEqual([false, true, true, true]);
    // Hovering Site C hides both of its separators too.
    await userEvent.hover(screen.getByRole("button", { name: "Site C" }));
    expect(shown()).toEqual([false, false, false, true]);
    await userEvent.unhover(screen.getByRole("button", { name: "Site C" }));
    expect(shown()).toEqual([false, true, true, true]);
    // Hovering "+" hides the one before it.
    await userEvent.hover(screen.getByRole("button", { name: "Open another client" }));
    expect(shown()).toEqual([false, true, true, false]);
  });

  it("scrolls the strip sideways with the wheel", () => {
    render(<ClientTabs tabs={TABS} active="c1" />);
    const strip = screen.getByRole("group", { name: "Open clients" });
    strip.scrollLeft = 0;
    fireEvent.wheel(strip, { deltaY: 40 });
    expect(strip.scrollLeft).toBe(40);
  });

  it("sizes each tab to its name, from 96 to 200, on the grid, 32 tall and flush with the bar's foot", () => {
    // fit-content, rounded up to the 4 px grid (plain fit-content before it, for an engine without calc-size).
    expect(decl(BAR_CSS, ".w-tab", "width")).toBe("calc-size(fit-content, round(up, size, 4px))");
    expect(rules(BAR_CSS).find(([sel]) => sel === ".w-tab")?.[1]).toContain("width: fit-content;");
    expect(decl(BAR_CSS, ".w-tab", "min-width")).toBe("96px");
    expect(decl(BAR_CSS, ".w-tab", "max-width")).toBe("200px");
    // It still shrinks (to its 96 minimum) before the strip scrolls.
    expect(decl(BAR_CSS, ".w-tab", "flex")).toBe("0 1 auto");
    expect(decl(BAR_CSS, ".w-tab", "height")).toBe("var(--w-tab-h)");
    expect(decl(BAR_CSS, ".w-tabstrip", "align-items")).toBe("flex-end");
    expect(decl(TOKENS, ":root", "--w-tab-h")).toBe("32px");
    // The open tab's shape is exactly the tab's box.
    expect(decl(BAR_CSS, ".w-tab-shape", "top")).toBe("calc(100% - var(--w-tab-h))");
  });

  it("keeps Close's room at a tab's end always, so hovering, focusing or opening it never resizes it", async () => {
    // Close's room: its 4 px inset, its 20 and 4 clear, on every tab that has Close, in every state.
    expect(decl(BAR_CSS, ".w-tab:has(> .x) > .w-tab-btn", "padding-right")).toBe(
      "calc(var(--w-gap-ctl) + 20px + var(--w-gap-ctl))",
    );
    expect(decl(BAR_CSS, ".w-tab > .x", "right")).toBe("var(--w-gap-ctl)");
    // No state rule touches anything that sizes a tab.
    const states = rules(BAR_CSS).filter(([sel]) =>
      /\.w-tab(?![-\w])[^,]*(:hover|:focus|\.on|\.is-hover|\.dragging)/.test(sel),
    );
    expect(states.length).toBeGreaterThan(0);
    for (const [, body] of states)
      expect(body).not.toMatch(
        /(^|[;\s])(width|min-width|max-width|padding[\w-]*|margin[\w-]*|font[\w-]*|gap):/,
      );
    // Close's tile is clear until the pointer is on Close itself: no fill of its own in the tab.
    expect(
      rules(BAR_CSS).filter(([sel]) => sel.includes("> .x") && !sel.includes(".w-tab-btn")),
    ).toHaveLength(1);
    expect(decl(BAR_CSS, ".w-tab > .x", "background")).toBeUndefined();
    expect(decl(TOKENS, ":root", "--w-tab-hover")).toBe("rgb(255 255 255 / 0.04)");
    // And Close is in the tab before the pointer comes, so nothing is added on hover.
    render(<ClientTabs tabs={TABS} active="c1" onClose={vi.fn()} />);
    const t = tab("Site A").closest(".w-tab") as HTMLElement;
    const before = t.outerHTML;
    await userEvent.hover(tab("Site A"));
    expect(t.querySelector(".x")).not.toBeNull();
    expect(t.className).toBe("w-tab");
    await userEvent.unhover(tab("Site A"));
    expect(t.outerHTML).toBe(before);
  });

  it("puts + 12 after the logo menu when no tab is open, as it is 12 after the last tab", () => {
    const { container, rerender } = render(<ClientTabs tabs={[]} active={null} onAdd={vi.fn()} />);
    expect(container.firstElementChild).toHaveClass("w-client-tabs", "empty");
    expect(decl(BAR_CSS, ".w-client-tabs.empty", "margin-left")).toBe("var(--w-tab-inset)");
    expect(decl(BAR_CSS, ".w-client-tabs.empty > .w-tabstrip-wrap", "display")).toBe("none");
    rerender(<ClientTabs tabs={TABS} active={null} onAdd={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("empty");
  });
});

describe("ClientTabs: the open tab's shape and the chevrons", () => {
  const NINE = [
    "Example site",
    "Site A",
    "Site C",
    "Site B",
    "Atlas Goods",
    "Site D",
    "Juniper",
    "Site E",
    "Northwind",
  ].map((name, i) => ({ id: `c${i + 1}`, name }));
  const THREE = NINE.slice(0, 3);

  /**
   * Lays the strip out as the browser would: 32 tall (the title bar's content box), `width` wide, a flare's 8 px
   * inside each end, and each tab 100 px wide and 32 tall by its place in the strip right now, moved by the strip's
   * scroll.
   */
  function layOut(width = 400) {
    const isStrip = (el: Element) => el.classList.contains("w-tabstrip");
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const strip = this.closest<HTMLElement>(".w-tabstrip");
      if (this.classList.contains("w-tab") && strip) {
        const i = [...strip.querySelectorAll(".w-tab")].indexOf(this);
        const left = 8 + i * 100 - strip.scrollLeft;
        return { left, right: left + 100, width: 100, top: 6, bottom: 38, height: 32 } as DOMRect;
      }
      const w = isStrip(this) ? width : 0;
      return { left: 0, right: w, width: w, top: 6, bottom: 38, height: 32 } as DOMRect;
    });
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
      return isStrip(this) ? 32 : 0;
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return isStrip(this) ? width : 0;
    });
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(function (this: Element) {
      return isStrip(this) ? 16 + 100 * this.querySelectorAll(".w-tab").length : 0;
    });
  }
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** The tabs as an app holds them: choosing, closing and reordering change what it shows. */
  function Tabs({ start = THREE, first = "c1" }: { start?: typeof THREE; first?: string }) {
    const [tabs, setTabs] = useState(start);
    const [active, setActive] = useState<string | null>(first);
    return (
      <ClientTabs
        tabs={tabs}
        active={active}
        onSelect={setActive}
        onClose={(id) => setTabs(tabs.filter((t) => t.id !== id))}
        onReorder={(ids) => setTabs(ids.flatMap((id) => tabs.filter((t) => t.id === id)))}
        onAdd={() => setActive(null)}
      />
    );
  }
  const shape = () => document.querySelector<HTMLElement>(".w-tab-shape");
  const tab = (name: string) => screen.getByRole("button", { name });
  const strip = () => screen.getByRole("group", { name: "Open clients" });

  it("gives ‹ a hairline in the middle of its 12 px gap after the logo menu", () => {
    expect(decl(BAR_CSS, ".w-tab-more.start", "padding-left")).toBe("var(--w-tab-flare)");
    expect(decl(BAR_CSS, ".w-client-tabs", "margin-left")).toBe(
      "calc(var(--w-tab-inset) - var(--w-tab-flare))",
    );
    expect(decl(BAR_CSS, ".w-tab-more.start::before", "left")).toBe(
      "calc(var(--w-tab-inset) / 2 - (var(--w-tab-inset) - var(--w-tab-flare)) - 0.5px)",
    );
    expect(decl(BAR_CSS, ".w-tab-more.start::before", "background")).toBe("var(--w-sep)");
  });

  it("draws the open tab as one shape behind the tabs, with a flare each side, and no fill on the tab itself", () => {
    layOut();
    const { container } = render(<Tabs />);
    expect(container.firstElementChild).toHaveClass("w-client-tabs", "open");
    const s = shape();
    expect(s).toHaveAttribute("aria-hidden", "true");
    // Under Example site, after the strip's 8 px of flare room; 100 wide with 8 px top corners.
    expect(s?.style.transform).toBe("translateX(8px)");
    expect(s?.style.width).toBe("100px");
    expect(s?.style.borderTopLeftRadius).toBe("8px");
    expect(s?.querySelectorAll("svg.fl")).toHaveLength(2);
    // Drawn after the tabs, so the first tab is still the first child (its separator stays hidden).
    expect(tab("Example site").closest(".w-tab")).toBe(strip().firstElementChild);
    // The shape is in the strip, so it scrolls with the tabs.
    expect(s?.parentElement).toBe(strip());
  });

  it("slides the shape to the tab you choose with a real press, without moving the tabs", async () => {
    layOut();
    render(<Tabs />);
    const before = [...strip().querySelectorAll(".w-tab")].map((t) => t.getBoundingClientRect().left);
    await press(tab("Site C"));
    expect(tab("Site C")).toHaveAttribute("aria-current", "page");
    expect(shape()?.style.transform).toBe("translateX(208px)");
    expect(shape()).toHaveAttribute("data-motion", "slide");
    expect([...strip().querySelectorAll(".w-tab")].map((t) => t.getBoundingClientRect().left)).toEqual(
      before,
    );
  });

  it("moves the shape at once, never sliding, with reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
    layOut();
    render(<Tabs />);
    await press(tab("Site A"));
    expect(shape()?.style.transform).toBe("translateX(108px)");
    expect(shape()).toHaveAttribute("data-motion", "none");
  });

  it("goes away on Home, and comes back without sliding", async () => {
    layOut();
    const { container } = render(<Tabs />);
    await press(screen.getByRole("button", { name: "Open another client" }));
    expect(shape()).toBeNull();
    expect(container.firstElementChild).not.toHaveClass("open");
    await press(tab("Site C"));
    expect(shape()?.style.transform).toBe("translateX(208px)");
    expect(shape()).toHaveAttribute("data-motion", "none");
  });

  it("shows chevrons only while tabs are out of view, and a real press scrolls by about a tab", async () => {
    layOut(400);
    const { unmount } = render(<Tabs />);
    // Three tabs fit in 400 px: no chevrons.
    expect(screen.queryByRole("button", { name: /Scroll to/ })).toBeNull();
    unmount();

    layOut(300);
    render(<Tabs start={NINE} />);
    // At the start: only › , at the end with tabs out of view.
    expect(screen.queryByRole("button", { name: "Scroll to earlier tabs" })).toBeNull();
    const later = screen.getByRole("button", { name: "Scroll to later tabs" });
    // Site B (308–408) is the first tab more than half out of view: it comes fully in, in 200 ms.
    await press(later);
    await waitFor(() => expect(strip().scrollLeft).toBe(108));
    expect(screen.getByRole("button", { name: "Scroll to earlier tabs" })).toBeInTheDocument();
    // ‹ goes back: Example site, more than half hidden, comes fully into view.
    await press(screen.getByRole("button", { name: "Scroll to earlier tabs" }));
    await waitFor(() => expect(strip().scrollLeft).toBe(8));
    // Scrolled to the end, › goes away.
    fireEvent.wheel(strip(), { deltaY: 1000 });
    fireEvent.scroll(strip());
    expect(screen.queryByRole("button", { name: "Scroll to later tabs" })).toBeNull();
  });

  it("keeps the shape under the open tab while the strip scrolls", () => {
    layOut(300);
    render(<Tabs start={NINE} />);
    const at = shape()?.style.transform;
    fireEvent.wheel(strip(), { deltaY: 200 });
    fireEvent.scroll(strip());
    expect(strip().scrollLeft).toBe(200);
    // In the scrolled content, like the tabs, so the same place in it.
    expect(shape()?.style.transform).toBe(at);
  });

  it("still hides the separators either side of the open tab and of the hovered one", async () => {
    layOut();
    render(<Tabs start={[...THREE, { id: "c4", name: "Northwind" }]} />);
    const shown = () =>
      [...document.querySelectorAll<HTMLElement>(".w-tab, .w-tab-add")]
        .slice(1)
        .map((el) => el.getAttribute("data-sep") !== "hidden");
    expect(shown()).toEqual([false, true, true, true]);
    await userEvent.hover(tab("Site C"));
    expect(shown()).toEqual([false, false, false, true]);
    await userEvent.unhover(tab("Site C"));
    await press(tab("Northwind"));
    expect(shown()).toEqual([true, true, false, false]);
  });

  it("still reorders by dragging, capturing only after 4 px, and the shape follows the open tab at once", async () => {
    layOut();
    const capture = vi.fn();
    render(<Tabs />);
    document.querySelectorAll<HTMLElement>(".w-tab").forEach((el) => (el.setPointerCapture = capture));
    const t = tab("Example site");
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: t, coords: { clientX: 58 } },
      { target: t, coords: { clientX: 61 } },
    ]);
    expect(capture).not.toHaveBeenCalled();
    await userEvent.pointer([
      { target: t, coords: { clientX: 140 } },
      { target: t, coords: { clientX: 170 } },
      { keys: "[/MouseLeft]", target: t, coords: { clientX: 170 } },
    ]);
    expect(capture).toHaveBeenCalled();
    expect([...strip().querySelectorAll(".w-tab-btn")].map((b) => b.textContent)).toEqual([
      "Site A",
      "Example site",
      "Site C",
    ]);
    expect(tab("Example site")).toHaveAttribute("aria-current", "page");
    expect(shape()?.style.transform).toBe("translateX(108px)");
    expect(shape()).toHaveAttribute("data-motion", "none");
  });

  it("still closes from Close and a middle-click, and moves and closes with the keys", async () => {
    layOut();
    render(<Tabs start={[...THREE, { id: "c4", name: "Northwind" }]} />);
    await press(screen.getByRole("button", { name: "Close Site A" }));
    expect(screen.queryByRole("button", { name: "Site A" })).toBeNull();
    await press(tab("Northwind"), "middle");
    expect(screen.queryByRole("button", { name: "Northwind" })).toBeNull();
    // Closing a tab before the open one moves the shape with it, at once.
    expect(shape()?.style.transform).toBe("translateX(8px)");
    tab("Example site").focus();
    await userEvent.keyboard("{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}");
    expect([...strip().querySelectorAll(".w-tab-btn")].map((b) => b.textContent)).toEqual([
      "Site C",
      "Example site",
    ]);
    expect(shape()?.style.transform).toBe("translateX(108px)");
    await userEvent.keyboard("{Delete}");
    expect(screen.queryByRole("button", { name: "Example site" })).toBeNull();
  });
});

describe("LensSwitch", () => {
  const LENSES = [
    { value: "site", label: "Site", icon: "monitor" as const },
    { value: "code", label: "Code", icon: "code" as const },
    { value: "webflow", label: "Webflow", icon: "globe" as const },
    { value: "figma", label: "Figma", icon: "frame" as const },
  ];

  it("labels each lens and reports the one chosen", async () => {
    const onValueChange = vi.fn();
    render(<LensSwitch lenses={LENSES} value="site" onValueChange={onValueChange} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "Site",
      "Code",
      "Webflow",
      "Figma",
    ]);
    await press(screen.getByRole("tab", { name: "Webflow" }));
    expect(onValueChange).toHaveBeenCalledWith("webflow");
  });

  it("keeps one tray width whichever lens is chosen with a real press: the active lens is the widest's width", async () => {
    // The segments as the toolbar draws them: 24 tall, a 2 px inset and gap, 12 of padding and 6 before the label on
    // the active one, 14 px icons, and labels 7 px a letter ("Webflow" the widest).
    const style = document.createElement("style");
    style.textContent = `.w-seg { padding: 2px; column-gap: 2px; }
      .w-seg > button.on { padding-left: 12px; }
      .w-seg > button.on > .tx { margin-left: 6px; }`;
    document.head.append(style);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const size = this.matches(".w-seg > button") ? [40, 24] : this.matches("svg") ? [14, 14] : [0, 0];
      return { width: size[0], height: size[1], left: 0, top: 0 } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("tx") ? (this.textContent?.length ?? 0) * 7 : 0;
    });
    function Lenses() {
      const [lens, setLens] = useState("site");
      return <LensSwitch lenses={LENSES} value={lens} onValueChange={setLens} />;
    }
    const { container } = render(<Lenses />);
    const tray = container.querySelector<HTMLElement>(".w-lenses");
    const widths = () => screen.getAllByRole("tab").map((t) => t.style.width);
    // 2 + 3 × (24 + 2) + 96 + 2: "Webflow" active is 24 + 14 + 6 + 49 = 93, on the grid 96.
    expect(tray?.style.width).toBe("178px");
    expect(widths()).toEqual(["96px", "24px", "24px", "24px"]);
    for (const [name, i] of [
      ["Code", 1],
      ["Webflow", 2],
      ["Figma", 3],
      ["Site", 0],
    ] as const) {
      await press(screen.getByRole("tab", { name }));
      expect(screen.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
      expect(tray?.style.width).toBe("178px");
      expect(widths()).toEqual(LENSES.map((_, j) => (j === i ? "96px" : "24px")));
    }
    style.remove();
    vi.restoreAllMocks();
  });

  it("shows icons alone in a narrow window, still named", () => {
    render(<LensSwitch lenses={LENSES} value="site" iconsOnly />);
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveTextContent("");
  });
});

describe("Rail", () => {
  const ITEMS = [
    { id: "Pages", icon: "file" as const, label: "Pages" },
    { id: "Files", icon: "folder" as const, label: "Files" },
  ];

  it("shows a panel, and collapses the open one from its own icon", async () => {
    const onSelect = vi.fn();
    const onCollapse = vi.fn();
    const { rerender } = render(
      <Rail items={ITEMS} value="Files" open onSelect={onSelect} onCollapse={onCollapse} />,
    );
    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("aria-pressed", "true");
    await press(screen.getByRole("button", { name: "Pages" }));
    expect(onSelect).toHaveBeenCalledWith("Pages");
    await press(screen.getByRole("button", { name: "Files" }));
    expect(onCollapse).toHaveBeenCalledOnce();
    // Collapsed: no icon is on, and the panel's own icon opens it again.
    rerender(<Rail items={ITEMS} value="Files" open={false} onSelect={onSelect} onCollapse={onCollapse} />);
    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("aria-pressed", "false");
    await press(screen.getByRole("button", { name: "Files" }));
    expect(onSelect).toHaveBeenLastCalledWith("Files");
  });
});

describe("AccountMenu", () => {
  it("shows your GitHub login and your accounts", async () => {
    const onSelect = vi.fn();
    render(
      <AccountMenu
        name="Sam Lee"
        login="samlee"
        items={[{ id: "accounts", label: "Webflow accounts", icon: "webflow", note: "2" }]}
        onSelect={onSelect}
      />,
    );
    await press(screen.getByRole("button", { name: "You: samlee" }));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    // The GitHub mark and your login; screen readers hear the whole sentence.
    const heading = screen.getByText("samlee").closest(".grp");
    expect(heading).toHaveTextContent("Signed in to GitHub as samlee");
    expect(heading?.querySelector(".w-sr")).toHaveTextContent("Signed in to GitHub as");
    expect(screen.getByRole("menuitem", { name: /Webflow accounts/ }).querySelector("svg")).not.toBeNull();
    expect(screen.getByText("2")).toHaveClass("k");
    await press(screen.getByRole("menuitem", { name: /Webflow accounts/ }));
    expect(onSelect).toHaveBeenCalledWith("accounts");
  });
});
