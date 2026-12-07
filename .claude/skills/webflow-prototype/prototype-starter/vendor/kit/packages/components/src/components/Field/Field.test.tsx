import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chip, ClassChips } from "../Chips/Chips";
import { Field } from "./Field";

describe("Field", () => {
  it("takes typing", async () => {
    const onChange = vi.fn();
    render(<Field aria-label="Find a class" onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Find a class" }), "hero");
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it("ties its error to the input", () => {
    render(<Field aria-label="Token" defaultValue="figd_12" error="Figma didn't accept this token (403)." />);
    const input = screen.getByRole("textbox");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Figma didn't accept this token (403).");
  });

  it("ties its description to the input, after the error", () => {
    render(
      <Field
        aria-label="Token"
        description="Starts with figd_."
        error="Figma didn't accept this token (403)."
        aria-describedby="extra"
      />,
    );
    const input = screen.getByRole("textbox", { name: "Token" });
    const ids = input.getAttribute("aria-describedby")?.split(" ") ?? [];
    expect(ids).toHaveLength(3);
    expect(ids.map((id) => document.getElementById(id)?.textContent ?? id)).toEqual([
      "Figma didn't accept this token (403).",
      "Starts with figd_.",
      "extra",
    ]);
  });

  it("is valid and undescribed without an error, and keeps required on the input", () => {
    render(<Field aria-label="Name" required description="Shown on Home." />);
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toBeRequired();
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveAccessibleDescription("Shown on Home.");
  });

  it("is named by a label tied to its id", () => {
    render(
      <>
        <label htmlFor="site-name">Site name</label>
        <Field id="site-name" />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Site name" })).toBeInTheDocument();
  });

  it("keeps aria-invalid but no message when bare", () => {
    render(<Field aria-label="Width" bare error="Too wide" description="In px" />);
    const input = screen.getByRole("textbox", { name: "Width" });
    expect(input).toBeInvalid();
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByText("Too wide")).toBeNull();
  });

  it("comes in a small size for inspector rows, with a trailing control and a class for its outer box", () => {
    render(
      <Field
        aria-label="Value"
        size="sm"
        wrapClassName="value"
        trailing={<button type="button">Clear</button>}
      />,
    );
    const label = screen.getByRole("textbox", { name: "Value" }).closest("label");
    expect(label).toHaveClass("w-field", "sm");
    expect(label?.parentElement).toHaveClass("w-field-wrap", "value");
    expect(label?.lastElementChild).toHaveTextContent("Clear");
  });
});

describe("Chips", () => {
  it("names each remove button after its chip", async () => {
    const onRemove = vi.fn();
    render(<Chip onRemove={onRemove}>.button</Chip>);
    await userEvent.click(screen.getByRole("button", { name: "Remove .button" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("marks every class after the first as a combo", () => {
    const { container } = render(<ClassChips classes={["section_hero", "is-dark"]} />);
    expect([...container.querySelectorAll(".w-cls")].map((c) => c.className)).toEqual([
      "w-cls",
      "w-cls combo",
    ]);
  });
});
