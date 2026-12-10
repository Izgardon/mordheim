import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { BottomSheet } from "./bottom-sheet";
import { SearchSelect } from "./search-select";

const OPTIONS = [
  { id: 1, title: "Adventurers" },
  { id: 2, title: "Albion Barbarians" },
];

function Harness({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        setOpen(next);
      }}
      title="New warband"
    >
      <SearchSelect label="Warband type" options={OPTIONS} value={null} onChange={vi.fn()} />
    </BottomSheet>
  );
}

/** A tap on the scrim as a browser sends it: the press (which takes the focus off the field), then its click. */
const tapOutside = () => {
  const scrim = screen.getByTestId("surface-scrim");
  fireEvent.pointerDown(scrim);
  act(() => (document.activeElement as HTMLElement | null)?.blur());
  fireEvent.click(scrim);
};

// William, 10 Dec 2026: a warband type's list open in the New warband sheet had "no way to close it
// without closing the entire modal ... Can we hierarchy the clicks"
describe("A tap outside a sheet with a list open", () => {
  it("closes the list only, and the next tap closes the sheet", () => {
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    act(() => screen.getByRole("combobox", { name: "Warband type" }).focus());
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    tapOutside();

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "New warband" })).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    tapOutside();

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets the first tap outside after a pick close the sheet", () => {
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    act(() => screen.getByRole("combobox", { name: "Warband type" }).focus());

    const option = screen.getByRole("option", { name: "Albion Barbarians" });
    fireEvent.pointerDown(option);
    fireEvent.click(option);
    tapOutside();

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
