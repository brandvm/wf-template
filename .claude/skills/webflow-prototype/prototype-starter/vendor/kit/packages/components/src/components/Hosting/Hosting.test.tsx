import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DeploymentDetail } from "./DeploymentDetail";
import { DeploymentsList, type DeploymentFilter } from "./DeploymentsList";
import { formatDuration, relativeTime } from "./format";
import { HostPicker } from "./HostPicker";
import { HostSetup } from "./HostSetup";
import type { Deployment, HostDetails, HostId, HostSetupReview } from "./types";

const NOW = Date.parse("2026-11-12T12:00:00Z");

const dep = (over: Partial<Deployment>): Deployment => ({
  id: "d1",
  status: "ready",
  branch: "main",
  commit: { sha: "a1b2c3d4e5f6", message: "Fix the nav" },
  author: "Ada Lovelace",
  createdAt: "2026-11-12T11:55:00Z",
  durationMs: 80_000,
  url: "https://portfolio.ada.workers.dev/",
  isProduction: true,
  logsAvailable: true,
  ...over,
});

const DEPLOYMENTS: Deployment[] = [
  dep({ id: "d4", status: "building", branch: "redesign", isProduction: false, durationMs: null, url: null }),
  dep({ id: "d3", status: "failed", commit: { sha: "3333333aaa", message: "Typo in hero" }, url: null }),
  dep({ id: "d2", isLive: true, createdAt: "2026-11-12T09:00:00Z" }),
  dep({ id: "d1", status: "cancelled", createdAt: "2026-11-10T09:00:00Z", url: null }),
];

/* ---------- HostPicker ---------- */

