import { QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { applyWarbandUpdate, isWarbandQuery, mergeById, mergeStash } from "./warband-cache";
import { mergeSheetWarband, sheetWarband, splitWarbandPatch } from "./warband-queries";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "@/test/query-test-utils";

import type { Query } from "@tanstack/react-query";
import type { WarbandSheet } from "../types/warband-sheet";
import type { Warband } from "../types/warband-types";

const api = vi.hoisted(() => ({ getWarbandSummary: vi.fn(), getWarbandHealth: vi.fn() }));
vi.mock("./warbands-api", () => api);

const queryWithKey = (queryKey: readonly unknown[]) => ({ queryKey }) as unknown as Query;

const capabilities = {
  edit: true,
  level_up: true,
  manage_items: true,
  edit_backstory: true,
  delete: true,
  edit_catalogue: false,
};

const makeSheet = (): WarbandSheet =>
  ({
    warband: { id: 9, name: "Wolves", warband_type: null },
    summary: { gold: 100, rating: 90 },
    capabilities,
    heroes: [
      { id: 1, name: "Aldric", xp: 3 },
      { id: 2, name: "Gunther", xp: 0 },
    ],
    henchmen_groups: [{ id: 5, name: "Knives", xp: 1 }],
    hirelings: [],
  }) as unknown as WarbandSheet;

beforeEach(() => {
  vi.clearAllMocks();
  api.getWarbandHealth.mockResolvedValue({ health: [] });
});

describe("warband query keys", () => {
  it("nest under the campaign and, per warband, under one warband prefix", () => {
    const campaign = queryKeys.campaign.all(7);
    const warband = queryKeys.campaign.warband(7, 9);
    const perWarband = [
      queryKeys.campaign.warbandSheet(7, 9),
      queryKeys.campaign.warbandSummary(7, 9),
      queryKeys.campaign.warbandStash(7, 9),
    ];
    for (const key of [queryKeys.campaign.myWarband(7), ...perWarband]) {
      expect(key.slice(0, campaign.length)).toEqual([...campaign]);
    }
    for (const key of perWarband) {
      expect(key.slice(0, warband.length)).toEqual([...warband]);
    }
  });
});

describe("isWarbandQuery", () => {
  it("matches one warband's keys in any campaign, narrowed by path", () => {
    const sheet = isWarbandQuery(9, "sheet");
    expect(sheet(queryWithKey(queryKeys.campaign.warbandSheet(7, 9)))).toBe(true);
    expect(sheet(queryWithKey(queryKeys.campaign.warbandSheet(3, 9)))).toBe(true);
    expect(sheet(queryWithKey(queryKeys.campaign.warbandSheet(7, 10)))).toBe(false);
    expect(sheet(queryWithKey(queryKeys.campaign.warbandStash(7, 9)))).toBe(false);
    expect(sheet(queryWithKey(queryKeys.campaign.myWarband(7)))).toBe(false);
  });
});

describe("mergeById", () => {
  it("drops removed rows, merges incoming rows over cached ones and appends new ones", () => {
    const current = [
      { id: 1, name: "A", xp: 1 },
      { id: 2, name: "B", xp: 2 },
    ];

    expect(
      mergeById(
        current,
        [
          { id: 1, name: "A2", xp: 1 },
          { id: 3, name: "C", xp: 0 },
        ],
        [2]
      )
    ).toEqual([
      { id: 1, name: "A2", xp: 1 },
      { id: 3, name: "C", xp: 0 },
    ]);
    expect(mergeById(current)).toBe(current);
  });
});

describe("splitWarbandPatch and mergeSheetWarband", () => {
  it("puts summary fields in the summary part and the rest in the warband part", () => {
    const patch = { name: "Wolves", warband_type: null, gold: 40, rating: 120, resources: [] };

    expect(splitWarbandPatch(patch as Partial<Warband>)).toEqual({
      warband: { name: "Wolves", warband_type: null },
      summary: { gold: 40, rating: 120, resources: [] },
    });
  });

  it("merges a patch into the sheet's warband and summary", () => {
    const sheet = makeSheet();

    const merged = mergeSheetWarband(sheet, { name: "Grey Wolves", gold: 60 });

    expect(merged.warband).toMatchObject({ id: 9, name: "Grey Wolves" });
    expect(merged.summary).toEqual({ gold: 60, rating: 90 });
    expect(mergeSheetWarband(sheet, { backstory: "Once" }).summary).toBe(sheet.summary);
  });

  it("keeps a saved summary's roster counts in the summary, so the page shows them (decision 12)", () => {
    const sheet = { ...makeSheet(), summary: { gold: 100, hero_count: 1, unit_count: 4 } };

    const merged = mergeSheetWarband(sheet, { gold: 65, hero_count: 3, unit_count: 6 });

    expect(merged.summary).toEqual({ gold: 65, hero_count: 3, unit_count: 6 });
    expect(sheetWarband(merged)).toMatchObject({ hero_count: 3, unit_count: 6 });
  });
});

describe("applyWarbandUpdate", () => {
  const sheetKey = queryKeys.campaign.warbandSheet(7, 9);
  const seed = () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(sheetKey, makeSheet());
    queryClient.setQueryData(queryKeys.campaign.warbandStash(7, 9), [{ id: 50, quantity: 1 }]);
    return queryClient;
  };
  const sheetOf = (queryClient: ReturnType<typeof seed>) =>
    queryClient.getQueryData<WarbandSheet>(sheetKey) as WarbandSheet;

  it("merges unit and stash rows and a returned summary into the cached sheet", () => {
    const queryClient = seed();
    const before = sheetOf(queryClient);

    applyWarbandUpdate(queryClient, 9, {
      heroes: [{ id: 1, xp: 4 } as never],
      removedHeroIds: [2],
      stashItems: [{ id: 51, quantity: 2 } as never],
      removedStashItemIds: [50],
      summary: { gold: 80 },
    });

    const after = sheetOf(queryClient);
    expect(after.heroes).toEqual([{ id: 1, name: "Aldric", xp: 4 }]);
    expect(after.summary).toEqual({ gold: 80, rating: 90 });
    // Untouched parts keep their identity, so readers of them don't re-render.
    expect(after.henchmen_groups).toBe(before.henchmen_groups);
    expect(after.warband).toBe(before.warband);
    expect(queryClient.getQueryData(queryKeys.campaign.warbandStash(7, 9))).toEqual([
      { id: 51, quantity: 2 },
    ]);
    expect(api.getWarbandSummary).not.toHaveBeenCalled();
  });

  it("re-reads only the summary of a sheet on screen when no summary came back", async () => {
    const queryClient = seed();
    api.getWarbandSummary.mockResolvedValue({ gold: 70, rating: 95 });
    const fetchSheet = vi.fn(async () => makeSheet());

    // Nobody shows the sheet: it is only marked stale for the next visit.
    applyWarbandUpdate(queryClient, 9, { heroes: [{ id: 1, xp: 5 } as never] });
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(api.getWarbandSummary).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(sheetKey)?.isInvalidated).toBe(true);
    expect(sheetOf(queryClient).heroes[0]).toMatchObject({ xp: 5 });

    // The warband page shows it: its summary is re-read, not the whole sheet.
    queryClient.setQueryData(sheetKey, makeSheet());
    const page = new QueryObserver(queryClient, {
      queryKey: sheetKey,
      queryFn: fetchSheet,
      staleTime: Infinity,
    });
    const stopPage = page.subscribe(() => undefined);
    applyWarbandUpdate(queryClient, 9);
    await vi.waitFor(() => expect(sheetOf(queryClient).summary).toEqual({ gold: 70, rating: 95 }));
    expect(api.getWarbandSummary).toHaveBeenCalledTimes(1);
    expect(api.getWarbandSummary).toHaveBeenCalledWith(9);
    expect(fetchSheet).not.toHaveBeenCalled();
    stopPage();
  });

  it("re-reads again for a second write while the first write's read is on its way", async () => {
    const queryClient = seed();
    let answerFirst: (summary: unknown) => void = () => undefined;
    api.getWarbandSummary
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce({ gold: 100, rating: 120 });
    const page = new QueryObserver(queryClient, {
      queryKey: sheetKey,
      queryFn: async () => makeSheet(),
      staleTime: Infinity,
    });
    const stopPage = page.subscribe(() => undefined);

    applyWarbandUpdate(queryClient, 9);
    applyWarbandUpdate(queryClient, 9);
    answerFirst({ gold: 100, rating: 95 });

    await vi.waitFor(() => expect(sheetOf(queryClient).summary.rating).toBe(120));
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(api.getWarbandSummary).toHaveBeenCalledTimes(2);
    expect(sheetOf(queryClient).summary.rating).toBe(120);
    stopPage();
  });

  it("keeps the cached summary when the re-read fails", async () => {
    const queryClient = seed();
    api.getWarbandSummary.mockRejectedValue(new Error("offline"));
    const page = new QueryObserver(queryClient, {
      queryKey: sheetKey,
      queryFn: async () => makeSheet(),
      staleTime: Infinity,
    });
    const stopPage = page.subscribe(() => undefined);

    applyWarbandUpdate(queryClient, 9);

    await vi.waitFor(() => expect(api.getWarbandSummary).toHaveBeenCalled());
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(sheetOf(queryClient).summary).toEqual({ gold: 100, rating: 90 });
    stopPage();
  });
});

