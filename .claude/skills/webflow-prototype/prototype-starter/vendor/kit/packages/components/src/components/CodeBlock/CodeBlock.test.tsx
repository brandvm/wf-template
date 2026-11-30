import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CodeBlock } from "./CodeBlock";

const NAV = `export const nav = [\n  { href: "/", label: "Home" },\n  { href: "/work", label: "Work" },\n];`;

describe("CodeBlock", () => {
  it("is a figure named by its file, with the code and its line numbers", () => {
    const { container } = render(<CodeBlock title="src/nav.ts" language="TypeScript" code={NAV} />);
    const block = screen.getByRole("figure", { name: "src/nav.ts" });
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(block).toHaveTextContent('{ href: "/work", label: "Work" },');
    expect([...container.querySelectorAll("pre i")].map((i) => i.textContent)).toEqual(["1", "2", "3", "4"]);
  });

  it("can leave the line numbers out, start at a line and mark lines", () => {
    const { container, rerender } = render(
      <CodeBlock language="TypeScript" code={NAV} lineNumbers={false} />,
    );
    expect(screen.getByRole("figure", { name: "TypeScript" })).toBeInTheDocument();
    expect(container.querySelectorAll("pre i")).toHaveLength(0);
    rerender(<CodeBlock title="src/nav.ts" code={NAV} startLine={12} highlight={[13]} />);
    expect(container.querySelector("pre i")).toHaveTextContent("12");
    expect(container.querySelector(".hl")).toHaveTextContent('{ href: "/", label: "Home" },');
  });

  it("copies the code, says so, and goes back after a moment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onCopy = vi.fn();
    render(<CodeBlock title="src/nav.ts" code={NAV} onCopy={onCopy} />);
    await press(screen.getByRole("button", { name: "Copy code" }));
    expect(onCopy).toHaveBeenCalledWith(NAV);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    act(() => {
      vi.advanceTimersByTime(1600);
    });
    expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("copies from the keyboard", async () => {
    const onCopy = vi.fn();
    render(<CodeBlock title="src/nav.ts" code={NAV} onCopy={onCopy} />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Copy code" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onCopy).toHaveBeenCalledOnce();
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
