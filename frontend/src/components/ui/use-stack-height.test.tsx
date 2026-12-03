import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BottomSheet } from "./bottom-sheet";
import { Dialog, DialogContent, DialogTitle } from "./dialog";

// jsdom lays nothing out: every sheet and modal reads as 480 px tall
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(480);
});
afterEach(() => vi.restoreAllMocks());

const sheet = (title: string) => (
  <BottomSheet open onOpenChange={() => {}} title={title}>
    <p>{title} body</p>
  </BottomSheet>
);

const modal = (title: string) => (
  <Dialog open>
    <DialogContent aria-describedby={undefined}>
      <DialogTitle>{title}</DialogTitle>
    </DialogContent>
  </Dialog>
);

describe("a sheet or modal opened over another", () => {
  it("is at least as tall as the sheet under it", () => {
    render(
      <>
        {sheet("Store")}
        {sheet("Discard changes?")}
      </>
    );
    const [under, over] = screen.getAllByRole("dialog", { hidden: true });
    expect(under.style.minHeight).toBe("");
    expect(over.style.minHeight).toBe("480px");
  });

  it("is at least as tall as the modal under it", () => {
    render(
      <>
        {modal("Edit hero")}
        {modal("Discard changes?")}
      </>
    );
    const [under, over] = screen.getAllByRole("dialog", { hidden: true });
    const body = (dialog: HTMLElement) => dialog.firstElementChild as HTMLElement;
    expect(body(under).style.minHeight).toBe("");
    expect(body(over).style.minHeight).toBe("480px");
  });

  it("takes nothing from one of another kind", () => {
    render(
      <>
        {modal("Edit hero")}
        {sheet("Pick a skill")}
      </>
    );
    const [, over] = screen.getAllByRole("dialog", { hidden: true });
    expect(over.style.minHeight).toBe("");
  });
});
