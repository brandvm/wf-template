import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SiteList, type SiteListItem } from "./SiteList";

const SITES: SiteListItem[] = [
  {
    id: "bb",
    name: "Bright Bakes",
    domain: "brightbakes.com",
    platform: { icon: "webflow", label: "Webflow" },
    next: { label: "Due 2 Dec", tone: "warn" },
    last: "Pushed 2 min ago",
  },
  { id: "ju", name: "Juniper", domain: "juniper.studio", platform: { icon: "astro", label: "Astro" } },
  { id: "sa", name: "Saltworks", domain: "saltworks.co", flag: "Shares port 3000", flagWhy: "With Juniper" },
];
const MENU = () => [
  { id: "open", label: "Open" },
  { id: "settings", label: "Settings", icon: "settings" as const },
];

describe("SiteList", () => {
  it("shows each site as one row with its columns, under a quiet heading row", () => {
    const { container } = render(<SiteList label="Sites" items={SITES} />);
    const list = screen.getByRole("list", { name: "Sites" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    const first = screen.getByRole("button", { name: /^Bright Bakes/ });
    expect(first).toHaveTextContent("brightbakes.com");
    expect(first).toHaveTextContent("Webflow");
    expect(first).toHaveTextContent("Due 2 Dec");
    expect(first.querySelector(".w-tag.warn")).not.toBeNull();
    expect(container.querySelector(".w-sites-head")).toHaveAttribute("aria-hidden", "true");
  });

  it("reads each row as one sentence", () => {
    render(<SiteList label="Sites" items={SITES} />);
    expect(
      screen.getByRole("button", {
        name: "Bright Bakes, brightbakes.com, Webflow, Due 2 Dec, Pushed 2 min ago",
      }),
    ).toBeInTheDocument();
  });

  it("opens a site on a click or Enter", async () => {
    const onOpen = vi.fn();
    render(<SiteList label="Sites" items={SITES} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: /^Juniper/ }));
    expect(onOpen).toHaveBeenLastCalledWith("ju");
    screen.getByRole("button", { name: /^Saltworks/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onOpen).toHaveBeenLastCalledWith("sa");
  });

  it("is one Tab stop; ↑ ↓ Home End move between sites", async () => {
    render(<SiteList label="Sites" items={SITES} />);
    await userEvent.tab();
    const rows = screen.getAllByRole("button").filter((b) => b.hasAttribute("data-site"));
    expect(rows[0]).toHaveFocus();
    expect(rows.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    await userEvent.keyboard("{ArrowDown}");
    expect(rows[1]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(rows[2]).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(rows[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(rows[0]).toHaveFocus();
  });

  it("opens a site's menu from ⋯ and passes on the choice", async () => {
    const onMenuSelect = vi.fn();
    render(<SiteList label="Sites" items={SITES} menu={MENU} onMenuSelect={onMenuSelect} />);
    const more = screen.getByRole("button", { name: "More for Juniper" });
    expect(more).toHaveAttribute("tabindex", "-1");
    await userEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(screen.getByRole("menuitem", { name: "Settings" }));
    expect(onMenuSelect).toHaveBeenCalledWith("ju", "settings");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens the menu on a right-click and from the keyboard (⇧F10)", async () => {
    render(<SiteList label="Sites" items={SITES} menu={MENU} />);
    fireEvent.contextMenu(screen.getByRole("button", { name: /^Bright Bakes/ }), {
      clientX: 40,
      clientY: 50,
    });
    expect(screen.getByRole("menu", { name: "Bright Bakes menu" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    screen.getByRole("button", { name: /^Juniper/ }).focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    expect(screen.getByRole("menu", { name: "Juniper menu" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /^Juniper/ })).toHaveFocus();
  });

  it("has no menu, and right-click is the browser's, without a menu prop", () => {
    render(<SiteList label="Sites" items={SITES} />);
    expect(screen.queryByRole("button", { name: /^More for/ })).toBeNull();
    const event = fireEvent.contextMenu(screen.getByRole("button", { name: /^Juniper/ }));
    expect(event).toBe(true);
  });

  it("shows a flag as an amber tag after the name", () => {
    render(<SiteList label="Sites" items={SITES} />);
    const tag = screen.getByText("Shares port 3000").closest(".w-tag");
    expect(tag).toHaveClass("warn");
    expect(screen.getByRole("button", { name: /^Saltworks/ })).toContainElement(tag as HTMLElement);
  });

  it("shows what it's given when there are no sites", () => {
    render(<SiteList label="Sites" items={[]} empty={<p>No sites yet</p>} />);
    expect(screen.getByText("No sites yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
