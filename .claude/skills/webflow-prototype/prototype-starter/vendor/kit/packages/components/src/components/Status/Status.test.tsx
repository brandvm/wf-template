import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Kbd, Shortcut, keyLabel, keyParts } from "./Status";

describe("keys", () => {
  it("turns key symbols and key names into icons, and leaves letters as text", () => {
    expect(keyParts("⇧⌘O")).toEqual([
      { icon: "arrow-big-up", name: "Shift" },
      { icon: "command", name: "Command" },
      { text: "O" },
    ]);
    expect(keyParts("mod")).toEqual([{ icon: "command", name: "Command" }]);
    expect(keyParts("esc")).toEqual([{ text: "esc" }]);
    expect(keyLabel("⌘1 … ⌘9")).toBe("Command 1 … Command 9");
  });

  it("never renders a key symbol as a character, and is read as words", () => {
    const { container } = render(
      <>
        <Kbd keys={["mod", "shift", "F"]} />
        <Shortcut keys="⌥⌘C" />
      </>,
    );
    expect(container.textContent).toBe("F" + "C");
    expect(screen.getByRole("img", { name: "Command Shift F" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Option Command C" })).toBeInTheDocument();
    expect(container.querySelectorAll("svg")).toHaveLength(4);
  });
});
