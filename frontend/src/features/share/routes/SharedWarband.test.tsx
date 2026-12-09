/**
 * A shared warband's public page: anyone with the link reads its name, type, facts, rules and
 * units; signed out, Sign in to copy it comes back here; signed in, Copy to my workshop copies it
 * and opens the copy; a code that shares nothing says so.
 */
import { screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { PublicWarband } from "../types";
import SharedWarband from "./SharedWarband";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { warning: vi.fn(), error: vi.fn() }) }));
const auth = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("@/features/auth/hooks/use-auth", () => ({ useAuth: () => ({ token: auth.token }) }));

const PROFILE = {
  movement: 4,
  weapon_skill: 4,
  ballistic_skill: 4,
  strength: 3,
  toughness: 3,
  wounds: 1,
  initiative: 5,
  attacks: 1,
  leadership: 8,
  armour_save: 5,
  written_stats: {},
  effective_stats: null,
};
const DAGGER = {
  id: 55,
  name: "Dagger",
  material_name: "Dagger",
  type: "Weapon",
  subtype: "Melee",
  strength: "As user",
  range: "Close Combat",
  save: null,
  single_use: false,
  beast_kind: null,
  rules: [],
};

const WARBAND = {
  kind: "warband",
  share_code: "EAGL2345",
  name: "The Black Eagles",
  warband_type: "Reiklanders",
  banner: "",
  sigil: "",
  sigil_color: "",
  dice_color: "#2e8555",
  cost: 487,
  rating: 142,
  unit_count: 3,
  max_units: 15,
  rules: [{ title: "Reiklander Special rules", description: "Use the Captain's Leadership." }],
  item_names: { captain: { "55": "Jambiya" } },
  heroes: [
    {
      ...PROFILE,
      name: "Konrad Adler",
      unit_type: "Mercenary Captain",
      race_name: "Human",
      xp: 26,
      advances: ["+1 Initiative"],
      large: false,
      fighter_key: "captain",
      is_leader: true,
      caster: "No",
      items: [DAGGER, DAGGER],
      skills: [{ name: "Strike to Injure", description: "+1 to injury rolls." }],
      spells: [],
      specials: [],
    },
  ],
  henchmen_groups: [
    {
      ...PROFILE,
      name: "Reikland Bowmen",
      unit_type: "Marksman",
      race_name: "Human",
      xp: 3,
      advances: [],
      large: false,
      fighter_key: "marksmen",
      max_size: 5,
      no_level_ups: false,
      is_animal: false,
      beast_kind: null,
      source_beast_id: null,
      items: [DAGGER],
      skills: [],
      spells: [],
      specials: [],
      henchmen: [{ name: "Hans" }, { name: "Jorg" }],
    },
  ],
  hirelings: [],
} as unknown as PublicWarband;

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname}</p>;
}

const open = (code = "EAGL2345") =>
  renderWithQueryClient(
    <MemoryRouter initialEntries={[`/w/${code}`]}>
      <Routes>
        <Route path="/w/:code" element={<SharedWarband />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

describe("SharedWarband", () => {
  beforeEach(() => {
    fakeApi.reset();
    auth.token = null;
    fakeApi.on("GET /public/warbands/EAGL2345/", WARBAND);
  });

  it("shows the warband to anyone, its kit named as its list names it", async () => {
    open();
    expect(await screen.findByRole("heading", { name: "The Black Eagles" })).toBeInTheDocument();
    expect(screen.getByText("Reiklanders")).toBeInTheDocument();
    expect(screen.getByText("487")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reiklander Special rules/ })).toBeInTheDocument();
    const captain = screen.getByRole("article", { name: "Konrad Adler" });
    expect(within(captain).getByText("Jambiya (Dagger) ×2")).toBeInTheDocument();
    expect(within(captain).getByText("Mercenary Captain · Leader · Human")).toBeInTheDocument();
    expect(within(captain).getByText("XP 26")).toBeInTheDocument();
    const bowmen = screen.getByRole("article", { name: "Reikland Bowmen" });
    expect(within(bowmen).getByText("Hans, Jorg")).toBeInTheDocument();
    expect(within(bowmen).getByText("×2")).toBeInTheDocument();
  });

  it("asks a reader who is signed out to sign in, and comes back here after", async () => {
    const user = setupUser();
    open();
    await user.click(await screen.findByRole("link", { name: "Sign in to copy it" }));
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/$/);
  });

  it("copies it into my workshop and opens the copy", async () => {
    auth.token = "signed-in";
    fakeApi.on("POST /workshop/import/", {
      id: 7,
      campaign_id: 3,
      kind: "warband",
      name: "The Black Eagles",
      warnings: [],
    });
    const user = setupUser();
    open();
    await user.click(await screen.findByRole("button", { name: "Copy to my workshop" }));
    expect(await screen.findByTestId("where")).toHaveTextContent("/workshop/3/warbands/7");
    expect(fakeApi.requests()).toContainEqual({
      method: "POST",
      path: "/workshop/import/",
      body: { code: "EAGL2345" },
    });
  });

  it("says when the code shares nothing", async () => {
    fakeApi.fail("GET /public/warbands/GONE2345/", new ApiError("Not found", 404, null));
    open("GONE2345");
    expect(await screen.findByText("This warband isn't shared any more.")).toBeInTheDocument();
  });
});
