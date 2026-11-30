import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { autoMap, breakpointFor, FrameMapTable, frameWords, pageWords } from "./FrameMapTable";
import type { FigmaFrame, FrameMap } from "./types";

const FRAMES: FigmaFrame[] = [
  { id: "f1", name: "Home — Desktop 1440", width: 1440, height: 4200 },
  { id: "f2", name: "Home / Mobile", width: 390, height: 6100 },
  { id: "f3", name: "About", width: 1440, height: 3000 },
  { id: "f4", name: "Case study – tablet", width: 768, height: 5000 },
  { id: "f5", name: "Blog post template", width: 1440, height: 3800 },
  { id: "f6", name: "Moodboard", width: 1920, height: 1080 },
];
const PAGES = ["/", "/about", "/work/case-study", "/blog/post", "/contact"];

describe("frame map helpers", () => {
  it("finds the breakpoint a frame designs", () => {
    expect(breakpointFor(1440).name).toBe("Desktop");
    expect(breakpointFor(1920).name).toBe("Desktop");
    expect(breakpointFor(1024).name).toBe("Desktop");
    expect(breakpointFor(768).name).toBe("Tablet");
    expect(breakpointFor(767).name).toBe("Mobile landscape");
    expect(breakpointFor(390).name).toBe("Mobile portrait");
  });

  it("turns names and paths into comparable words", () => {
    expect(frameWords("Home — Desktop 1440")).toBe("home");
    expect(frameWords("Case study – tablet v2")).toBe("case study");
    expect(pageWords("/")).toBe("home");
    expect(pageWords("/work/case-study")).toBe("work case study");
  });

  it("auto-maps unmapped frames by name and leaves mapped ones alone", () => {
    const { map, matched } = autoMap(FRAMES, PAGES, { f3: "/contact" });
    expect(map).toEqual({
      f1: "/",
      f2: "/",
      f3: "/contact",
      f4: "/work/case-study",
      f5: "/blog/post",
    });
    expect(matched).toBe(4);
  });
});

describe("FrameMapTable", () => {
  it("shows each frame with its page, breakpoint and status", () => {
    render(<FrameMapTable frames={FRAMES} pages={PAGES} defaultValue={{ f1: "/", f3: "/about" }} />);
    const table = screen.getByRole("table", { name: "Figma frames and pages" });
    const rows = within(table).getAllByRole("row");
    expect(rows[0]).toHaveTextContent("Figma framePageBreakpointStatus");
    expect(rows[1]).toHaveTextContent("Home — Desktop 1440");
    expect(rows[1]).toHaveTextContent("1440 × 4200");
    expect(rows[1]).toHaveTextContent("Desktop");
    expect(rows[1]).toHaveTextContent("Mapped");
    expect(rows[2]).toHaveTextContent("Mobile portrait");
    expect(rows[2]).toHaveTextContent("Unmapped");
    expect(screen.getByRole("button", { name: "Page for About: /about" })).toBeInTheDocument();
    expect(screen.getByText("2 of 6 frames mapped")).toBeInTheDocument();
  });

  it("sets a page from the per-row select", async () => {
    const onValueChange = vi.fn();
    render(<FrameMapTable frames={FRAMES} pages={PAGES} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Page for About: No page" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "/about" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ f3: "/about" });
    expect(screen.getByRole("button", { name: "Page for About: /about" })).toBeInTheDocument();
    // And back to none.
    await userEvent.click(screen.getByRole("button", { name: "Page for About: /about" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "No page" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ f3: null });
  });

  it("filters to unmapped frames and by search", async () => {
    render(<FrameMapTable frames={FRAMES} pages={PAGES} defaultValue={{ f1: "/", f3: "/about" }} />);
    await userEvent.click(screen.getByRole("switch", { name: "Show only unmapped" }));
    expect(screen.queryByText("About")).not.toBeInTheDocument();
    expect(screen.getAllByText("Unmapped")).toHaveLength(4);
    await userEvent.type(screen.getByRole("textbox", { name: "Find a frame or page" }), "case");
    const body = screen.getAllByRole("rowgroup")[1] as HTMLElement;
    expect(within(body).getAllByRole("row")).toHaveLength(1);
    await userEvent.clear(screen.getByRole("textbox", { name: "Find a frame or page" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Find a frame or page" }), "nothing");
    expect(screen.getByText("No frames match.")).toBeInTheDocument();
  });

  it("auto-maps by name and says how many it matched", async () => {
    function Controlled() {
      const [map, setMap] = useState<FrameMap>({});
      return <FrameMapTable frames={FRAMES} pages={PAGES} value={map} onValueChange={setMap} />;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("button", { name: "Auto-map" }));
    expect(screen.getByRole("status")).toHaveTextContent("Mapped 5 frames by name.");
    expect(screen.getByText("5 of 6 frames mapped")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Page for Blog post template: /blog/post" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Auto-map" }));
    expect(screen.getByRole("status")).toHaveTextContent("No unmapped frame has a name that matches a page.");
  });

  it("flags two frames on one page at one breakpoint", () => {
    render(<FrameMapTable frames={FRAMES} pages={PAGES} defaultValue={{ f1: "/", f6: "/" }} />);
    expect(screen.getByText("Same page as Moodboard")).toBeInTheDocument();
    expect(screen.getByText("Same page as Home — Desktop 1440")).toBeInTheDocument();
  });
});
