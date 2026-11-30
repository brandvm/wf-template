import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Row, Stack } from "./Layout";

describe("Stack and Row", () => {
  it("space their children from the spacing scale", () => {
    render(
      <Stack gap={12} data-testid="stack">
        <Row gap={4} justify="between" wrap data-testid="row">
          <span>a</span>
          <span>b</span>
        </Row>
      </Stack>,
    );
    const stack = screen.getByTestId("stack").style;
    const row = screen.getByTestId("row").style;
    expect([stack.gap, stack.alignItems]).toEqual(["var(--w-s-12)", "stretch"]);
    expect([row.gap, row.justifyContent, row.alignItems]).toEqual([
      "var(--w-s-4)",
      "space-between",
      "center",
    ]);
    expect(screen.getByTestId("row")).toHaveClass("w-inline", "wrap");
  });

  it("allows no gap at all", () => {
    render(<Stack gap={0} data-testid="stack" />);
    expect(screen.getByTestId("stack").style.gap).toMatch(/^0(px)?$/);
  });
});
