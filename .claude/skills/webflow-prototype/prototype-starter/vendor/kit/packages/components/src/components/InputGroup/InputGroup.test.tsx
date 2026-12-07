import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { IconButton } from "../IconButton/IconButton";
import { InputGroup } from "./InputGroup";

describe("InputGroup", () => {
  it("is a named text field with its addons read as its description", () => {
    render(
      <InputGroup
        label="Staging address"
        prefix="https://"
        suffix=".webflow.io"
        defaultValue="acme-studio"
      />,
    );
    const field = screen.getByRole("textbox", { name: "Staging address" });
    expect(field).toHaveValue("acme-studio");
    expect(field).toHaveAccessibleDescription("https:// .webflow.io");
  });

  it("puts the caret in the field when an addon is pressed, and takes typing", async () => {
    const onChange = vi.fn();
    render(<InputGroup label="Staging address" suffix=".webflow.io" onChange={onChange} />);
    await press(screen.getByText(".webflow.io"));
    const field = screen.getByRole("textbox", { name: "Staging address" });
    expect(field).toHaveFocus();
    await userEvent.keyboard("acme");
    expect(field).toHaveValue("acme");
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it("holds inline buttons that work without taking the field's name", async () => {
    function Token() {
      const [shown, setShown] = useState(false);
      return (
        <InputGroup
          label="Webflow API token"
          type={shown ? "text" : "password"}
          defaultValue="wf_abc123"
          actions={
            <IconButton
              size="xs"
              icon={shown ? "eye-off" : "eye"}
              label="Show token"
              pressed={shown}
              onClick={() => setShown(!shown)}
            />
          }
        />
      );
    }
    const { container } = render(<Token />);
    const input = container.querySelector("input") as HTMLInputElement;
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAccessibleName("Webflow API token");
    await press(screen.getByRole("button", { name: "Show token" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Show token" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps its error in the description beside the addons", () => {
    render(
      <InputGroup label="Staging address" suffix=".webflow.io" error="Use letters, numbers and dashes" />,
    );
    const field = screen.getByRole("textbox", { name: "Staging address" });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Use letters, numbers and dashes .webflow.io");
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