/** A press and release where the mouse would be, not a .click(). */
async function pressCard(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("HostPicker", () => {
  it("offers two hosts as radios, each saying what it can't do", async () => {
    const onValueChange = vi.fn();
    render(<HostPicker onValueChange={onValueChange} />);
    expect(screen.getByRole("radiogroup", { name: "Host" })).toBeInTheDocument();
    const gh = screen.getByRole("radio", { name: "GitHub Pages" });
    expect(gh).toHaveAccessibleDescription(/Static only.*No on-demand pages and no branch previews/);
    expect(screen.getByRole("radio", { name: "Cloudflare" })).toHaveAccessibleDescription(/Branch previews/);
    await pressCard(gh);
    expect(gh).toHaveAttribute("aria-checked", "true");
    expect(onValueChange).toHaveBeenCalledWith("github-pages");
  });

  it("shows the host's sentence as a tooltip when the pointer rests on its fact", async () => {
    render(<HostPicker />);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await userEvent.hover(screen.getByText("Static only"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("No on-demand pages and no branch previews");
    await userEvent.unhover(screen.getByText("Static only"));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("moves the choice with the arrow keys, as one Tab stop", async () => {
    render(<HostPicker defaultValue="cloudflare" />);
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "Cloudflare" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const gh = screen.getByRole("radio", { name: "GitHub Pages" });
    expect(gh).toHaveFocus();
    expect(gh).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Cloudflare" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows why a host is unavailable and won't pick it", async () => {
    const onValueChange = vi.fn();
    render(
      <HostPicker
        unavailable={{ "github-pages": "This project renders pages on request." }}
        onValueChange={onValueChange}
      />,
    );
    const gh = screen.getByRole("radio", { name: "GitHub Pages" });
    expect(gh).toHaveAttribute("aria-disabled", "true");
    expect(gh).toHaveAccessibleDescription(/renders pages on request/);
    // The arrows skip it.
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "Cloudflare" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Cloudflare" })).toHaveAttribute("aria-checked", "true");
    expect(gh).not.toHaveFocus();
    await pressCard(gh);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(gh).toHaveAttribute("aria-checked", "false");
  });

  it("follows a controlled value", async () => {
    function Controlled() {
      const [host, setHost] = useState<HostId | null>("cloudflare");
      return (
        <>
          <HostPicker value={host} onValueChange={setHost} />
          <output>{host}</output>
        </>
      );
    }
    render(<Controlled />);
    await pressCard(screen.getByRole("radio", { name: "GitHub Pages" }));
    expect(screen.getByRole("status")).toHaveTextContent("github-pages");
  });
});

/* ---------- HostSetup ---------- */

const GH_REVIEW: HostSetupReview = {
  edits: [
    {
      path: "astro.config.mjs",
      before: "export default defineConfig({\n});\n",
      after: 'export default defineConfig({\n  site: "https://ada.github.io",\n  base: "/portfolio",\n});\n',
    },
    { path: ".github/workflows/deploy.yml", before: "", after: "name: Deploy to GitHub Pages\n" },
  ],
  notes: [
    {
      kind: "setting",
      text: "Turn on GitHub Pages with GitHub Actions as the source.",
      link: "https://docs.astro.build",
    },
  ],
  problems: [
    {
      kind: "root-link",
      path: "src/components/Nav.astro",
      line: 4,
      text: '<a href="/about">About</a>',
      message: "This link skips the /portfolio base.",
      fix: "<a href={`${import.meta.env.BASE_URL}/about`}>About</a>",
    },
  ],
};

describe("HostSetup", () => {
  it("walks from host to details to a review of every change, then hands them to Apply", async () => {
    const review = vi.fn((_host: HostId, _d: HostDetails) => GH_REVIEW);
    const onApply = vi.fn();
    render(<HostSetup review={review} onApply={onApply} />);
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next).toBeDisabled();
    expect(screen.getByRole("button", { name: /Host/ })).toHaveAttribute("aria-current", "step");

    await userEvent.click(screen.getByRole("radio", { name: "GitHub Pages" }));
    await userEvent.click(next);
    // Required fields are only flagged once you try to go on.
    expect(screen.queryByText("Enter the repository name")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Enter the repository name")).toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole("textbox", { name: "Owner" }), "Ada");
    await userEvent.type(screen.getByRole("textbox", { name: "Repository" }), "portfolio");
    expect(screen.getByText("https://ada.github.io/portfolio/")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");

    expect(review).toHaveBeenCalledWith(
      "github-pages",
      expect.objectContaining({ owner: "Ada", repo: "portfolio" }),
    );
    expect(screen.getByRole("group", { name: "Changes to astro.config.mjs" })).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Changes to .github/workflows/deploy.yml" }),
    ).toBeInTheDocument();
    expect(screen.getByText("New file")).toBeInTheDocument();
    expect(screen.getByText("src/components/Nav.astro:4")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Changes to src/components/Nav.astro line 4" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Read the guide/ })).toHaveAttribute(
      "href",
      "https://docs.astro.build",
    );

    await userEvent.click(screen.getByRole("button", { name: "Apply 2 changes" }));
    expect(onApply).toHaveBeenCalledWith(
      "github-pages",
      expect.objectContaining({ repo: "portfolio" }),
      GH_REVIEW,
    );
  });

  it("refuses to apply when the host can't take the project, and says why", async () => {
    const review = () => ({
      edits: [],
      notes: [],
      blocked: "GitHub Pages only serves static files.",
      problems: [
        {
          kind: "on-demand" as const,
          path: "src/pages/api/contact.ts",
          line: 1,
          text: "",
          message: "Renders on demand.",
        },
      ],
    });
    render(
      <HostSetup
        review={review}
        onApply={vi.fn()}
        defaultHost="github-pages"
        defaultStep="review"
        defaultDetails={{ owner: "ada", repo: "x" }}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("GitHub Pages can't host this project");
    expect(alert).toHaveTextContent("src/pages/api/contact.ts:1");
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it("asks Cloudflare for a Worker name and shows the app's own checks", async () => {
    const validate = (_h: HostId, d: HostDetails) => ({
      workerName: /^[a-z0-9-]*$/.test(d.workerName) ? null : "Use lowercase letters, numbers and dashes",
    });
    const review = vi.fn(() => ({ edits: [], notes: [] }));
    render(
      <HostSetup
        review={review}
        onApply={vi.fn()}
        validate={validate}
        defaultHost="cloudflare"
        workersSubdomain="ada"
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Worker name" }), "My Site");
    await userEvent.click(screen.getByRole("switch", { name: "Render pages on request" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Use lowercase letters, numbers and dashes")).toBeInTheDocument();
    await userEvent.clear(screen.getByRole("textbox", { name: "Worker name" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Worker name" }), "my-site");
    expect(screen.getByText("https://my-site.ada.workers.dev/")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(review).toHaveBeenCalledWith(
      "cloudflare",
      expect.objectContaining({ workerName: "my-site", onDemand: true }),
    );
    expect(screen.getByText("Nothing to change")).toBeInTheDocument();
  });

  it("flags a Worker name it can't take as you type, and offers the default address as the domain", async () => {
    render(
      <HostSetup
        review={() => ({ edits: [], notes: [] })}
        onApply={vi.fn()}
        defaultHost="cloudflare"
        defaultStep="details"
        workersSubdomain="ada"
      />,
    );
    const name = screen.getByRole("textbox", { name: "Worker name" });
    const domain = screen.getByRole("textbox", { name: /Custom domain/ });
    expect(domain).toHaveAttribute("placeholder", "workers.dev");
    await userEvent.type(name, "My Site");
    expect(name).toHaveAccessibleDescription("Use lowercase letters, numbers and dashes");
    await userEvent.clear(name);
    await userEvent.type(name, "my-site");
    expect(name).not.toHaveAccessibleDescription();
    expect(domain).toHaveAttribute("placeholder", "my-site.ada.workers.dev");
    expect(screen.getByRole("switch", { name: "Render pages on request" })).toHaveAccessibleDescription(
      /forms, logins and API routes/,
    );
  });

  it("puts the GitHub address in front of the owner", async () => {
    render(
      <HostSetup
        review={() => GH_REVIEW}
        onApply={vi.fn()}
        defaultHost="github-pages"
        defaultStep="details"
      />,
    );
    const owner = screen.getByRole("textbox", { name: "Owner" });
    expect(owner).toHaveAccessibleDescription("github.com/");
    await userEvent.type(owner, "Ada");
    expect(screen.getByRole("textbox", { name: /Custom domain/ })).toHaveAttribute(
      "placeholder",
      "ada.github.io",
    );
  });

  it("goes back through the step buttons, keeping what was typed", async () => {
    render(
      <HostSetup
        review={() => GH_REVIEW}
        onApply={vi.fn()}
        defaultHost="github-pages"
        defaultStep="details"
      />,
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Owner" }), "ada");
    await userEvent.click(screen.getByRole("button", { name: /Host/ }));
    expect(screen.getByRole("radio", { name: "GitHub Pages" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Review/ })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("textbox", { name: "Owner" })).toHaveValue("ada");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("radiogroup")).toBeInTheDocument();
  });

  it("collapses a file's diff", async () => {
    render(
      <HostSetup
        review={() => GH_REVIEW}
        onApply={vi.fn()}
        defaultHost="github-pages"
        defaultStep="review"
      />,
    );
    const toggle = screen.getByRole("button", { name: /astro\.config\.mjs/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Changes to astro.config.mjs" })).not.toBeInTheDocument();
  });

  it("shows a failed apply, and a plan that couldn't be made", async () => {
    const onApply = vi.fn().mockRejectedValue(new Error("Disk is full"));
    const { unmount } = render(
      <HostSetup
        review={() => GH_REVIEW}
        onApply={onApply}
        defaultHost="github-pages"
        defaultStep="review"
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Apply 2 changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Disk is full");
    unmount();
    const broken = () => {
      throw new Error("wrangler.jsonc can't be read");
    };
    render(<HostSetup review={broken} onApply={vi.fn()} defaultHost="cloudflare" defaultStep="review" />);
    expect(screen.getByRole("alert")).toHaveTextContent("wrangler.jsonc can't be read");
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it("follows a controlled step", async () => {
    const onStepChange = vi.fn();
    render(
      <HostSetup
        review={() => GH_REVIEW}
        onApply={vi.fn()}
        step="host"
        onStepChange={onStepChange}
        defaultHost="cloudflare"
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onStepChange).toHaveBeenCalledWith("details");
    expect(screen.getByRole("radiogroup")).toBeInTheDocument();
  });
});

/* ---------- DeploymentsList ---------- */

describe("DeploymentsList", () => {
  it("shows each deployment's status, commit, branch, author, time, duration and URL", () => {
    render(<DeploymentsList deployments={DEPLOYMENTS} now={NOW} />);
    const rows = within(screen.getByRole("list", { name: "Deployments" })).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    const live = rows[2] as HTMLElement;
    expect(live).toHaveTextContent("Ready");
    expect(live).toHaveTextContent("Fix the nav");
    expect(live).toHaveTextContent("a1b2c3d");
    expect(live).not.toHaveTextContent("a1b2c3d4");
    expect(live).toHaveTextContent("main");
    expect(live).toHaveTextContent("Live");
    expect(live).toHaveTextContent("Ada Lovelace");
    expect(live).toHaveTextContent("3 h ago");
    expect(live).toHaveTextContent("Took 1m 20s");
    expect(within(live).getByRole("link")).toHaveAttribute("href", "https://portfolio.ada.workers.dev/");
    expect(rows[0]).toHaveTextContent("Building");
    expect(rows[0]).toHaveTextContent("Preview");
    expect(rows[1]).toHaveTextContent("Failed");
    expect(rows[3]).toHaveTextContent("Cancelled");
  });

  it("filters by status, with counts", async () => {
    const onFilterChange = vi.fn();
    render(<DeploymentsList deployments={DEPLOYMENTS} now={NOW} onFilterChange={onFilterChange} />);
    await userEvent.click(screen.getByRole("tab", { name: /Failed/ }));
    expect(onFilterChange).toHaveBeenCalledWith("failed");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("listitem")).toHaveTextContent("Typo in hero");
    await userEvent.click(screen.getByRole("tab", { name: /In progress/ }));
    expect(screen.getByRole("listitem")).toHaveTextContent("Building");
  });

  it("says when a filter matches nothing, and offers to show all", async () => {
    function Controlled() {
      const [filter, setFilter] = useState<DeploymentFilter>("cancelled");
      return (
        <DeploymentsList
          deployments={DEPLOYMENTS.slice(0, 3)}
          filter={filter}
          onFilterChange={setFilter}
          now={NOW}
        />
      );
    }
    render(<Controlled />);
    expect(screen.getByText("No cancelled deployments")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("says whether the preview is ahead of Live", () => {
    const { rerender } = render(<DeploymentsList deployments={DEPLOYMENTS} comparison="ahead" now={NOW} />);
    expect(screen.getByRole("status")).toHaveTextContent("Ahead of Live");
    rerender(<DeploymentsList deployments={DEPLOYMENTS} comparison="matches" now={NOW} />);
    expect(screen.getByRole("status")).toHaveTextContent("Matches Live");
    rerender(<DeploymentsList deployments={DEPLOYMENTS} comparison="unknown" now={NOW} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("opens a deployment and marks the open one", async () => {
    const onSelect = vi.fn();
    render(<DeploymentsList deployments={DEPLOYMENTS} selected="d3" onSelect={onSelect} now={NOW} />);
    expect(screen.getByRole("button", { name: /Typo in hero/ })).toHaveAttribute("aria-current", "true");
    screen.getAllByRole("button", { name: /Fix the nav/ })[0]?.focus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("d4");
  });

  it("has an empty state", () => {
    render(<DeploymentsList deployments={[]} emptyText="Push to main to deploy." />);
    expect(screen.getByText("No deployments yet")).toBeInTheDocument();
    expect(screen.getByText("Push to main to deploy.")).toBeInTheDocument();
  });

  it("shows a note when there is no commit", () => {
    render(
      <DeploymentsList
        deployments={[dep({ commit: null, note: "Rollback: Broken hero", branch: null })]}
        now={NOW}
      />,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("Rollback: Broken hero");
  });
});

/* ---------- DeploymentDetail ---------- */

describe("DeploymentDetail", () => {
  const LOG = [{ text: "Cloning repository..." }, { text: "Build failed", level: "err" as const }];

  it("shows status, commit, links and the log", () => {
    render(
      <DeploymentDetail
        deployment={dep({ id: "d2" })}
        log={LOG}
        links={[{ label: "View run on GitHub", href: "https://github.com/ada/portfolio/actions/runs/2" }]}
        now={NOW}
      />,
    );
    expect(screen.getByRole("heading", { name: "Fix the nav" })).toBeInTheDocument();
    expect(screen.getByText("Ready")).toBeInTheDocument();
    expect(screen.getByText("a1b2c3d")).toBeInTheDocument();
    // The duration alone on screen; "Took" is there for screen readers.
    expect(screen.getByText("1m 20s")).toBeInTheDocument();
    expect(screen.getByText("1m 20s").parentElement).toHaveTextContent("Took 1m 20s");
    expect(screen.getByRole("link", { name: /portfolio\.ada\.workers\.dev/ })).toHaveAttribute(
      "href",
      "https://portfolio.ada.workers.dev/",
    );
    expect(screen.getByRole("link", { name: /View run on GitHub/ })).toBeInTheDocument();
    expect(screen.getByRole("log", { name: "Build log" })).toHaveTextContent("Build failed");
  });

  it("names a short link in full, and shows that name when it gets focus", async () => {
    render(
      <DeploymentDetail
        deployment={dep({ id: "d2" })}
        log={[]}
        links={[
          {
            label: "Dashboard",
            icon: "cloudflare",
            name: "Open the Cloudflare dashboard",
            href: "https://dash.cloudflare.com/",
          },
        ]}
        now={NOW}
      />,
    );
    const link = screen.getByRole("link", { name: "Open the Cloudflare dashboard" });
    expect(link).toHaveTextContent("Dashboard");
    // Tab past the site's own link to it.
    await userEvent.tab();
    await userEvent.tab();
    expect(link).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Open the Cloudflare dashboard");
  });

  it("asks before rolling back, and rolls back only on confirm", async () => {
    let finish = () => {};
    const onRollback = vi.fn(() => new Promise<void>((r) => (finish = r)));
    render(
      <DeploymentDetail
        deployment={dep({ id: "d2" })}
        log={[]}
        onRollback={onRollback}
        rollbackSummary="All traffic to portfolio goes to version ver-1."
        now={NOW}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Rollback" }));
    const dialog = screen.getByRole("dialog", { name: "Roll back Live to this deployment?" });
    expect(dialog).toHaveTextContent("All traffic to portfolio goes to version ver-1.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onRollback).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Rollback" }));
    await userEvent.click(screen.getByRole("button", { name: "Roll back" }));
    expect(onRollback).toHaveBeenCalledWith(expect.objectContaining({ id: "d2" }));
    expect(screen.getByRole("button", { name: "Roll back" })).toHaveAttribute("aria-busy", "true");
    finish();
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes the confirm with Escape, and keeps it open with the error when rollback fails", async () => {
    const onRollback = vi.fn().mockRejectedValue(new Error("The token can't do this."));
    render(<DeploymentDetail deployment={dep({})} log={[]} onRollback={onRollback} now={NOW} />);
    await userEvent.click(screen.getByRole("button", { name: "Rollback" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Rollback" }));
    await userEvent.click(screen.getByRole("button", { name: "Roll back" }));
    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent(
      "The token can't do this.",
    );
  });

  it("can't roll back to what is already live, or to a preview", () => {
    const { rerender } = render(
      <DeploymentDetail deployment={dep({ isLive: true })} log={[]} onRollback={vi.fn()} now={NOW} />,
    );
    expect(screen.getByRole("button", { name: "Rollback" })).toBeDisabled();
    rerender(
      <DeploymentDetail deployment={dep({ isProduction: false })} log={[]} onRollback={vi.fn()} now={NOW} />,
    );
    expect(screen.getByRole("button", { name: "Rollback" })).toBeDisabled();
  });

  it("redeploys a finished deployment, and goes back to the list", async () => {
    const onRedeploy = vi.fn();
    const onBack = vi.fn();
    render(
      <DeploymentDetail
        deployment={dep({ status: "failed" })}
        log={[]}
        onRedeploy={onRedeploy}
        onBack={onBack}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Redeploy" }));
    expect(onRedeploy).toHaveBeenCalledWith(expect.objectContaining({ status: "failed" }));
    await userEvent.click(screen.getByRole("button", { name: "All deployments" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("explains a log the host no longer keeps", () => {
    render(<DeploymentDetail deployment={dep({ logsAvailable: false })} log={[]} />);
    expect(screen.getByRole("log")).toHaveTextContent("Logs are kept for 90 days");
  });
});

describe("formatting", () => {
  it("formats times and durations compactly", () => {
    expect(relativeTime("2026-11-12T11:59:50Z", NOW)).toBe("Just now");
    expect(relativeTime("2026-11-12T11:55:00Z", NOW)).toBe("5 min ago");
    expect(relativeTime("2026-11-11T11:00:00Z", NOW)).toBe("Yesterday");
    expect(relativeTime("2026-11-09T12:00:00Z", NOW)).toBe("3 days ago");
    expect(relativeTime("2026-10-01T12:00:00Z", NOW)).toBe("1 Oct 2026");
    expect(formatDuration(8_000)).toBe("8s");
    expect(formatDuration(120_000)).toBe("2m");
    expect(formatDuration(3_900_000)).toBe("1h 5m");
    expect(formatDuration(null)).toBe("");
  });
});

describe("HostSetup's file changes", () => {
  it("shows each changed file open, as a Disclosure that a real press closes", async () => {
    render(<HostSetup review={() => GH_REVIEW} onApply={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "GitHub Pages" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Owner" }), "Ada");
    await userEvent.type(screen.getByRole("textbox", { name: "Repository" }), "portfolio");
    await userEvent.keyboard("{Enter}");
    const row = screen.getByRole("button", { name: /astro\.config\.mjs/ });
    expect(row).toHaveClass("hd");
    expect(row.closest(".w-hostfile")).toHaveClass("w-disclosure", "open");
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Changes to astro.config.mjs" })).toBeInTheDocument();
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: row },
      { keys: "[/MouseLeft]", target: row },
    ]);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Changes to astro.config.mjs" })).not.toBeInTheDocument();
  });
});
