import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../Button/Button";
import { Card, CardGroup } from "./Card";

describe("Card", () => {
  it("shows its header, body, footer and their actions, and isn't a control itself", async () => {
    const onOpen = vi.fn();
    render(
      <Card
        title="Push to Staging"
        description="Acme Studio's changes go to acme-studio.webflow.io."
        action={<Button size="sm">Push</Button>}
        footer="Pushed 2 min ago"
        footerActions={
          <Button size="sm" variant="ghost" onClick={onOpen}>
            Open
          </Button>
        }
      >
        3 files changed
      </Card>,
    );
    expect(screen.getByText("Push to Staging")).toBeInTheDocument();
    expect(screen.getByText("3 files changed")).toBeInTheDocument();
    expect(screen.getByText("Pushed 2 min ago")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    await press(screen.getByRole("button", { name: "Open" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("is a radio when selectable, chosen by a press, Space or Enter", async () => {
    const onSelect = vi.fn();
    render(<Card title="Draft only" selected={false} onSelect={onSelect} />);
    const card = screen.getByRole("radio", { name: "Draft only" });
    expect(card).toHaveAttribute("aria-checked", "false");
    expect(card).toHaveAttribute("tabindex", "0");
    await press(card);
    expect(onSelect).toHaveBeenCalledTimes(1);
    card.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(3);
  });

  it("doesn't choose a disabled card", async () => {
    const onSelect = vi.fn();
    render(<Card title="Send for me" selected={false} disabled onSelect={onSelect} />);
    const card = screen.getByRole("radio", { name: "Send for me" });
    expect(card).toHaveAttribute("aria-disabled", "true");
    await press(card);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

function PushMode() {
  const [mode, setMode] = useState("draft");
  return (
    <CardGroup label="Push mode">
      <Card title="Draft only" selected={mode === "draft"} onSelect={() => setMode("draft")} />
      <Card title="Push for me" selected={mode === "push"} onSelect={() => setMode("push")} />
      <Card title="Ask each time" selected={mode === "ask"} onSelect={() => setMode("ask")} />
    </CardGroup>
  );
}

describe("CardGroup", () => {
  it("is a radio group with one Tab stop, the chosen card", () => {
    render(<PushMode />);
    expect(screen.getByRole("radiogroup", { name: "Push mode" })).toBeInTheDocument();
    const [draft, push, ask] = screen.getAllByRole("radio");
    expect(draft).toHaveAttribute("tabindex", "0");
    expect(push).toHaveAttribute("tabindex", "-1");
    expect(ask).toHaveAttribute("tabindex", "-1");
  });

  it("moves to and chooses a card with the arrow keys, Home and End", async () => {
    render(<PushMode />);
    const draft = screen.getByRole("radio", { name: "Draft only" });
    const push = screen.getByRole("radio", { name: "Push for me" });
    const ask = screen.getByRole("radio", { name: "Ask each time" });
    await userEvent.tab();
    expect(draft).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(push).toHaveFocus();
    expect(push).toHaveAttribute("aria-checked", "true");
    expect(push).toHaveAttribute("tabindex", "0");
    expect(draft).toHaveAttribute("tabindex", "-1");
    await userEvent.keyboard("{End}");
    expect(ask).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(draft).toHaveFocus();
    expect(draft).toHaveAttribute("aria-checked", "true");
  });

  it("chooses a card pressed with the pointer", async () => {
    render(<PushMode />);
    await press(screen.getByRole("radio", { name: "Ask each time" }));
    expect(screen.getByRole("radio", { name: "Ask each time" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Draft only" })).toHaveAttribute("aria-checked", "false");
  });
});

async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}
