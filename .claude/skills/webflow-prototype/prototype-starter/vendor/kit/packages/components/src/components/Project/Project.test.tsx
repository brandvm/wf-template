import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RouteList, type RouteItem } from "./Project";

const ROUTES: RouteItem[] = [
  { path: "/", file: "src/pages/index.astro", kind: "static" },
  { path: "/blog/[slug]", file: "src/pages/blog/[slug].astro", kind: "server" },
  { path: "/api/feed.json", file: "src/pages/api/feed.json.ts", kind: "endpoint" },
];

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("RouteList", () => {
  it("lists routes as a List: each with its file in the tooltip and its kind as a tag", () => {
    render(<RouteList label="Routes" routes={ROUTES} defaultValue="/" />);
    expect(screen.getByRole("listbox", { name: "Routes" })).toBeInTheDocument();
    const blog = screen.getByRole("option", { name: /blog/ });
    expect(blog).toHaveClass("w-row", "w-route");
    expect(blog).toHaveAttribute("title", "src/pages/blog/[slug].astro");
    expect(blog).toHaveTextContent("On request");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
  });

  it("picks a route with a real press, and the arrow keys move the selection", async () => {
    const onValueChange = vi.fn();
    render(<RouteList label="Routes" routes={ROUTES} onValueChange={onValueChange} />);
    await press(screen.getByRole("option", { name: /blog/ }));
    expect(onValueChange).toHaveBeenLastCalledWith("/blog/[slug]");
    await userEvent.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("/api/feed.json");
    expect(screen.getByRole("option", { name: /feed/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("/blog/[slug]");
  });
});
