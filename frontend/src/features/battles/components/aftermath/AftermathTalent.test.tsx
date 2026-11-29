import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { HenchmenGroup } from "@/features/warbands/types/warband-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { AftermathReadOnly } from "./aftermath-read-only";
import AftermathTalent from "./AftermathTalent";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const lads = {
  id: 4,
  name: "Marksmen",
  henchmen: [
    { id: 11, name: "Gamma", dead: false },
    { id: 12, name: "Delta", dead: false },
  ],
} as unknown as HenchmenGroup;
const talent = {
  campaignId: 1,
  warbandId: 9,
  groups: [lads],
  heroes: [],
  maxHeroes: 6,
  names: { 11: "Gamma", 12: "Delta" },
};
const TALENT = { id: "LGT", label: "The lad's got talent", at: 5, rolls: [5, 6] };

describe("AftermathTalent", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /warbands/9/henchmen-groups/4/promote/", { skill_lists: ["Combat"], pick: 1 });
  });

  // William, 29 Nov 2026, option a: the lad's got talent is resolved in the Experience tab
  it("picks who joins the heroes and his lists into the advance", async () => {
    const user = setupUser();
    const onChange = vi.fn();
    renderWithQueryClient(
      <AftermathTalent advance={TALENT} memberIds={[11, 12]} talent={talent} onChange={onChange} />
    );
    await user.click(screen.getByRole("button", { name: "Gamma" }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...TALENT,
      promote: { henchman_id: 11, skill_lists: [], dismiss_hero_id: null },
    });
    expect(await screen.findByRole("button", { name: "Combat" })).toBeVisible();
  });

  it("says who joins once locked in", () => {
    const promote = { henchman_id: 12, skill_lists: ["Combat"], dismiss_hero_id: null };
    renderWithQueryClient(
      <AftermathReadOnly.Provider value>
        <AftermathTalent
          advance={{ ...TALENT, promote }}
          memberIds={[11, 12]}
          talent={talent}
          onChange={vi.fn()}
        />
      </AftermathReadOnly.Provider>
    );
    expect(screen.getByText("Delta joins the heroes (Combat)")).toBeVisible();
  });
});
