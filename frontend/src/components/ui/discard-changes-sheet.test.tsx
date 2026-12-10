/**
 * A phone's sheet holding a form with changes (William, 10 Dec 2026: "when on mobile and i swipe a
 * form sheet away that has changes it can be unclear i have to click save or discard as i am
 * looking at the top of the screen"; then "could we make it center of screen and not full width?"):
 * a drag down or a tap outside asks in a small card in the screen's middle, the drag resisting the
 * finger; the footer's Cancel still asks in the footer.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";
import { useDiscardChanges } from "./discard-changes";
import { SHEET_DISMISS_MIN, sheetResisted } from "./use-sheet-drag";

vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => true }));

let clock = 0;
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});
afterEach(() => vi.restoreAllMocks());

function EditItem({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState("Axe");
  const close = () => {
    setOpen(false);
    onClose();
  };
  const discard = useDiscardChanges({ dirty: name !== "Axe", onClose: close });
  return (
    <BottomSheet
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
    </BottomSheet>
  );
}

const at = (clientX: number, clientY: number) => {
  const point = [{ clientX, clientY }];
  return { touches: point, changedTouches: point };
};

const sheet = () => document.querySelector<HTMLElement>("[data-surface]")!;

/** A slow finger down the title by `distance`; answers the sheet's offset before letting go. */
function dragDown(distance: number) {
  const title = screen.getByRole("heading", { name: "Edit item" });
  fireEvent.touchStart(title, at(0, 400));
  for (const step of [0.25, 0.5, 0.75, 1]) {
    clock += 200;
    fireEvent.touchMove(title, at(0, 400 + distance * step));
  }
  const held = sheet().style.transform;
  clock += 10;
  act(() => {
    fireEvent.touchEnd(title, at(0, 0));
  });
  return held;
}

const question = () => screen.getByRole("alertdialog", { name: "Discard your changes?" });

function expectAskedInTheMiddle() {
  expect(question().closest("[data-surface-ask]")).not.toBeNull();
  expect(sheet()).not.toContainElement(question());
  expect(within(question()).getByRole("button", { name: "Keep editing" })).toHaveFocus();
}

const typeAName = () =>
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Pike" } });

describe("A sheet whose form holds changes", () => {
  it("resists a drag down, then asks in a card in the screen's middle", () => {
    render(<EditItem />);
    typeAName();

    const travel = SHEET_DISMISS_MIN + 100;
    const held = dragDown(travel);

    expect(held).toBe(`translateY(${sheetResisted(travel)}px)`);
    expect(sheetResisted(travel)).toBeLessThan(travel / 2);
    expect(sheet()).toBeInTheDocument();
    expect(sheet().style.transform).toBe("");
    expectAskedInTheMiddle();
  });

  it("asks in a card in the screen's middle on a tap outside", () => {
    render(<EditItem />);
    typeAName();

    act(() => {
      fireEvent.click(screen.getByTestId("surface-scrim"));
    });

    expectAskedInTheMiddle();
  });

  it("asks in its footer from the footer's Cancel", () => {
    render(<EditItem />);
    typeAName();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(question().closest("footer")).not.toBeNull();
    expect(question().closest("[data-surface-ask]")).toBeNull();
  });

  it("closes on Discard, and Keep editing keeps the form as it was", () => {
    const onClose = vi.fn();
    render(<EditItem onClose={onClose} />);
    typeAName();

    dragDown(SHEET_DISMISS_MIN + 100);
    fireEvent.click(within(question()).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Pike");

    dragDown(SHEET_DISMISS_MIN + 100);
    fireEvent.click(within(question()).getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("follows the finger and closes with nothing to lose", () => {
    const onClose = vi.fn();
    render(<EditItem onClose={onClose} />);

    const held = dragDown(SHEET_DISMISS_MIN + 100);

    expect(held).toBe(`translateY(${SHEET_DISMISS_MIN + 100}px)`);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
