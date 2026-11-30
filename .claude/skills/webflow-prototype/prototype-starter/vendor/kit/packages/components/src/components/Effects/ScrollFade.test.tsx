import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ScrollFade } from "./ScrollFade";

/** jsdom lays nothing out: give the area a size, a content size and a scroll position, then let it measure. */
function layout(el: HTMLElement, { view, total, at }: { view: number; total: number; at: number }) {
  Object.defineProperty(el, "clientHeight", { configurable: true, value: view });
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: total });
  el.scrollTop = at;
  fireEvent.scroll(el);
}

const PAGES = ["Home", "About", "Pricing", "Blog", "Contact", "Careers"];

function Pages() {
  return (
    <ScrollFade label="Pages" data-testid="area" style={{ height: 100 }}>
      {PAGES.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </ScrollFade>
  );
}

describe("ScrollFade", () => {
  it("is no Tab stop and no region while everything fits", async () => {
    render(<Pages />);
    const area = screen.getByTestId("area");
    layout(area, { view: 100, total: 100, at: 0 });
    expect(area).not.toHaveAttribute("tabindex");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(area).toHaveAttribute("data-at-start");
    expect(area).toHaveAttribute("data-at-end");
    await userEvent.tab();
    expect(area).not.toHaveFocus();
  });

  it("becomes a named Tab stop when it overflows, so the keyboard can scroll it", async () => {
    render(<Pages />);
    const area = screen.getByTestId("area");
    layout(area, { view: 100, total: 400, at: 0 });
    expect(screen.getByRole("region", { name: "Pages" })).toBe(area);
    await userEvent.tab();
    expect(area).toHaveFocus();
  });

  it("fades only the edges with more beyond them", () => {
    render(<Pages />);
    const area = screen.getByTestId("area");
    layout(area, { view: 100, total: 400, at: 0 });
    expect(area).toHaveAttribute("data-at-start");
    expect(area).not.toHaveAttribute("data-at-end");
    layout(area, { view: 100, total: 400, at: 150 });
    expect(area).not.toHaveAttribute("data-at-start");
    expect(area).not.toHaveAttribute("data-at-end");
    layout(area, { view: 100, total: 400, at: 300 });
    expect(area).not.toHaveAttribute("data-at-start");
    expect(area).toHaveAttribute("data-at-end");
  });

  it("measures across with axis x, and still calls its own onScroll", () => {
    let scrolled = 0;
    render(
      <ScrollFade axis="x" size={16} data-testid="row" onScroll={() => scrolled++}>
        <p>Home · About · Pricing · Blog · Contact · Careers</p>
      </ScrollFade>,
    );
    const row = screen.getByTestId("row");
    Object.defineProperty(row, "clientWidth", { configurable: true, value: 120 });
    Object.defineProperty(row, "scrollWidth", { configurable: true, value: 360 });
    row.scrollLeft = 40;
    fireEvent.scroll(row);
    expect(row).toHaveAttribute("data-axis", "x");
    expect(row).not.toHaveAttribute("data-at-start");
    expect(row).toHaveAttribute("tabindex", "0");
    expect(row.style.getPropertyValue("--w-fade")).toBe("16px");
    expect(scrolled).toBe(1);
  });
});
