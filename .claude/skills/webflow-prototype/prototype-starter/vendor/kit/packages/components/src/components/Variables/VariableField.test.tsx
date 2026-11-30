import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { VariableField, type Variable } from "./VariableField";

const VARS: Variable[] = [
  { name: "brand/blue", type: "color", value: "#007AFF", group: "Brand" },
  { name: "text/primary", type: "color", value: "#F4F4F5", group: "Text" },
  { name: "space/md", type: "size", value: "16px", group: "Spacing" },
];

function Field({ onBind }: { onBind?: (name: string | null) => void }) {
  const [value, setValue] = useState("#FF0000");
  const [bound, setBound] = useState<string | null>(null);
  return (
    <VariableField
      label="Text colour"
      type="color"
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

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("VariableField", () => {
  it("offers only variables of its type, grouped, and binds the one picked", async () => {
    const onBind = vi.fn();
    render(<Field onBind={onBind} />);
    await userEvent.click(screen.getByRole("button", { name: "Bind Text colour to a variable" }));
    expect(screen.getByRole("menu", { name: "Variables for Text colour" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitemradio", { name: /space\/md/ })).not.toBeInTheDocument();
    expect(screen.getByText("Brand")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Find a variable" }), "blue");
    await press(screen.getByRole("menuitemradio", { name: /brand\/blue/ }));
    expect(onBind).toHaveBeenCalledWith("brand/blue");
    expect(screen.getByRole("button", { name: /bound to brand\/blue, #007AFF/ })).toBeInTheDocument();
  });

  it("detaches from the picker and keeps the variable's value, so nothing jumps", async () => {
    render(<Field />);
    await userEvent.click(screen.getByRole("button", { name: "Bind Text colour to a variable" }));
    await press(screen.getByRole("menuitemradio", { name: /text\/primary/ }));
    await press(screen.getByRole("button", { name: /Text colour is bound to text\/primary/ }));
    expect(screen.getByRole("menuitemradio", { name: /text\/primary/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await press(screen.getByRole("menuitem", { name: /Detach variable/ }));
    expect(screen.getByRole("textbox", { name: "Text colour" })).toHaveValue("#F4F4F5");
  });

  it("moves from the search field into the list with the arrows, and only the menu moves inside it", async () => {
    render(<Field />);
    await press(screen.getByRole("button", { name: "Bind Text colour to a variable" }));
    const search = screen.getByRole("textbox", { name: "Find a variable" });
    expect(search).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: /brand\/blue/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: /text\/primary/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitemradio", { name: /brand\/blue/ })).toHaveFocus();
  });

  it("shows the bigger editor's button with a real press, and it opens the editor", async () => {
    render(
      <VariableField
        label="Gap"
        type="size"
        value="16px"
        bound={null}
        variables={VARS}
        onValueChange={() => {}}
      />,
    );
    const expand = screen.getByRole("button", { name: "Edit Gap in a bigger field" });
    expect(expand).toHaveClass("w-ib", "xs", "reveal");
    await press(expand);
    expect(expand).toHaveAttribute("aria-expanded", "true");
  });

  it("offers every type the property accepts, previews the row under the pointer, and resets on leave", async () => {
    const onPreview = vi.fn();
    render(
      <VariableField
        label="Width"
        type="size"
        accepts={["size", "percentage"]}
        value="10px"
        bound={null}
        variables={[...VARS, { name: "full", type: "percentage", value: "100%" }]}
        onPreview={onPreview}
      />,
    );
    await press(screen.getByRole("button", { name: "Bind Width to a variable" }));
    expect(screen.queryByRole("menuitemradio", { name: /brand\/blue/ })).not.toBeInTheDocument();
    const full = screen.getByRole("menuitemradio", { name: /full/ });
    await userEvent.hover(full);
    expect(onPreview).toHaveBeenLastCalledWith("full");
    await userEvent.unhover(full);
    await userEvent.hover(screen.getByRole("textbox", { name: "Find a variable" }));
    expect(onPreview).toHaveBeenLastCalledWith(null);
  });

  it("hides a variable from suggestions with the eye; a search still finds it under Hidden", async () => {
    function Hiding() {
      const [hidden, setHidden] = useState<string[]>([]);
      return (
        <VariableField
          label="Text colour"
          type="color"
          value="#000"
          bound={null}
          variables={VARS}
          hidden={hidden}
          onHiddenChange={(name, hide) =>
            setHidden((h) => (hide ? [...h, name] : h.filter((n) => n !== name)))
          }
        />
      );
    }
    render(<Hiding />);
    await press(screen.getByRole("button", { name: "Bind Text colour to a variable" }));
    await press(screen.getByRole("button", { name: "Hide brand/blue from suggestions" }));
    expect(screen.queryByRole("menuitemradio", { name: /brand\/blue/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Find a variable" }), "blue");
    expect(screen.getByRole("group", { name: "Hidden" })).toBeInTheDocument();
    await press(screen.getByRole("button", { name: "Show brand/blue in suggestions" }));
    await userEvent.clear(screen.getByRole("textbox", { name: "Find a variable" }));
    expect(screen.getByRole("menuitemradio", { name: /brand\/blue/ })).toBeInTheDocument();
  });
});
