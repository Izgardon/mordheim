/**
 * Settings → Players: Remove shows on exactly the rows the server says the reader may remove
 * (`can_remove`), never worked out from roles here (the permissions audit, 29 Dec 2026).
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";

import PlayersSection from "./PlayersSection";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const member = (id: number, name: string, role: string, can_remove: boolean) => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  role,
  permissions: [],
  warband_id: null,
  warband_name: null,
  can_remove,
});

beforeEach(() => fakeApi.reset());

describe("the players list", () => {
  it("offers Remove only where the server allows it", async () => {
    const campaign = campaignSummary({
      role: "admin",
      capabilities: { view_members: true, remove_members: true },
    });
    fakeApi.on(`GET /campaigns/${campaign.id}/members/`, [
      member(2, "Ada", "admin", false),
      member(1, "Olga", "owner", false),
      member(3, "Pia", "player", true),
    ]);
    fakeApi.on(`GET /campaigns/${campaign.id}/permissions/`, []);

    renderWithQueryClient(<PlayersSection campaign={campaign} />);

    const pia = (await screen.findByText("Pia")).closest("li")!;
    expect(within(pia).getByRole("button", { name: /remove/i })).toBeInTheDocument();
    const ada = screen.getByText("Ada").closest("li")!;
    expect(within(ada).queryByRole("button", { name: /remove/i })).toBeNull();
  });
});
