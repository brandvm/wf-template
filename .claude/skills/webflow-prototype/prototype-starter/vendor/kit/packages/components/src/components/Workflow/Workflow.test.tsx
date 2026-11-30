import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AllWidths } from "./AllWidths";
import { OfflineQueue, queueStatus } from "./OfflineQueue";
import { PushHistory, restoreChanges } from "./PushHistory";
import { QRCode, ShareQR } from "./ShareQR";
import { SetupDoctor } from "./SetupDoctor";
import { TokenDialog, redact } from "./TokenDialog";
import type { Push, QueuedSave, SetupCheck } from "./types";

const NOW = Date.parse("2026-11-12T12:00:00Z");

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

/* ---------- AllWidths ---------- */

describe("AllWidths", () => {
  it("shows a frame per width, named with its width and breakpoint, and opens one on click", async () => {
    const onPick = vi.fn();
    render(<AllWidths page="Home" current={991} onPick={onPick} render={(w) => <p>Page at {w}</p>} />);
    expect(screen.getByRole("group", { name: "Home at every width" })).toBeInTheDocument();
    const tablet = screen.getByRole("button", { name: "Work at 991 px, Tablet" });
    expect(tablet).toHaveAttribute("aria-current", "true");
    expect(tablet).toHaveAccessibleDescription("applies at 991 and below");
    expect(screen.getByRole("button", { name: "Work at 479 px, Mobile portrait" })).toBeInTheDocument();
    // The page is drawn at each real width, hidden from screen readers.
    expect(screen.getByText("Page at 1440", { ignore: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Work at 767 px, Mobile landscape" }));
    expect(onPick).toHaveBeenCalledWith(767);
  });

  it("moves between frames with the arrow keys, opens with Enter and closes with Escape", async () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(<AllWidths page="Home" onPick={onPick} onClose={onClose} render={() => null} />);
    const desktop = screen.getByRole("button", { name: "Work at 1440 px, Desktop" });
    desktop.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Work at 991 px, Tablet" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: "Work at 479 px, Mobile portrait" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(desktop).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledWith(1440);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Close all widths" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("loads a frame per width from src, scaled to the given size", () => {
    render(<AllWidths page="About" onPick={() => {}} src={(w) => `about:blank#${w}`} fallbackScale={0.25} />);
    const frame = screen.getByTitle("About at 767", { exact: true }) as HTMLIFrameElement;
    expect(frame.getAttribute("src")).toBe("about:blank#767");
    const page = frame.parentElement as HTMLElement;
    expect(page.style.width).toBe("767px");
    expect(page.style.transform).toBe("scale(0.25)");
  });
});

/* ---------- PushHistory ---------- */

const PUSHES: Push[] = [
  {
    id: "p4",
    sha: "d4d4d4d4d4",
    author: "Ada",
    at: "2026-11-12T11:55:00Z",
    message: "Tighten hero spacing",
    files: [{ path: "src/hero.css", change: "changed" }],
  },
  {
    id: "p3",
    sha: "c3c3c3c3c3",
    author: "Sam",
    at: "2026-11-12T10:00:00Z",
    message: "New pricing cards",
    files: [
      { path: "src/pricing.js", change: "added" },
      { path: "src/hero.css", change: "changed" },
    ],
  },
  {
    id: "p2",
    sha: "b2b2b2b2b2",
    author: "Ada",
    at: "2026-11-11T09:00:00Z",
    message: "Remove old slider",
    files: [{ path: "src/slider.js", change: "removed" }],
  },
  {
    id: "p1",
    sha: "a1a1a1a1a1",
    author: "Ada",
    at: "2026-11-01T09:00:00Z",
    message: "First push",
    files: [{ path: "src/main.js", change: "added" }],
  },
];

describe("restoreChanges", () => {
  it("lists every file touched between the current push and the target, once, with what happens to it", () => {
    // Going back to p2: pricing.js was added after it, so restoring removes it.
    expect(restoreChanges(PUSHES, "p4", "p2")).toEqual([
      { path: "src/hero.css", effect: "changes" },
      { path: "src/pricing.js", effect: "removed" },
    ]);
    expect(restoreChanges(PUSHES, "p2", "p4")).toEqual([
      { path: "src/hero.css", effect: "changes" },
      { path: "src/pricing.js", effect: "added" },
    ]);
    // Going back to p1 brings back slider.js, which p2 removed.
    expect(restoreChanges(PUSHES, "p4", "p1")).toContainEqual({ path: "src/slider.js", effect: "added" });
    expect(restoreChanges(PUSHES, "p4", "p4")).toEqual([]);
    expect(restoreChanges(PUSHES, "p4", "nope")).toEqual([]);
  });
});

describe("PushHistory", () => {
  it("says only when, for one person's pushes without an author", async () => {
    const mine = PUSHES.map(({ author: _author, ...p }) => p);
    render(<PushHistory pushes={mine} current="p4" onRestore={() => {}} now={NOW} />);
    const list = screen.getByRole("list", { name: "Push history" });
    expect(list).not.toHaveTextContent("Sam");
    const rows = within(list).getAllByRole("button", { expanded: false });
    await userEvent.click(rows[1] as HTMLElement);
    await userEvent.click(screen.getByRole("button", { name: "Restore this version" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent(/pushed by/);
  });

  it("lists pushes with who, when and how many files, and marks the current one", () => {
    render(<PushHistory pushes={PUSHES} current="p4" onRestore={() => {}} now={NOW} />);
    const list = screen.getByRole("list", { name: "Push history" });
    const rows = within(list).getAllByRole("button", { expanded: false });
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent("Tighten hero spacing");
    expect(rows[0]).toHaveTextContent("On the client link");
    expect(rows[0]).toHaveTextContent("5 min ago");
    expect(rows[1]).toHaveTextContent("Sam");
    expect(rows[1]).toHaveTextContent("2 files");
    expect(rows[3]).toHaveTextContent("1 Nov 2026");
  });

  it("says one file in the singular when restoring changes one", async () => {
    const two = [
      {
        id: "b",
        sha: "b".repeat(40),
        author: "Sam",
        at: "2026-11-12T10:05:00Z",
        message: "Second",
        files: [{ path: "src/a.css", change: "changed" as const }],
      },
      {
        id: "a",
        sha: "a".repeat(40),
        author: "Sam",
        at: "2026-11-12T10:00:00Z",
        message: "First",
        files: [{ path: "src/a.css", change: "changed" as const }],
      },
    ];
    render(
      <PushHistory
        pushes={two}
        current="b"
        onRestore={vi.fn()}
        defaultOpen="a"
        now={Date.parse("2026-11-12T10:10:00Z")}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Restore this version" }));
    expect(await screen.findByText("1 file goes back to how it was then:")).toBeInTheDocument();
  });

  it("opens a push to show its files, and asks before restoring, naming the files that change", async () => {
    const onRestore = vi.fn();
    render(<PushHistory pushes={PUSHES} current="p4" onRestore={onRestore} now={NOW} />);
    const row = screen.getByRole("button", { name: /Remove old slider/ });
    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    const files = screen.getByRole("list", { name: "Files in b2b2b2b" });
    expect(within(files).getByText("src/slider.js")).toBeInTheDocument();
    expect(within(files).getByText("Removed")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Restore this version" }));
    const dialog = screen.getByRole("dialog", { name: "Restore “Remove old slider”?" });
    expect(dialog).toHaveTextContent("goes back to b2b2b2b, pushed by Ada yesterday");
    expect(dialog).toHaveTextContent(
      "2 files go back to how they were then: 1 file added since then will be removed.",
    );
    const changing = within(dialog).getByRole("list", { name: "Files that change" });
    expect(
      within(changing)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["src/hero.csschanges back", "src/pricing.jsis removed"]);
    // Cancel keeps everything.
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onRestore).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Restore this version" }));
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(onRestore).toHaveBeenCalledWith(PUSHES[2]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the dialog open with the reason when the restore fails", async () => {
    const onRestore = vi.fn().mockRejectedValue(new Error("GitHub couldn't be reached."));
    render(<PushHistory pushes={PUSHES} current="p4" onRestore={onRestore} defaultOpen="p1" now={NOW} />);
    await userEvent.click(screen.getByRole("button", { name: "Restore this version" }));
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("GitHub couldn't be reached.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("offers no restore for the current push, and moves between rows with the arrow keys", async () => {
    const onOpenChange = vi.fn();
    render(
      <PushHistory pushes={PUSHES} current="p3" onRestore={() => {}} now={NOW} onOpenChange={onOpenChange} />,
    );
    const first = screen.getByRole("button", { name: /Tighten hero spacing/ });
    first.focus();
    await userEvent.keyboard("{ArrowDown}");
    const current = screen.getByRole("button", { name: /New pricing cards/ });
    expect(current).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenCalledWith("p3");
    expect(screen.queryByRole("button", { name: "Restore this version" })).not.toBeInTheDocument();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: /First push/ })).toHaveFocus();
  });

  it("follows a controlled open row", async () => {
    function Controlled() {
      const [open, setOpen] = useState<string | null>("p2");
      return (
        <PushHistory pushes={PUSHES} current="p4" onRestore={() => {}} open={open} onOpenChange={setOpen} />
      );
    }
    render(<Controlled />);
    expect(screen.getByRole("button", { name: /Remove old slider/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: /Remove old slider/ }));
    expect(screen.getByRole("button", { name: /Remove old slider/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("says when there are no pushes", () => {
    render(<PushHistory pushes={[]} current="" onRestore={() => {}} />);
    expect(screen.getByText("No pushes yet")).toBeInTheDocument();
  });
});

/* ---------- OfflineQueue ---------- */

const QUEUE: QueuedSave[] = [
  { id: "q1", message: "Hero spacing", files: 1, at: "2026-11-12T11:50:00Z", state: "waiting" },
  { id: "q2", message: "Nav colours", files: 2, at: "2026-11-12T11:52:00Z", state: "waiting" },
  { id: "q3", message: "Footer links", files: 1, at: "2026-11-12T11:58:00Z", state: "waiting" },
];

const item = (i: number) => QUEUE[i] as QueuedSave;

describe("queueStatus", () => {
  const noun = ["push", "pushes"] as const;
  it("says what the queue is doing", () => {
    expect(queueStatus(false, QUEUE, noun)).toMatchObject({ tone: "warn", text: "3 waiting" });
    expect(queueStatus(false, QUEUE.slice(0, 1), noun).text).toBe("1 waiting");
    expect(queueStatus(false, [], noun).text).toBe("");
    expect(queueStatus(true, [{ ...item(0), state: "sending" }], noun).text).toBe("Sending, 1 left");
    expect(queueStatus(true, [{ ...item(0), state: "failed" }], noun)).toMatchObject({
      tone: "err",
      text: "1 push couldn't be sent",
    });
    expect(queueStatus(true, [], noun)).toMatchObject({ tone: "ok", text: "All pushes sent" });
  });
});

describe("OfflineQueue", () => {
  it("shows the waiting pushes and the offline status", () => {
    render(<OfflineQueue online={false} items={QUEUE} now={NOW} onDiscard={() => {}} />);
    expect(screen.getByText("Offline")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("3 waiting");
    const list = screen.getByRole("list", { name: "Waiting pushes" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(list).toHaveTextContent("Saved 10 min ago");
  });

  it("asks before discarding, and Keep puts focus back", async () => {
    const onDiscard = vi.fn();
    render(<OfflineQueue online={false} items={QUEUE} now={NOW} onDiscard={onDiscard} />);
    const trash = screen.getByRole("button", { name: "Discard “Nav colours”" });
    await userEvent.click(trash);
    expect(screen.getByText("Discard this push?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keep" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onDiscard).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Discard “Nav colours”" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Discard “Nav colours”" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalledWith("q2");
  });

  it("shows failures with their reason, and retries one or all once online", async () => {
    const onRetry = vi.fn();
    const onRetryAll = vi.fn();
    const failed: QueuedSave[] = [
      { ...item(0), state: "failed", error: "GitHub returned 502." },
      { ...item(1), state: "failed", error: "GitHub returned 502." },
    ];
    const { rerender } = render(
      <OfflineQueue online={false} items={failed} onRetry={onRetry} onRetryAll={onRetryAll} now={NOW} />,
    );
    expect(screen.getByRole("button", { name: "Retry “Hero spacing”" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Retry all" })).not.toBeInTheDocument();
    rerender(<OfflineQueue online items={failed} onRetry={onRetry} onRetryAll={onRetryAll} now={NOW} />);
    expect(screen.getByRole("status")).toHaveTextContent("2 pushes couldn't be sent");
    expect(screen.getAllByText("GitHub returned 502.")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Retry “Hero spacing”" }));
    expect(onRetry).toHaveBeenCalledWith("q1");
    await userEvent.click(screen.getByRole("button", { name: "Retry all" }));
    expect(onRetryAll).toHaveBeenCalled();
  });

  it("won't discard a push while it is sending", () => {
    render(<OfflineQueue online items={[{ ...item(0), state: "sending" }]} onDiscard={() => {}} now={NOW} />);
    expect(screen.getByRole("button", { name: "Discard “Hero spacing”" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Sending, 1 left");
  });
});

/* ---------- ShareQR ---------- */

describe("ShareQR", () => {
  it("draws the link as a QR code", () => {
    render(<QRCode value="https://site-a.webflow.io/" />);
    const img = screen.getByRole("img", { name: "QR code for https://site-a.webflow.io/" });
    // Version 2 is 25 modules, plus a quiet zone of 4 on each side.
    expect(img).toHaveAttribute("viewBox", "0 0 33 33");
    expect(img.querySelector("path")?.getAttribute("d")).toMatch(/^M4 4h1v1h-1z/);
  });

  it("says when a link is too long for a code", () => {
    render(<QRCode value={"x".repeat(300)} />);
    expect(screen.getByRole("img", { name: "No QR code" })).toHaveTextContent("too long");
  });

  it("copies the link, says so, and opens it", async () => {
    const onCopy = vi.fn();
    const onOpen = vi.fn();
    render(<ShareQR url="https://site-a.webflow.io/about" onCopy={onCopy} onOpen={onOpen} />);
    expect(screen.getByRole("group", { name: "Client link" })).toBeInTheDocument();
    expect(screen.getByText("site-a.webflow.io/about")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR code for the client link" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(onCopy).toHaveBeenCalledWith("https://site-a.webflow.io/about");
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(onOpen).toHaveBeenCalledWith("https://site-a.webflow.io/about");
  });

  it("puts Open in the heading's row, never in a row of its own", () => {
    const { container } = render(<ShareQR url="https://a.co" onOpen={() => {}} />);
    const open = screen.getByRole("button", { name: "Open" });
    expect(open.closest(".top")).toContainElement(screen.getByText("Client link"));
    expect(container.querySelector(".w-wf-share > .ft")).toBeNull();
  });

  it("says when copying fails", async () => {
    render(
      <ShareQR url="https://a.co" onCopy={() => Promise.reject(new Error("denied"))} onOpen={() => {}} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't copy");
  });
});

/* ---------- SetupDoctor ---------- */

const CHECKS: SetupCheck[] = [
  { id: "node", label: "Node.js", state: "ok", detail: "v22.11.0" },
  { id: "git", label: "git", state: "checking" },
  {
    id: "github",
    label: "Signed in to GitHub",
    state: "problem",
    detail: "Not signed in",
    fix: "Sign in so Weftly can push to the client's repository.",
    fixLabel: "Sign in to GitHub",
  },
  {
    id: "server",
    label: "Dev server",
    state: "problem",
    detail: "Not running",
    fix: "Start the dev server in the project folder.",
    command: "npm run dev",
  },
  { id: "figma", label: "Figma token", state: "waiting", optional: true },
];

describe("SetupDoctor", () => {
  it("shows each check's state and the overall progress", () => {
    render(<SetupDoctor checks={CHECKS} />);
    expect(screen.getByRole("progressbar", { name: "Setup" })).toHaveAttribute("aria-valuenow", "25");
    expect(screen.getByRole("status")).toHaveTextContent("1 of 4 done");
    const list = screen.getByRole("list", { name: "Setup checks" });
    const items = within(list).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Node.js: Done. v22.11.0");
    expect(items[1]).toHaveTextContent("git: Checking.");
    expect(items[4]).toHaveTextContent("Optional");
  });

  it("opens the first problem with its fix, and runs Fix and Try again", async () => {
    const onFix = vi.fn();
    const onRetry = vi.fn();
    render(<SetupDoctor checks={CHECKS} onFix={onFix} onRetry={onRetry} />);
    const github = screen.getByRole("button", { name: /Signed in to GitHub/ });
    expect(github).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Sign in so Weftly can push to the client's repository.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign in to GitHub" }));
    expect(onFix).toHaveBeenCalledWith("github");

    // Opening another problem closes the first.
    await userEvent.click(screen.getByRole("button", { name: /Dev server/ }));
    expect(github).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("npm run dev")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledWith("server");
  });

  it("copies a fix command", async () => {
    const onCopy = vi.fn();
    render(<SetupDoctor checks={[CHECKS[3] as SetupCheck]} onCopy={onCopy} />);
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(onCopy).toHaveBeenCalledWith("npm run dev");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("says the Mac is ready once every required check passes, and checks again", async () => {
    const onCheckAll = vi.fn();
    render(
      <SetupDoctor
        checks={[
          { id: "a", label: "Node.js", state: "ok" },
          { id: "b", label: "git", state: "ok" },
          { id: "c", label: "Figma", state: "problem", optional: true, fix: "Add a token." },
        ]}
        onCheckAll={onCheckAll}
        recheckOnFocus
      />,
    );
    expect(screen.getByText("This Mac is ready. The rest is optional.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onCheckAll).toHaveBeenCalledTimes(1);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(onCheckAll).toHaveBeenCalledTimes(2);
  });

  it("turns off Check again while a check runs", () => {
    render(<SetupDoctor checks={CHECKS} onCheckAll={() => {}} />);
    expect(screen.getByRole("button", { name: "Check again" })).toBeDisabled();
  });
});

/* ---------- TokenDialog ---------- */

describe("redact", () => {
  it("takes the token out of a message", () => {
    expect(redact("Bad credentials for ghp_secret123", "ghp_secret123")).toBe("Bad credentials for [token]");
    expect(redact("short", "ab")).toBe("short");
  });
});

describe("TokenDialog", () => {
  it("masks the token, shows and hides it, and saves only after a passing test", async () => {
    const test = vi.fn().mockResolvedValue({ scopes: ["repo", "workflow"], account: "ada" });
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<TokenDialog service="github" test={test} onSave={onSave} onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "GitHub API token" })).toBeInTheDocument();
    const field = screen.getByLabelText("GitHub token");
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("type", "password");
    const save = screen.getByRole("button", { name: "Save token" });
    expect(save).toBeDisabled();

    await userEvent.type(field, "github_pat_abc123");
    await userEvent.click(screen.getByRole("button", { name: "Show token" }));
    expect(field).toHaveAttribute("type", "text");
    await userEvent.click(screen.getByRole("button", { name: "Hide token" }));
    expect(field).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Test token" }));
    expect(test).toHaveBeenCalledWith("github_pat_abc123");
    expect(await screen.findByText("It works, connected to ada. It can:")).toBeInTheDocument();
    expect(screen.getByText("workflow")).toBeInTheDocument();
    expect(save).toBeEnabled();

    // Editing the token needs a new test.
    await userEvent.type(field, "x");
    expect(save).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    expect(test).toHaveBeenLastCalledWith("github_pat_abc123x");
    await screen.findByText("It works, connected to ada. It can:");
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledWith("github_pat_abc123x", {
      scopes: ["repo", "workflow"],
      account: "ada",
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the API's error without the token in it", async () => {
    const test = vi.fn().mockRejectedValue(new Error("401 Bad credentials: wf_secret_99"));
    render(<TokenDialog service="webflow" test={test} onSave={() => {}} onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Webflow token"), "wf_secret_99{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Webflow didn't accept this token.");
    expect(alert).toHaveTextContent("401 Bad credentials: [token]");
    expect(document.body).not.toHaveTextContent("wf_secret_99");
    expect(screen.getByRole("button", { name: "Save token" })).toBeDisabled();
  });

  it("fails a token that lacks a required scope, and asks for a token when empty", async () => {
    const test = vi.fn().mockResolvedValue({ scopes: ["sites:read"] });
    render(
      <TokenDialog
        service="webflow"
        test={test}
        onSave={() => {}}
        onClose={() => {}}
        requiredScopes={["sites:read", "cms:read"]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Test token" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste a token first.");
    expect(test).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Webflow token"), "abcd{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Missing: cms:read.");
    expect(screen.getByRole("button", { name: "Save token" })).toBeDisabled();
  });

  it("closes on Escape and Cancel without saving", async () => {
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<TokenDialog service="github" test={vi.fn()} onSave={onSave} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("is a Dialog: the field is described by where to make the token, and Cancel takes a real press", async () => {
    const onClose = vi.fn();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<TokenDialog service="github" test={vi.fn()} onSave={() => {}} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "GitHub API token" });
    expect(dialog).toHaveClass("w-dialog", "w-wf-token");
    expect(screen.getByLabelText("GitHub token")).toHaveAccessibleDescription(
      /^Make it in GitHub: Developer settings\s*Fine-grained tokens\s*It needs:\s*contents:write$/,
    );
    expect(screen.getByRole("list", { name: "Where to make the GitHub token" })).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Keychain: Kept in your macOS Keychain, never in the project.");
    await press(screen.getByRole("button", { name: "Create token" }));
    expect(open).toHaveBeenCalledWith(
      "https://github.com/settings/personal-access-tokens/new",
      "_blank",
      "noopener,noreferrer",
    );
    open.mockRestore();
    await press(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/* ---------- Rows that open (Disclosure) ---------- */

describe("rows that open", () => {
  it("opens a push with a real press, as a Disclosure in a list", async () => {
    render(<PushHistory pushes={PUSHES} current="p4" onRestore={() => {}} now={NOW} />);
    const row = screen.getByRole("button", { name: /Remove old slider/ });
    expect(row).toHaveClass("hd");
    expect(row.closest("li")).toHaveClass("w-wf-push", "w-disclosure");
    await press(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(row.closest("li")).toHaveClass("open");
    const body = document.getElementById(row.getAttribute("aria-controls") ?? "");
    expect(body).not.toHaveAttribute("hidden");
    await press(row);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(body).toHaveAttribute("hidden");
  });

  it("opens a setup problem with a real press, its chevron at the end; a done check is plain text", async () => {
    render(<SetupDoctor checks={CHECKS} />);
    const server = screen.getByRole("button", { name: /Dev server/ });
    expect(server.lastElementChild).toHaveClass("chev");
    await press(server);
    expect(server).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("npm run dev")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Node.js/ })).not.toBeInTheDocument();
  });
});
