import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Menu } from "../components/Overlays/Overlays";
import { DENSITIES, WeftlyProvider } from "./WeftlyProvider";

describe("WeftlyProvider density", () => {
  it("is Compact unless told otherwise, on its island and on the page", () => {
    const { container, unmount } = render(<WeftlyProvider>x</WeftlyProvider>);
    expect(container.firstElementChild).toHaveAttribute("data-density", "compact");
    expect(document.documentElement).toHaveAttribute("data-density", "compact");
    unmount();
    expect(document.documentElement).not.toHaveAttribute("data-density");
  });

  it("takes either level, and portalled menus follow it", () => {
    expect(DENSITIES).toEqual(["compact", "relaxed"]);
    const { container, rerender } = render(
      <WeftlyProvider density="relaxed">
        <Menu label="Things" items={[{ id: "a", label: "Alpha" }]} />
      </WeftlyProvider>,
    );
    expect(container.firstElementChild).toHaveAttribute("data-density", "relaxed");
    expect(screen.getByRole("menuitem", { name: "Alpha" }).closest("[data-density]")).not.toBeNull();
    for (const d of DENSITIES) {
      rerender(<WeftlyProvider density={d}>x</WeftlyProvider>);
      expect(document.documentElement).toHaveAttribute("data-density", d);
    }
  });

  it("is only tokens: Compact in :root, Relaxed a step roomier, and no other level", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");
    const at = css.indexOf('[data-density="relaxed"]');
    const relaxed = css.slice(at, css.indexOf("}", at));
    const root = css.slice(0, css.indexOf("[data-density"));
    expect(css.match(/\[data-density=/g)).toHaveLength(1);
    const want: Record<string, [string, string]> = {
      "--w-fs-sm": ["12px", "13px"],
      "--w-lh-sm": ["16px", "18px"],
      "--w-h-sm": ["24px", "28px"],
      "--w-h-md": ["28px", "32px"],
      "--w-h-row": ["28px", "32px"],
      "--w-toolbar": ["40px", "44px"],
      "--w-ctl-tool": ["28px", "32px"],
      "--w-pad-panel": ["8px", "12px"],
      "--w-rail": ["44px", "48px"],
      "--w-dh": ["0px", "4px"],
      "--w-dt": ["0px", "1px"],
    };
    for (const [token, [compact, roomy]] of Object.entries(want)) {
      expect(root).toContain(`${token}: ${compact}`);
      expect(relaxed).toContain(`${token}: ${roomy}`);
    }
    // The title bar and its controls are the same in both densities: the window buttons fix its height.
    expect(root).toContain("--w-titlebar: 38px");
    expect(root).toContain("--w-ctl-title: 28px");
    expect(relaxed).not.toContain("--w-titlebar");
    expect(relaxed).not.toContain("--w-ctl-title");
  });
});
