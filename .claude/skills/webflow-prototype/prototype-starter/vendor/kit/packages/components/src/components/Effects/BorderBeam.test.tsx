import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../Button/Button";
import { BorderBeam } from "./BorderBeam";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("BorderBeam", () => {
  it("adds nothing for screen readers: the wrapped control is all there is", () => {
    const { container } = render(
      <BorderBeam>
        <Button variant="primary">Pushing…</Button>
      </BorderBeam>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Pushing…" })).toBeInTheDocument();
    const hidden = container.querySelector("[aria-hidden='true']");
    expect(hidden?.textContent).toBe("");
  });

  it("lets presses through to what it wraps", async () => {
    const onClick = vi.fn();
    render(
      <BorderBeam>
        <Button onClick={onClick}>Push 3</Button>
      </BorderBeam>,
    );
    await press(screen.getByRole("button", { name: "Push 3" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("runs while active and stops when switched off", () => {
    const { container, rerender } = render(
      <BorderBeam>
        <div>Prompt</div>
      </BorderBeam>,
    );
    const beam = container.firstElementChild as HTMLElement;
    expect(beam).toHaveAttribute("data-active");
    rerender(
      <BorderBeam active={false}>
        <div>Prompt</div>
      </BorderBeam>,
    );
    expect(beam).not.toHaveAttribute("data-active");
  });

  it("follows the wrapped element's corners, or the radius it's given", () => {
    const { container, rerender } = render(
      <BorderBeam>
        <div style={{ borderRadius: "12px" }}>Prompt</div>
      </BorderBeam>,
    );
    const beam = container.firstElementChild as HTMLElement;
    expect(beam.style.getPropertyValue("--w-beam-r")).toBe("12px");
    rerender(
      <BorderBeam radius={6}>
        <div style={{ borderRadius: "12px" }}>Prompt</div>
      </BorderBeam>,
    );
    expect(beam.style.getPropertyValue("--w-beam-r")).toBe("6px");
  });

  it("takes its variant, tone and lap time", () => {
    const { container } = render(
      <BorderBeam variant="line" tone="accent" duration={2400}>
        <div>Field</div>
      </BorderBeam>,
    );
    const beam = container.firstElementChild as HTMLElement;
    expect(beam).toHaveAttribute("data-variant", "line");
    expect(beam).toHaveAttribute("data-tone", "accent");
    expect(beam.style.getPropertyValue("--w-beam-dur")).toBe("2400ms");
  });
});
