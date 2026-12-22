import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import AftermathNav from "./AftermathNav";

const show = (props: Partial<Parameters<typeof AftermathNav>[0]> = {}) => {
  const handlers = {
    onBack: vi.fn(),
    onGo: vi.fn(),
    onApply: vi.fn().mockResolvedValue(undefined),
  };
  render(
    <MemoryRouter>
      <AftermathNav
        tab="injuries"
        locked={false}
        busy={false}
        applying={false}
        upkeepGold={0}
        isMobile={false}
        warbandPath="/campaigns/1/warband"
        {...handlers}
        {...props}
      />
    </MemoryRouter>
  );
  return handlers;
};

describe("AftermathNav", () => {
  // William, 29 Nov 2026: "uneditable after clicking next, maybe with confirmations"
  it("asks before Next locks a step in, and applies it only once confirmed", async () => {
    const user = setupUser();
    const { onApply } = show();
    await user.click(screen.getByRole("button", { name: /Next: Experience/ }));
    expect(screen.getByText("Lock in your injuries?")).toBeVisible();
    expect(screen.getByText("You can't change them here after.")).toBeVisible();
    // asked in place of the bar, no dialog over the page (William, 7 Dec 2026)
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: /Next: Experience/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Not yet" }));
    expect(onApply).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Next: Experience/ }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: /Next: Experience/ }));
    await user.click(screen.getByRole("button", { name: "Lock in" }));
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("says the upkeep the last step pays", async () => {
    const user = setupUser();
    show({ tab: "explore", upkeepGold: 35 });
    await user.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByText(/Upkeep is paid now: 35 gc\./)).toBeVisible();
  });

  // locking in with dice still to roll said nothing of them
  it("says first what hasn't been rolled, and still locks in", async () => {
    const user = setupUser();
    const { onApply } = show({ unrolled: "Not rolled yet: Felix." });
    await user.click(screen.getByRole("button", { name: /Next: Experience/ }));
    expect(
      screen.getByText("Not rolled yet: Felix. You can't change them here after.")
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Lock in" }));
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("only moves on from a step already locked in", async () => {
    const user = setupUser();
    const { onGo, onApply } = show({ tab: "explore", locked: true });
    await user.click(screen.getByRole("button", { name: "To warband" }));
    expect(onGo).toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.queryByText(/Lock in/)).toBeNull();
  });
});
