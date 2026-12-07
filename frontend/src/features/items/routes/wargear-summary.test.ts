/** Wargear's summary line, in a file of its own so it reads apart from the orders' tests. */
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeItem } from "@/test/warband-fixtures";

import { useWargearRows } from "./wargear-rows";

const summary = (warbandName: string | null, onlyMine: boolean) =>
  renderHook(() =>
    useWargearRows({
      items: [makeItem({ id: 3, name: "Sword", type: "Weapon", subtype: "Melee" })],
      settings: new Map(),
      offers: null,
      warbandName,
      onlyMine,
      query: "",
      category: "all",
      setting: "all",
      sort: "name",
      openId: null,
    })
  ).result.current.summary;

// 7 Dec 2026 audit: it read "1 item shown, what The Black Eagles can buy"
describe("Wargear's summary", () => {
  it("says what the warband can buy plainly while the switch is on", () => {
    expect(summary("The Black Eagles", true)).toBe("1 item The Black Eagles can buy");
  });

  it("counts the items shown otherwise", () => {
    expect(summary("The Black Eagles", false)).toBe("1 item shown");
    expect(summary(null, false)).toBe("1 item shown");
  });
});
