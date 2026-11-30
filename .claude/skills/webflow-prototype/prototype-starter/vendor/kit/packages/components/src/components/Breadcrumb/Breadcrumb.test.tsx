import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Breadcrumb } from "./Breadcrumb";

const LONG = ["Webflow", "Designer", "Pages", "Blog", "Post template", "HTML Embed"];

describe("Breadcrumb", () => {
  it("is a list named by its label, holding the steps in order with icons between them, and no landmark", () => {
    render(
      <Breadcrumb label="Where it goes" items={["Webflow", "Site settings", "Custom code", "Head code"]} />,
    );
    expect(screen.queryByRole("navigation")).toBeNull();
    const list = screen.getByRole("list", { name: "Where it goes" });
    const steps = [...list.querySelectorAll("li:not(.sep)")].map((li) => li.textContent);
    expect(steps).toEqual(["Webflow", "Site settings", "Custom code", "Head code"]);
    expect(list.querySelectorAll("li.sep svg")).toHaveLength(3);
    expect(list.textContent).not.toMatch(/[›>→]/);
  });

  it("marks only the last step as the current place", () => {
    render(<Breadcrumb label="Where it goes" items={["Webflow", "Site settings", "Head code"]} />);
    expect(screen.getByText("Head code")).toHaveAttribute("aria-current", "location");
    expect(screen.getByText("Webflow")).not.toHaveAttribute("aria-current");
  });

  it("folds a long path's middle into one more button, keeping the first and last steps", () => {
    render(<Breadcrumb label="Where it goes" items={LONG} />);
    const list = screen.getByRole("list");
    const steps = [...list.querySelectorAll("li:not(.sep):not(.more)")].map((li) => li.textContent);
    expect(steps).toEqual(["Webflow", "Post template", "HTML Embed"]);
    const more = screen.getByRole("button", { name: "Show 3 more steps" });
    expect(more).toHaveAttribute("aria-haspopup", "menu");
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more.querySelector("svg")).toBeInTheDocument();
  });

  it("lists the hidden steps in a menu from the more button, and Escape gives focus back", async () => {
    render(<Breadcrumb label="Where it goes" items={LONG} />);
    const more = screen.getByRole("button", { name: "Show 3 more steps" });
    await userEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: "Hidden steps" });
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((m) => m.textContent),
    ).toEqual(["Designer", "Pages", "Blog"]);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(more).toHaveFocus();
  });

  it("opens the menu from the keyboard", async () => {
    render(<Breadcrumb label="Where it goes" items={LONG} max={5} />);
    expect(screen.getByRole("button", { name: "Show 2 more steps" })).toBeInTheDocument();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("menuitem", { name: "Designer" })).toHaveFocus();
  });
});
