import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { Menu } from "../Overlays/Overlays";
import { Select } from "../Select/Select";
import { ButtonGroup } from "./ButtonGroup";

function SplitPush({ onPush }: { onPush: (to: string) => void }) {
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  return (
    <ButtonGroup label="Push">
      <Button variant="primary" onClick={() => onPush("staging")}>
        Push to Staging
      </Button>
      <Button
        ref={more}
        variant="primary"
        icon="chevron-down"
        iconOnly
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Choose where to push
      </Button>
      {open && (
        <Menu
          anchor={more}
          label="Push to"
          onClose={() => setOpen(false)}
          onSelect={onPush}
          items={[
            { id: "staging", label: "Staging" },
            { id: "live", label: "Live" },
          ]}
        />
      )}
    </ButtonGroup>
  );
}

describe("ButtonGroup", () => {
  it("is a named group of the library's own buttons, each a Tab stop", async () => {
    render(
      <ButtonGroup label="History">
        <IconButton icon="undo" label="Undo" />
        <IconButton icon="redo-2" label="Redo" />
        <Button>Restore</Button>
      </ButtonGroup>,
    );
    const group = screen.getByRole("group", { name: "History" });
    expect(group).toContainElement(screen.getByRole("button", { name: "Undo" }));
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Redo" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Restore" })).toHaveFocus();
  });

  it("gives its size to members that don't set their own", () => {
    render(
      <ButtonGroup label="Zoom" size="sm">
        <Button>Fit</Button>
        <Button size="lg">Large</Button>
        <IconButton icon="zoom-in" label="Zoom in" />
      </ButtonGroup>,
    );
    expect(screen.getByRole("button", { name: "Fit" })).toHaveClass("sm");
    expect(screen.getByRole("button", { name: "Large" })).toHaveClass("lg");
    expect(screen.getByRole("button", { name: "Zoom in" })).toHaveClass("sm");
  });

  it("works as a split button: the main action, and a menu of the others", async () => {
    const onPush = vi.fn();
    render(<SplitPush onPush={onPush} />);
    await press(screen.getByRole("button", { name: "Push to Staging" }));
    expect(onPush).toHaveBeenLastCalledWith("staging");
    const more = screen.getByRole("button", { name: "Choose where to push" });
    await press(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    await press(screen.getByRole("menuitem", { name: "Live" }));
    expect(onPush).toHaveBeenLastCalledWith("live");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("takes a Select as a member", async () => {
    const onValueChange = vi.fn();
    render(
      <ButtonGroup label="Open">
        <Select label="Environment" options={["Staging", "Live"]} onValueChange={onValueChange} />
        <Button>Open</Button>
      </ButtonGroup>,
    );
    await press(screen.getByRole("button", { name: "Environment: Staging" }));
    await press(screen.getByRole("menuitemradio", { name: "Live" }));
    expect(onValueChange).toHaveBeenCalledWith("Live");
  });

  it("stacks its members when vertical", () => {
    render(
      <ButtonGroup label="Align" orientation="vertical">
        <Button>Top</Button>
        <Button>Bottom</Button>
      </ButtonGroup>,
    );
    expect(screen.getByRole("group", { name: "Align" })).toHaveClass("v");
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
