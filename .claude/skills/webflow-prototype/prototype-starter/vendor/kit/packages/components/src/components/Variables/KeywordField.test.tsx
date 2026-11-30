import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { KeywordField } from "./KeywordField";
import type { Variable } from "./VariableField";

const VARS: Variable[] = [
  { name: "layout/stack", type: "other", value: "flex", group: "Layout" },
  { name: "space/md", type: "size", value: "16px", group: "Spacing" },
];

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

function Display({ onBind }: { onBind?: (name: string | null) => void }) {
  const [value, setValue] = useState("block");
  const [bound, setBound] = useState<string | null>(null);
  return (
    <KeywordField
      label="display"
      options={["block", "flex", "grid", "none"]}
      value={value}
      onValueChange={setValue}
      bound={bound}
      onBind={(name) => {
        setBound(name);
        onBind?.(name);
      }}
      variables={VARS}
    />
  );
}

describe("KeywordField", () => {
  it("picks a keyword from its Select", async () => {
    render(<Display />);
    await press(screen.getByRole("button", { name: "display: block" }));
    await press(screen.getByRole("menuitemradio", { name: "grid" }));
    expect(screen.getByRole("button", { name: "display: grid" })).toBeInTheDocument();
  });

  it("binds only a variable holding one of its keywords, shows the purple chip, and unbinds keeping the value", async () => {
    const onBind = vi.fn();
    const { container } = render(<Display onBind={onBind} />);
    await press(screen.getByRole("button", { name: "Bind display to a variable" }));
    expect(screen.queryByRole("menuitemradio", { name: /space\/md/ })).not.toBeInTheDocument();
    await press(screen.getByRole("menuitemradio", { name: /layout\/stack/ }));
    expect(onBind).toHaveBeenLastCalledWith("layout/stack");
    expect(container.querySelector(".w-keyfield")).toHaveClass("bound");
    await press(screen.getByRole("button", { name: /display is bound to layout\/stack/ }));
    await press(screen.getByRole("menuitem", { name: /Detach variable/ }));
    expect(onBind).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("button", { name: "display: flex" })).toBeInTheDocument();
  });
});
