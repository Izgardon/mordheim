import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import { useDiscardChanges } from "./discard-changes";
import { ModalSheet } from "./modal-sheet";
import { SidePanel } from "./side-panel";

/** Start a battle, its note typed in, and Who plays whom opened from it. */
function StartBattle({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  const [pairings, setPairings] = useState(false);
  return (
    <SidePanel
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onClose();
      }}
      title="Start a battle"
      footer={<Button>Start battle</Button>}
    >
      <input aria-label="Scenario" defaultValue="" />
      <Button onClick={() => setPairings(true)}>Who plays whom</Button>
      <ModalSheet
        open={pairings}
        onOpenChange={setPairings}
        kicker="Pairings"
        title="Who plays whom"
      >
        <p>Anna v Jorg</p>
        <Button onClick={() => setPairings(false)}>Pick</Button>
      </ModalSheet>
    </SidePanel>
  );
}

describe("A surface opened inside another", () => {
  // the iron plate (William, 9 Dec 2026): a pushed view slides in over the one under it, once
  it("slides a pushed view in, and drops the move once it lands", async () => {
    const user = userEvent.setup();
    render(<StartBattle />);
    const spy = pretendAnimating("plate-in-right");
    await user.click(screen.getByRole("button", { name: "Who plays whom" }));

    const pane = screen.getByText("Anna v Jorg").closest("[data-surface-pane]")!;
    expect(pane).toHaveAttribute("data-pushing");
    fireEvent.animationEnd(pane);
    expect(pane).not.toHaveAttribute("data-pushing");
    spy.mockRestore();
  });

  it("takes over the same frame, with a way back naming the first", async () => {
    const user = userEvent.setup();
    render(<StartBattle />);

    await user.click(screen.getByRole("button", { name: "Who plays whom" }));

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Who plays whom" })).toBeVisible();
    expect(screen.getByText("Anna v Jorg")).toBeVisible();
    expect(screen.getByRole("button", { name: "Back to Start a battle" })).toBeVisible();
    // the first view is kept, out of sight
    expect(screen.getByRole("textbox", { name: "Scenario", hidden: true })).not.toBeVisible();
    expect(screen.queryByText("Pairings")).not.toBeInTheDocument();
  });

  it("goes back to the first view as it was left", async () => {
    const user = userEvent.setup();
    render(<StartBattle />);
    await user.type(screen.getByRole("textbox", { name: "Scenario" }), "Skirmish");
    await user.click(screen.getByRole("button", { name: "Who plays whom" }));

    await user.click(screen.getByRole("button", { name: "Back to Start a battle" }));

    expect(screen.queryByText("Anna v Jorg")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Scenario" })).toHaveValue("Skirmish");
    expect(screen.getByRole("button", { name: "Start battle" })).toBeVisible();
  });

  it("goes back on Escape, and the surface closes on the next", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<StartBattle onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Who plays whom" }));

    await user.keyboard("{Escape}");
    expect(screen.queryByText("Anna v Jorg")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with everything under it from the ×", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<StartBattle onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Who plays whom" }));

    await user.click(screen.getByRole("button", { name: "Close panel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/** A long form in a drawer: closing it with changes asks first. */
const closePanel = () => screen.getByRole("button", { name: "Close panel" });

function LongForm({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState("Axe");
  const close = () => {
    setOpen(false);
    onClose();
  };
  const discard = useDiscardChanges({ dirty: name !== "Axe", onClose: close });
  return (
    <SidePanel
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : discard.close())}
      title="Edit item"
      footer={
        <>
          <Button variant="secondary" onClick={discard.close}>
            Cancel
          </Button>
          <Button>Save</Button>
        </>
      }
    >
      <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
      {discard.confirm}
    </SidePanel>
  );
}

describe("A question raised inside a surface", () => {
  it("takes the footer in place: no second dialog", async () => {
    const user = userEvent.setup();
    render(<LongForm />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "s");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    const question = screen.getByRole("alertdialog", { name: "Discard your changes?" });
    expect(question.closest("footer")).not.toBeNull();
    expect(within(question).getByRole("button", { name: "Keep editing" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Save", hidden: true })).not.toBeVisible();
  });

  it("answers no on Keep editing or Escape, the form as it was", async () => {
    const user = userEvent.setup();
    render(<LongForm />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "s");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Axes");
  });

  it("closes on Discard", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<LongForm onClose={onClose} />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "s");
    await user.click(screen.getByRole("button", { name: "Close panel" }));

    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // William, 10 Dec 2026: asked where the close came from, then "could we make it center of screen
  // and not full width?"
  it.each([
    ["the ×", (user: ReturnType<typeof userEvent.setup>) => user.click(closePanel())],
    ["Escape", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}")],
    [
      "a click outside",
      (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByTestId("surface-scrim")),
    ],
  ])("asks in a card in the screen's middle when %s closes it", async (_, closeFromTop) => {
    const user = userEvent.setup();
    render(<LongForm />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "s");

    await closeFromTop(user);

    const question = screen.getByRole("alertdialog", { name: "Discard your changes?" });
    expect(question.closest("[data-surface-ask]")).not.toBeNull();
    expect(document.querySelector("[data-surface]")).not.toContainElement(question);
    expect(within(question).getByRole("button", { name: "Keep editing" })).toHaveFocus();

    await user.click(within(question).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit item" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Axes");
  });

  it("answers no to the card on a click outside it, the surface staying", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<LongForm onClose={onClose} />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "s");
    await user.click(closePanel());

    const scrims = document.querySelectorAll<HTMLElement>("[data-surface-scrim]");
    await user.click(scrims[scrims.length - 1]);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Edit item" })).toBeVisible();
  });

  it("keeps a refusal in it, still asking", () => {
    render(
      <SidePanel open onOpenChange={() => undefined} title="Edit item">
        <ConfirmDialog
          open
          onOpenChange={() => undefined}
          title="Delete item"
          description="Axe is deleted."
          confirmText="Delete"
          error="It's in use."
          onConfirm={() => undefined}
        />
      </SidePanel>
    );

    const question = screen.getByRole("alertdialog", { name: "Delete item" });
    expect(question).toHaveTextContent("Axe is deleted.");
    expect(within(question).getByRole("alert")).toHaveTextContent("It's in use.");
  });
});

describe("A view whose form asks first", () => {
  function StoreWithForm() {
    const [open, setOpen] = useState(true);
    const [adding, setAdding] = useState(false);
    return (
      <SidePanel open={open} onOpenChange={setOpen} title="Store">
        <Button onClick={() => setAdding(true)}>Add item</Button>
        {adding ? <AddItem onDone={() => setAdding(false)} /> : null}
      </SidePanel>
    );
  }
  function AddItem({ onDone }: { onDone: () => void }) {
    const [name, setName] = useState("");
    const discard = useDiscardChanges({ dirty: name !== "", onClose: onDone });
    return (
      <SidePanel open onOpenChange={(next) => (next ? null : discard.close())} title="New item">
        <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
        {discard.confirm}
      </SidePanel>
    );
  }

  it("asks in the screen's middle when the × closes everything, then closes all on Discard", async () => {
    const user = userEvent.setup();
    render(<StoreWithForm />);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Pike");

    await user.click(screen.getByRole("button", { name: "Close panel" }));
    const question = screen.getByRole("alertdialog", { name: "Discard your changes?" });
    expect(question).toBeVisible();
    expect(question.closest("[data-surface-ask]")).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("stays open when the question is answered no", async () => {
    const user = userEvent.setup();
    render(<StoreWithForm />);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Pike");
    await user.click(screen.getByRole("button", { name: "Close panel" }));

    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Pike");
    expect(screen.getByRole("heading", { name: "New item" })).toBeVisible();
  });
});

describe("A question raised from a page", () => {
  it("is a small modal of its own", () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Start the campaign"
        description="Everyone's warband is locked in."
        confirmText="Start"
        onConfirm={() => undefined}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Start the campaign" });
    expect(dialog).toHaveAttribute("data-surface", "modal");
    expect(within(dialog).getByRole("button", { name: "Start" })).toBeInTheDocument();
  });
});

describe("A modal's footer", () => {
  it("sits at the frame's foot, nothing under it", () => {
    render(
      <ModalSheet
        open
        onOpenChange={() => undefined}
        title="Who won?"
        footer={<Button>Save</Button>}
      >
        <p>Pick the winners.</p>
      </ModalSheet>
    );
    const footer = screen.getByRole("button", { name: "Save" }).closest("footer");
    expect(footer?.nextElementSibling).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
  });
});

// the campaign audit, 8 Dec 2026: the battle's footer-less sheets showed no way out on the web
describe("A modal with no footer", () => {
  it("still carries its close cross", () => {
    const onOpenChange = vi.fn();
    render(
      <ModalSheet open onOpenChange={onOpenChange} title="Battle menu">
        <p>Chat</p>
      </ModalSheet>
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
