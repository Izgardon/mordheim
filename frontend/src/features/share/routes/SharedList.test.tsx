/** A shared warband list's public page: the list as Reference → Warband lists shows it, to anyone. */
import { screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";

import type { PublicList } from "../types";
import SharedList from "./SharedList";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/features/auth/hooks/use-auth", () => ({ useAuth: () => ({ token: null }) }));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => true }));

const fighter = (id: number, key: string, kind: string, name: string) => ({
  id,
  key,
  kind,
  name,
  plural: `${name}s`,
  race: "Human",
  cost: 35,
  starting_xp: 8,
  min_count: 0,
  max_count: 2,
  group_min: kind === "henchman" ? 1 : null,
  group_max: kind === "henchman" ? 5 : null,
  movement: 4,
  weapon_skill: 4,
  ballistic_skill: 3,
  strength: 3,
  toughness: 3,
  wounds: 1,
  initiative: 3,
  attacks: 1,
  leadership: 7,
  written_stats: {},
  skill_types: ["Combat"],
  spell_types: [],
  gains_xp: true,
  promotable: true,
  is_leader: false,
  caster: "No",
  spell_picks: null,
  large: false,
  variant_changes: {},
  fixed_kit: "",
  lists: [],
  rules: [],
  skills: [],
  spells: [],
});

const LIST = {
  kind: "list",
  share_code: "NITE2345",
  setting_id: null,
  name: "Night Watch",
  slug: "night-watch",
  starting_gold: 500,
  gold: 500,
  max_models: 15,
  most_warriors: 15,
  variants: [],
  source: "",
  link_url: "",
  types: [{ id: 10, name: "Reiklanders", variant: "" }],
  rules: [
    {
      id: 1,
      title: "Watchful",
      description: "Never surprised.",
      variant: "",
      warband_type_id: null,
    },
  ],
  lists: [],
  fighters: [
    fighter(7, "captain", "hero", "Captain"),
    fighter(8, "warriors", "henchman", "Warrior"),
  ],
  upgrades: [],
} as unknown as PublicList;

const open = (code: string) =>
  renderWithQueryClient(
    <MemoryRouter initialEntries={[`/l/${code}`]}>
      <Routes>
        <Route path="/l/:code" element={<SharedList />} />
      </Routes>
    </MemoryRouter>
  );

describe("SharedList", () => {
  beforeEach(() => fakeApi.reset());

  it("shows the list to anyone", async () => {
    fakeApi.on("GET /public/lists/NITE2345/", LIST);
    open("NITE2345");
    expect(await screen.findByRole("heading", { name: "Night Watch" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in to copy it" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Watchful/ })).toBeInTheDocument();
    expect(
      within(screen.getByRole("article", { name: "Captain" })).getByText(/35 gc/)
    ).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Warrior" })).toBeInTheDocument();
  });

  it("says when the code shares nothing", async () => {
    fakeApi.fail("GET /public/lists/GONE2345/", new ApiError("Not found", 404, null));
    open("GONE2345");
    expect(await screen.findByText("This list isn't shared any more.")).toBeInTheDocument();
  });
});
