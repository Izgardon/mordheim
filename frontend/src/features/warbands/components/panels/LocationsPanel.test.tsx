/**
 * The warband page's Locations panel reads the tree and never edits it (William, 7 Nov 2026), and
 * sends your heroes with Visit (William, 23 Nov 2026): nobody is picked at first and Visit
 * confirms (William, 1 Dec 2026), a pick outside the location's range warns and still goes.
 */
import { MemoryRouter } from "react-router-dom";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { campaignFor } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { hazards, makeGroup } from "@/test/location-fixtures";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";
import { makeHero } from "@/test/warband-fixtures";

import LocationsPanel from "./LocationsPanel";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const heroes = [
  makeHero({ id: 1, name: "Aldric", trading_action: false }),
  makeHero({ id: 2, name: "Bruno", trading_action: true }),
];

function renderPanel(canEdit: boolean) {
  fakeApi.on("GET /campaigns/1/", campaignFor("owner", { enable_locations: true }));
  fakeApi.on("GET /campaigns/1/location-groups/", [makeGroup()]);
  fakeApi.on("GET /campaigns/1/campaign-charts/", [hazards]);
  return renderWithQueryClient(
    <MemoryRouter>
      <LocationsPanel
        campaignId={1}
        warbandId={canEdit ? 9 : 0}
        heroes={heroes}
        canEdit={canEdit}
        open
        onOpenChange={() => undefined}
      />
    </MemoryRouter>
  );
}

const openAltar = async (user: ReturnType<typeof setupUser>) => {
  await user.click(await screen.findByRole("button", { name: /The Undercity/ }));
  await user.click(screen.getByRole("button", { name: /Altar of the Horned Rat/ }));
};

beforeEach(() => {
  fakeApi.reset();
});

describe("LocationsPanel", () => {
  it("never edits, and Go to page opens the Locations page", async () => {
    const user = setupUser();
    renderPanel(false);

    await openAltar(user);
    expect(screen.getByRole("link", { name: "Go to page" })).toHaveAttribute(
      "href",
      "/campaigns/1/locations"
    );
    expect(screen.queryByRole("button", { name: /^(Edit|Remove|Add)/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Visit" })).toBeNull();
  });

  it("puts Go to page beside the search and nests an open group's locations in its well (William, 6 Dec 2026)", async () => {
    const user = setupUser();
    renderPanel(false);

    const search = await screen.findByRole("searchbox", { name: "Search locations" });
    expect(screen.getByRole("link", { name: "Go to page" }).parentElement).toBe(
      search.parentElement
    );
    await user.click(await screen.findByRole("button", { name: /The Undercity/ }));
    const children = screen.getByRole("list", { name: "The Undercity locations" });
    expect(children).toBe(screen.getByTestId("group-locations"));
    expect(children).toHaveAttribute("data-nested");
    // plates bind the outer list alone, never the children's well
    expect(children.closest("[data-metal]")).not.toBe(children);
    expect(children.querySelector("[data-metal]")).toBeNull();
    // the open row's body names how far the well reaches: to its band and its right edge
    // (William, 7 Dec 2026: "reduce the loss of width between each dropdown")
    expect(children.closest(".\\[--nest-l\\:10px\\]")).toHaveClass("px-3", "[--nest-r:12px]");
  });

  it("picks nobody at first, and sends the hero picked once Visit is confirmed", async () => {
    const user = setupUser();
    fakeApi.on("POST /warbands/9/location-visits/", {
      heroes: [{ id: 2, trading_action: false }],
      message: "Bruno visited Altar of the Horned Rat.",
      warnings: [],
    });
    renderPanel(true);

    await openAltar(user);
    const picker = screen.getByRole("group", { name: "Heroes who go" });
    const bruno = within(picker).getByRole("button", { name: /Bruno/ });
    expect(bruno).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Visit" })).toBeDisabled();
    // spent reads as a style, not a word (William, 23 Nov 2026)
    const aldric = within(picker).getByRole("button", { name: /Aldric/ });
    expect(aldric).not.toHaveTextContent("spent");
    expect(aldric).toHaveClass("line-through", "border-dashed");
    expect(aldric).toHaveAccessibleDescription("Trading action spent");
    await user.click(bruno);
    await user.click(screen.getByRole("button", { name: "Visit" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Visit" })
    );

    await waitFor(() =>
      expect(fakeApi.bodyOf("POST /warbands/9/location-visits/")).toEqual({
        location_id: 4,
        hero_ids: [2],
      })
    );
  });

  it("warns when the pick is outside the location's range, and still sends them", async () => {
    const user = setupUser();
    fakeApi.on("POST /warbands/9/location-visits/", { heroes: [], message: "", warnings: [] });
    renderPanel(true);

    await openAltar(user);
    const picker = within(screen.getByRole("group", { name: "Heroes who go" }));
    await user.click(picker.getByRole("button", { name: /Aldric/ }));
    await user.click(picker.getByRole("button", { name: /Bruno/ }));
    expect(screen.getByText("Altar of the Horned Rat is for 1 hero.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Visit" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Visit" })
    );

    await waitFor(() =>
      expect(fakeApi.bodyOf("POST /warbands/9/location-visits/")).toEqual({
        location_id: 4,
        hero_ids: [1, 2],
      })
    );
  });
});
