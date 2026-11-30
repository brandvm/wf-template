import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PathText, splitPath, tildePath } from "./PathText";

describe("PathText", () => {
  it("shows the home folder as ~ and keeps the last part on its own", () => {
    const { container } = render(
      <PathText path="/Users/sam/Documents/Webflow Projects/Site C/site-c/" home="/Users/sam" />,
    );
    expect(container.querySelector(".hd")).toHaveTextContent("~/Documents/Webflow Projects/Site C/");
    expect(container.querySelector(".tl")).toHaveTextContent("site-c");
    expect(screen.getByTitle("/Users/sam/Documents/Webflow Projects/Site C/site-c/")).toBeInTheDocument();
  });

  it("leaves paths outside home alone", () => {
    expect(tildePath("/var/folders/x", "/Users/sam")).toBe("/var/folders/x");
    expect(tildePath("/Users/samuel/x", "/Users/sam")).toBe("/Users/samuel/x");
    expect(tildePath("/Users/sam", "/Users/sam/")).toBe("~");
    expect(tildePath("/", "/Users/sam")).toBe("/");
  });

  it("splits into folder and name", () => {
    expect(splitPath("~/a/b")).toEqual({ head: "~/a/", tail: "b" });
    expect(splitPath("name")).toEqual({ head: "", tail: "name" });
    expect(splitPath("/")).toEqual({ head: "", tail: "/" });
  });
});
