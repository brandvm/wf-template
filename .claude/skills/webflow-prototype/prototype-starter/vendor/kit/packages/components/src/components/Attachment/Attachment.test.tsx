import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Attachment, formatFileSize } from "./Attachment";

describe("formatFileSize", () => {
  it("writes sizes as the assistant's attachment chips do", () => {
    expect(formatFileSize(820)).toBe("820 B");
    expect(formatFileSize(48 * 1024)).toBe("48 KB");
    expect(formatFileSize(2.4 * 1024 * 1024)).toBe("2.4 MB");
  });
});

describe("Attachment", () => {
  it("is a group named by the file, with its size and type", () => {
    render(<Attachment name="brief.pdf" size={312 * 1024} />);
    expect(screen.getByRole("group", { name: "brief.pdf" })).toBeInTheDocument();
    expect(screen.getByText("312 KB · PDF")).toBeInTheDocument();
    expect(screen.getByText("brief.pdf")).toHaveAttribute("title", "brief.pdf");
  });

  it("shows a picture of an image, and the file's icon otherwise", () => {
    const { container, rerender } = render(
      <Attachment name="hero.png" thumbnail="data:image/png;base64,AA==" />,
    );
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    rerender(<Attachment name="brief.pdf" />);
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows an upload's progress and is busy until it's done", () => {
    render(<Attachment name="hero.png" status="uploading" progress={42} />);
    expect(screen.getByRole("group", { name: "hero.png" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("progressbar", { name: "Uploading hero.png" })).toHaveAttribute(
      "aria-valuenow",
      "42",
    );
    expect(screen.getByText("42%")).toBeInTheDocument();
  });

  it("says why an upload failed and tries again", async () => {
    const onRetry = vi.fn();
    render(<Attachment name="hero.png" status="failed" error="The file is over 20 MB" onRetry={onRetry} />);
    expect(screen.getByText("The file is over 20 MB")).toBeInTheDocument();
    await press(screen.getByRole("button", { name: "Try uploading hero.png again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("is removed with its close button, by pointer or keyboard", async () => {
    const onRemove = vi.fn();
    render(<Attachment name="brief.pdf" onRemove={onRemove} />);
    await press(screen.getByRole("button", { name: "Remove brief.pdf" }));
    (document.activeElement as HTMLElement).blur();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Remove brief.pdf" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onRemove).toHaveBeenCalledTimes(2);
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