describe("applyWarbandUpdate and the health check", () => {
  // William, 9 Dec 2026: "needs attention banner doesnt update live on changes, atleast missing
  // henchmen item changes".
  const sheetKey = queryKeys.campaign.warbandSheet(7, 9);
  const kitGap = {
    code: "kit_gap",
    message: "Hans of Knives has no Sword.",
    target: { unit: "henchmen_group-5" },
  };
  const seed = () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(sheetKey, { ...makeSheet(), health: [kitGap] });
    return queryClient;
  };
  const healthOf = (queryClient: ReturnType<typeof seed>) =>
    queryClient.getQueryData<WarbandSheet>(sheetKey)?.health;
  const showSheet = (
    queryClient: ReturnType<typeof seed>,
    fetchSheet = vi.fn(async () => makeSheet())
  ) =>
    new QueryObserver(queryClient, {
      queryKey: sheetKey,
      queryFn: fetchSheet,
      staleTime: Infinity,
    }).subscribe(() => undefined);

  it("reads the lines again after a henchmen group's write, and only them", async () => {
    const queryClient = seed();
    const fetchSheet = vi.fn(async () => makeSheet());
    const stopPage = showSheet(queryClient, fetchSheet);

    applyWarbandUpdate(queryClient, 9, {
      henchmenGroups: [{ id: 5, name: "Knives", xp: 1 } as never],
      summary: { gold: 100 },
    });

    await vi.waitFor(() => expect(healthOf(queryClient)).toEqual([]));
    expect(api.getWarbandHealth).toHaveBeenCalledTimes(1);
    expect(api.getWarbandHealth).toHaveBeenCalledWith(9);
    expect(fetchSheet).not.toHaveBeenCalled();
    stopPage();
  });

  it("marks a sheet nobody shows stale, reading nothing", async () => {
    const queryClient = seed();

    applyWarbandUpdate(queryClient, 9, { summaryUnchanged: true });

    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(api.getWarbandHealth).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(sheetKey)?.isInvalidated).toBe(true);
    expect(healthOf(queryClient)).toEqual([kitGap]);
  });

  it("lets the later write's read win", async () => {
    const queryClient = seed();
    let answerFirst: (answer: unknown) => void = () => undefined;
    api.getWarbandHealth
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce({ health: [] });
    const stopPage = showSheet(queryClient);

    applyWarbandUpdate(queryClient, 9, { summaryUnchanged: true });
    applyWarbandUpdate(queryClient, 9, { summaryUnchanged: true });
    answerFirst({ health: [kitGap] });

    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(api.getWarbandHealth).toHaveBeenCalledTimes(2);
    expect(healthOf(queryClient)).toEqual([]);
    stopPage();
  });

  it("keeps the lines shown when the read fails", async () => {
    const queryClient = seed();
    api.getWarbandHealth.mockRejectedValue(new Error("offline"));
    const stopPage = showSheet(queryClient);

    applyWarbandUpdate(queryClient, 9, { summaryUnchanged: true });

    await vi.waitFor(() => expect(api.getWarbandHealth).toHaveBeenCalled());
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(healthOf(queryClient)).toEqual([kitGap]);
    stopPage();
  });
});

describe("mergeStash", () => {
  // weapon materials: a stash row is one item at one material, so the two never overwrite each other
  const plain = { id: 1, name: "Sword", material: "", quantity: 1 };
  const gromril = { id: 1, name: "Sword", material: "gromril", quantity: 1 };

  it("merges a row over the one of the same item and material", () => {
    expect(mergeStash([plain, gromril], [{ ...gromril, quantity: 3 }])).toEqual([
      plain,
      { ...gromril, quantity: 3 },
    ]);
  });

  it("appends a row of a material the stash held none of", () => {
    expect(mergeStash([plain], [gromril])).toEqual([plain, gromril]);
  });

  it("drops only the row named when one is gone", () => {
    expect(
      mergeStash([plain, gromril], undefined, undefined, [{ id: 1, material: "gromril" }])
    ).toEqual([plain]);
  });

  it("drops every row of an item when the stash holds no copy of it", () => {
    expect(mergeStash([plain, gromril], undefined, [1])).toEqual([]);
  });
});
