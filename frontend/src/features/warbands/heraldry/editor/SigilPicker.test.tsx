import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { SigilPicker, findSigils } from "./SigilPicker";

describe("the sigil picker", () => {
  it("finds sigils by name or by the words they're known by, keeping their themes", () => {
    expect(
      findSigils("skull").map((group) => [group.name, group.sigils.map((s) => s.key)])
    ).toEqual([
      ["Death", ["skull", "horned_skull", "crowned_skull", "skull_and_bones", "beast_skull"]],
    ]);
    expect(findSigils("skaven")[0].sigils.map((sigil) => sigil.key)).toEqual(["rat"]);
    expect(findSigils("sea").map((group) => [group.name, group.sigils.map((s) => s.key)])).toEqual([
      ["Beasts", ["sea_serpent", "kraken"]],
      ["Arms", ["anchor", "ships_wheel"]],
    ]);
    expect(findSigils("").length).toBe(5);
    expect(findSigils("").flatMap((group) => group.sigils)).toHaveLength(81);
    expect(findSigils("manticore")).toEqual([]);
  });

  it("narrows the grid as he types and picks one with a tap", async () => {
    const user = setupUser();
    const onPick = vi.fn();
    renderWithQueryClient(<SigilPicker value="skull" onPick={onPick} />);
    const grid = screen.getByRole("radiogroup", { name: "Sigil" });
    expect(within(grid).getByRole("radio", { name: "Skull" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    await user.type(screen.getByRole("searchbox", { name: "Find a sigil" }), "ulric");
    expect(
      within(grid)
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("aria-label"))
    ).toEqual(["Wolf"]);
    await user.click(within(grid).getByRole("radio", { name: "Wolf" }));
    expect(onPick).toHaveBeenCalledWith("wolf");

    await user.clear(screen.getByRole("searchbox", { name: "Find a sigil" }));
    await user.type(screen.getByRole("searchbox", { name: "Find a sigil" }), "manticore");
    expect(screen.getByText("No sigil called that.")).toBeInTheDocument();
  });
});
