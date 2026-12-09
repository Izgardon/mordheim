/**
 * Settings → Archived (William, 9 Dec 2026: "a campaigns setting section called archived that
 * shows (if one exists) a dropdown for each type (items, skills etc) with the archived things
 * underneath to be restored from"): a row per kind with its count, folding open to its entries,
 * each restored through its kind's own `restore/`, after which it leaves the list and the kind's
 * lists are read again.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { queryKeys } from "@/lib/query-keys";
import { campaignFor, campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import ArchivedSection from "./ArchivedSection";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const campaign = campaignSummary();
const ARCHIVED = `GET /campaigns/${campaign.id}/catalogue/archived/`;

const AXE = { id: 3, name: "Axe", line: "Weapon", book: true, archived_at: "2026-12-01T10:00:00Z" };
const CHARM = { id: 4, name: "Charm", line: "Miscellaneous", book: false, archived_at: null };
const AMBUSH = { id: 9, name: "Ambush", line: "", book: false, archived_at: null };
const archive = () => ({
  kinds: [
    { kind: "items", label: "Wargear", lists: ["items"], entries: [AXE, CHARM] },
    { kind: "skills", label: "Skills", lists: ["skills", "skill_groups"], entries: [AMBUSH] },
  ],
});

beforeEach(() => {
  fakeApi.reset();
  vi.mocked(toast.success).mockClear();
  fakeApi.on(ARCHIVED, archive());
});

const open = async (label: string) =>
  setupUser().click(await screen.findByRole("button", { name: new RegExp(`^${label}`) }));

describe("Settings → Archived", () => {
  it("lists a row per kind with its count, opening to its entries", async () => {
    renderWithQueryClient(<ArchivedSection campaign={campaign} />);

    expect(await screen.findByRole("button", { name: /^Wargear\s*2 entries/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Skills\s*1 entry/ })).toBeVisible();
    await open("Wargear");
    const items = screen.getByRole("list", { name: "Archived wargear" });
    expect(within(items).getByText("Weapon · Book · 01/12/26")).toBeVisible();
    expect(within(items).getByText("Miscellaneous")).toBeVisible();
  });

  it("restores a book entry for this campaign and the campaign's own by its id, each leaving the list", async () => {
    fakeApi.on("POST /items/3/restore/", { id: 3 });
    const { queryClient } = renderWithQueryClient(<ArchivedSection campaign={campaign} />);
    const items = queryKeys.campaign.catalogue(campaign.id, "items");
    queryClient.setQueryData(items, []);

    await open("Wargear");
    fakeApi.on(ARCHIVED, {
      kinds: [{ kind: "items", label: "Wargear", lists: ["items"], entries: [CHARM] }],
    });
    await setupUser().click(screen.getByRole("button", { name: "Restore Axe" }));

    await waitFor(() => expect(screen.queryByText("Axe")).toBeNull());
    expect(fakeApi.bodyOf("POST /items/3/restore/")).toEqual({ campaign_id: campaign.id });
    expect(toast.success).toHaveBeenCalledWith("Axe is back.");
    expect(queryClient.getQueryState(items)?.isInvalidated).toBe(true);
    // the archive is read again: the server's answer now holds no skills
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Skills/ })).toBeNull());
  });

  it("restores the campaign's own entry with no campaign named", async () => {
    fakeApi.on("POST /skills/9/restore/", { id: 9 });
    renderWithQueryClient(<ArchivedSection campaign={campaign} />);

    await open("Skills");
    await setupUser().click(screen.getByRole("button", { name: "Restore Ambush" }));

    await waitFor(() => expect(fakeApi.countOf("POST /skills/9/restore/")).toBe(1));
    expect(fakeApi.bodyOf("POST /skills/9/restore/")).toBeUndefined();
  });

  it("shows the archive without Restore to a member who doesn't edit the catalogue", async () => {
    renderWithQueryClient(
      <ArchivedSection campaign={campaignFor("player", { permissions: [] })} />
    );

    await open("Wargear");
    expect(screen.getByText("Charm")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Restore/ })).toBeNull();
  });

  it("says so when nothing is archived", async () => {
    fakeApi.on(ARCHIVED, { kinds: [] });
    renderWithQueryClient(<ArchivedSection campaign={campaign} />);

    expect(await screen.findByText("Nothing archived.")).toBeVisible();
  });
});
