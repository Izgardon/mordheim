import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FeedLine } from "@/features/battles/utils/battle-feed";

import BattleFeed from "./BattleFeed";

const line = (id: number, text: string): FeedLine => ({
  id,
  round: 1,
  text,
  kill: false,
  voided: false,
  undoable: false,
});

describe("BattleFeed", () => {
  // William, 16 Dec 2026: "The page should scroll when I've reached the bottom of this container
  // though right?" The feed scrolls on its own and hands a scroll at its end on to the page; the
  // page's column keeps it from there, so it still can't pull the page to refresh.
  it("scrolls on its own and passes a scroll at its end on to the page", () => {
    render(<BattleFeed lines={[line(1, "Battle started")]} onUndo={vi.fn()} />);
    const list = screen.getByRole("list");
    expect(list.className).toMatch(/overflow-y-auto/);
    expect(list.className).not.toMatch(/overscroll/);
  });

  it("shows each line under its round", () => {
    render(<BattleFeed lines={[line(1, "Round 2 started")]} onUndo={vi.fn()} />);
    expect(screen.getByText("Round 2 started")).toBeInTheDocument();
    expect(screen.getByText("R1")).toBeInTheDocument();
  });
});
