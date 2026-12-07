import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { bestiaryEntry, warhorse } from "@/test/catalogue-fixtures";

import BeastPrice from "./BeastPrice";

// 7 Dec 2026 audit: a phone's Bestiary row showed no price, though the list sorts by cost
describe("BeastPrice", () => {
  it("shows the store's price over its rarity, as a Wargear row does", () => {
    render(<BeastPrice entry={warhorse} />);
    expect(screen.getByText("80 gc")).toBeInTheDocument();
    expect(screen.getByText("Rare 11")).toBeInTheDocument();
  });

  it("says Common for a beast of no rarity, and Not sold for one the store never sells", () => {
    const { unmount } = render(<BeastPrice entry={bestiaryEntry()} />);
    expect(screen.getByText("15 gc")).toBeInTheDocument();
    expect(screen.getByText("Common")).toBeInTheDocument();
    unmount();
    render(<BeastPrice entry={bestiaryEntry({ available_in_shop: false })} />);
    expect(screen.getByText("Not sold")).toBeInTheDocument();
  });
});
