import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BoxModel } from "../Inspector/Inspector";
import { initials } from "../Surfaces/Surfaces";
import { KeyValues } from "../Inspector/Inspector";
import {
  Breakpoints,
  PageControls,
  CanvasChip,
  EnvironmentChip,
  SelectionMarks,
  cascade,
  environmentTone,
  splitAddress,
} from "./Canvas";

const ENVS = [
  { name: "Staging", note: "3 ahead of Live" },
  { name: "Live", note: "Production", production: true },
];

describe("PageControls", () => {
  it("goes back, forward and reloads, and opens Go to page from the address", async () => {
    const onBack = vi.fn();
    const onReload = vi.fn();
    const onOpenAddress = vi.fn();
    render(
      <PageControls
        host="example-site.webflow.io"
        path="/about"
        onBack={onBack}
        onReload={onReload}
        onOpenAddress={onOpenAddress}
      />,
    );
    expect(screen.getByRole("toolbar", { name: "Page" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Forward" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    const address = screen.getByRole("button", { name: "Go to page, now example-site.webflow.io/about" });
    // The full address is its tooltip.
    expect(address).toHaveAttribute("title", "example-site.webflow.io/about");
    await userEvent.click(address);
    expect([onBack, onReload, onOpenAddress].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it("shows a plain address without Go to page, and keeps the page's own name when it truncates", () => {
    const { container } = render(
      <PageControls
        label="Webflow"
        host="webflow.com"
        path="/design/example-site/pricing"
        url="https://webflow.com/x"
      />,
    );
    expect(screen.queryByRole("button", { name: /Go to page/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeDisabled();
    expect(container.querySelector(".w-addr")).toHaveAttribute("title", "https://webflow.com/x");
    // The start gives way first; the last part of the path stays whole.
    expect(container.querySelector(".tail")).toHaveTextContent("/pricing");
    expect(splitAddress("a.io", "/")).toEqual({ host: "a.io", path: "", tail: "/" });
    expect(splitAddress("a.io", "/blog/hello")).toEqual({ host: "a.io", path: "/blog", tail: "/hello" });
  });

  it("puts what the address belongs to as a chip at its start", () => {
    render(
      <PageControls
        host="example-site.webflow.io"
        chip={<EnvironmentChip environments={ENVS} environment="Staging" />}
      />,
    );
    const field = document.querySelector(".w-addr-field");
    expect(field?.firstElementChild).toHaveAccessibleName("Environment: Staging");
  });
});

describe("PageControls' ends", () => {
  it("opens the page in the browser from the address's end, and always leaves a gap to drag the window by", async () => {
    const onOpenExternal = vi.fn();
    const { container, rerender } = render(
      <PageControls host="example-site.webflow.io" path="/about" onOpenExternal={onOpenExternal} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open in your browser" }));
    expect(onOpenExternal).toHaveBeenCalledOnce();
    const gap = container.querySelector(".w-drag-gap");
    expect(gap).toBeEmptyDOMElement();
    expect(gap?.previousElementSibling).toHaveClass("w-addr-field");
    rerender(<PageControls host="webflow.com" noGap />);
    expect(container.querySelector(".w-drag-gap")).toBeNull();
    expect(screen.queryByRole("button", { name: "Open in your browser" })).toBeNull();
  });
});

describe("Breakpoints in a narrow window", () => {
  it("become one width menu, and the number can drop its unit", async () => {
    const onWidthChange = vi.fn();
    const { container, rerender } = render(<Breakpoints width={1440} onWidthChange={onWidthChange} asMenu />);
    expect(screen.queryByRole("button", { name: "Desktop 1440" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Width: 1440" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /479/ }));
    expect(onWidthChange).toHaveBeenCalledWith(479);
    rerender(<Breakpoints width={1000} hideUnit />);
    expect(container.querySelector(".w-width")).toHaveTextContent(/^1000$/);
  });
});

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("EnvironmentChip", () => {
  it("puts a release picker under Live: Live now, then the releases, the live one noted", async () => {
    const onEnvironmentChange = vi.fn();
    const onRelease = vi.fn();
    const envs = [
      { name: "Dev", note: "Not running", tone: "neutral" as const },
      { name: "Staging", note: "acme.webflow.io", chip: "Staging · 2 behind" },
      { name: "Live", note: "acme.com", production: true },
    ];
    const releases = {
      of: "Live",
      label: "Live · acme.com",
      list: [{ name: "1.2.0" }, { name: "1.1.0", note: "Live" }],
      value: null,
      onValueChange: onRelease,
    };
    const { rerender } = render(
      <EnvironmentChip
        environments={envs}
        environment="Staging"
        onEnvironmentChange={onEnvironmentChange}
        releases={releases}
      />,
    );
    await press(screen.getByRole("button", { name: "Environment: Staging · 2 behind" }));
    expect(screen.getAllByRole("menuitemradio").map((m) => m.textContent)).toEqual([
      "DevNot running",
      "Stagingacme.webflow.io",
      "Live nowacme.com",
      "1.2.0",
      "1.1.0Live",
    ]);
    await press(screen.getByRole("menuitemradio", { name: /^1\.1\.0/ }));
    expect(onRelease).toHaveBeenCalledWith("1.1.0");
    expect(onEnvironmentChange).not.toHaveBeenCalled();
    rerender(
      <EnvironmentChip
        environments={envs}
        environment="Live"
        onEnvironmentChange={onEnvironmentChange}
        releases={{ ...releases, value: "1.1.0" }}
      />,
    );
    await press(screen.getByRole("button", { name: "Environment: Live · 1.1.0" }));
    await press(screen.getByRole("menuitemradio", { name: /^Live now/ }));
    expect(onEnvironmentChange).toHaveBeenCalledWith("Live");
  });

  it("switches environment from its menu", async () => {
    const onEnvironmentChange = vi.fn();
    render(
      <EnvironmentChip environments={ENVS} environment="Staging" onEnvironmentChange={onEnvironmentChange} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Environment: Staging" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /^Live/ }));
    expect(onEnvironmentChange).toHaveBeenCalledWith("Live");
  });

  it("shows an environment's own state as its dot, on the chip and in the menu, with notes in the menu", async () => {
    render(
      <EnvironmentChip
        environments={[
          { name: "Dev", note: "Not running", tone: "neutral" },
          { name: "Staging", note: "acme.webflow.io" },
          { name: "Live", note: "No custom domain", production: true, tone: "neutral" },
          { name: "Release", note: "Failed", tone: "err" },
        ]}
        environment="Dev"
      />,
    );
    const chip = screen.getByRole("button", { name: "Environment: Dev" });
    expect(chip.querySelector(".w-dot")).toHaveClass("w-dot", { exact: true });
    await userEvent.click(chip);
    const items = screen.getAllByRole("menuitemradio");
    expect(items.map((m) => m.querySelector(".w-dot")?.className)).toEqual([
      "w-dot",
      "w-dot ok",
      "w-dot",
      "w-dot err",
    ]);
    expect(items[0]).toHaveTextContent("Not running");
  });

  it("keeps amber for production and green otherwise when no tone is given", () => {
    expect(environmentTone({ name: "Live", production: true })).toBe("warn");
    expect(environmentTone({ name: "Staging" })).toBe("ok");
    expect(environmentTone({ name: "Live", production: true, tone: "neutral" })).toBe("neutral");
    expect(environmentTone(undefined)).toBe("ok");
  });
});

describe("CanvasChip", () => {
  it("offers its options and actions, and says when nothing is chosen", async () => {
    const onValueChange = vi.fn();
    const manage = vi.fn();
    render(
      <CanvasChip
        label="Webflow account"
        icon="user"
        value=""
        placeholder="Choose an account"
        options={[
          { value: "a", label: "Agency" },
          { value: "b", label: "Site A" },
        ]}
        onValueChange={onValueChange}
        actions={[{ label: "Manage accounts", onSelect: manage }]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Webflow account: Choose an account" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Site A" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    await userEvent.click(screen.getByRole("button", { name: /Webflow account/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Manage accounts" }));
    expect(manage).toHaveBeenCalledOnce();
  });
});

describe("Breakpoints", () => {
  it("marks the breakpoint that matches the width and reports a new one", async () => {
    const onWidthChange = vi.fn();
    render(<Breakpoints width={1440} onWidthChange={onWidthChange} />);
    expect(screen.getByRole("button", { name: "Desktop 1440" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Mobile landscape 767" }));
    expect(onWidthChange).toHaveBeenCalledWith(767);
  });

  it("says what the width affects in short, with the long form in its tooltip and the width's name", () => {
    const { container, rerender } = render(<Breakpoints width={479} />);
    const scope = container.querySelector(".w-cascade");
    expect(scope).toHaveTextContent("≤ 479");
    expect(scope).toHaveAttribute("title", "Mobile portrait · 479 and below");
    expect(container.querySelector(".w-width")?.getAttribute("title")).toContain("Mobile portrait");
    expect(screen.getByLabelText(/479 px, Mobile portrait · 479 and below/)).toBeInTheDocument();
    rerender(<Breakpoints width={1440} />);
    expect(scope).toHaveTextContent("Base");
    // Your own wording: shown as it is, unless a short form comes with it.
    rerender(<Breakpoints width={800} describeWidth={() => "Tablet"} />);
    expect(scope).toHaveTextContent("Tablet");
    rerender(
      <Breakpoints
        width={800}
        describeWidth={() => "md · applies at 768 and up"}
        scopeWidth={() => "≥ 768"}
      />,
    );
    expect(scope).toHaveTextContent("≥ 768");
  });

  it("toggles Compare, and shows All widths and Compare only when they do something", async () => {
    const onCompareChange = vi.fn();
    const { rerender } = render(<Breakpoints width={1440} />);
    expect(screen.queryByRole("button", { name: "All widths" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compare with Figma" })).not.toBeInTheDocument();
    rerender(<Breakpoints width={1440} onAllWidths={() => {}} onCompareChange={onCompareChange} />);
    expect(screen.getByRole("button", { name: "All widths" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Compare with Figma" }));
    expect(onCompareChange).toHaveBeenCalledWith(true);
  });

  it("names what each width affects", () => {
    expect([1440, 991, 767, 479].map(cascade)).toEqual([
      "Desktop · base styles",
      "Tablet · applies at 991 and below",
      "Mobile landscape · 767 and below",
      "Mobile portrait · 479 and below",
    ]);
  });
});

describe("SelectionMarks, BoxModel, initials", () => {
  it("selects a parent from its label", async () => {
    const onSelectParent = vi.fn();
    render(
      <SelectionMarks
        parents={["page-wrapper"]}
        name="section_hero"
        size="1280 × 724"
        onSelectParent={onSelectParent}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "page-wrapper" }));
    expect(onSelectParent).toHaveBeenCalledWith("page-wrapper");
  });

  it("dims zeros in the box model", () => {
    const { container } = render(<BoxModel padding={[120, 0, 96, 0]} size="1200 × 508" />);
    expect(container.querySelectorAll(".n.z")).toHaveLength(6);
  });

  it("makes up to two initials from a name", () => {
    expect(initials("Site A")).toBe("SA");
    expect(initials("Northwind")).toBe("N");
    expect(initials("  (Sites) Northwind ")).toBe("SN");
    expect(initials("élan vital")).toBe("ÉV");
    expect(initials("--")).toBe("?");
  });

  it("draws plain key-values without the field fill", () => {
    const { container } = render(
      <KeyValues plain rows={[{ label: "Repo", value: "github.com/example/example-site" }]} />,
    );
    expect(container.querySelector(".w-kv")).toHaveClass("plain");
    expect(screen.getByText("github.com/example/example-site")).toBeInTheDocument();
  });
});
