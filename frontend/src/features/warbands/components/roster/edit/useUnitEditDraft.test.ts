import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { createQueryWrapper } from "@/test/query-test-utils";
import { makeHero } from "@/test/warband-fixtures";

import { statsPayload, useUnitEditDraft } from "./useUnitEditDraft";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("../../../api/warband-cache", () => ({ useWarbandCacheUpdate: () => () => undefined }));

describe("statsPayload", () => {
  it("saves an empty stat box as 0 and an empty save as none", () => {
    const stats = statsPayload({
      movement: "",
      weapon_skill: "4",
      ballistic_skill: null,
      strength: 3,
      armour_save: "",
    });
    expect(stats).toMatchObject({
      movement: 0,
      weapon_skill: "4",
      ballistic_skill: 0,
      strength: "3",
      toughness: 0,
      leadership: 0,
      armour_save: null,
    });
  });

  it("sends a typed save as typed for the server to read, a dash as none", () => {
    const saves = ["5", " 4+ ", "-"].map(
      (typed) => statsPayload({ armour_save: typed }).armour_save
    );
    expect(saves).toEqual(["5", "4+", null]);
  });
});

describe("statsPayload with written values", () => {
  it("sends a written stat as typed for the server to read", () => {
    const stats = statsPayload({
      attacks: "1(2)",
      weapon_skill: " D6 ",
      strength: "-",
      toughness: "3",
    });
    expect(stats).toMatchObject({
      attacks: "1(2)",
      weapon_skill: "D6",
      strength: "-",
      toughness: "3",
    });
  });
});

describe("useUnitEditDraft's save", () => {
  beforeEach(() => fakeApi.reset());

  it("edits a written stat as it shows, its number then its text, and saves it so", async () => {
    fakeApi.on("POST /warbands/9/heroes/batch/", { units: [], summary: {} });
    const hero = makeHero({ id: 5, attacks: 2, strength: 3, written_stats: { attacks: "(2)" } });
    const { result } = renderHook(() => useUnitEditDraft({ kind: "hero", unit: hero }, 1, 9), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.draft.attacks).toBe("2(2)");
    act(() => result.current.set("strength", "4"));
    await act(() => result.current.save());

    const body = fakeApi.bodyOf("POST /warbands/9/heroes/batch/") as {
      update: Record<string, unknown>[];
    };
    expect(body.update[0].strength).toBe("4");
    expect(body.update[0]).not.toHaveProperty("attacks"); // left alone, so not sent
  });

  it("keeps a save that armour bought from its Add item moved while the form was open", async () => {
    fakeApi.on("POST /warbands/9/heroes/batch/", { units: [], summary: {} });
    const before = makeHero({ id: 5, armour_save: null });
    const { result, rerender } = renderHook(
      ({ hero }) => useUnitEditDraft({ kind: "hero", unit: hero }, 1, 9),
      { wrapper: createQueryWrapper(), initialProps: { hero: before } }
    );

    // Heavy Armour and a Shield bought: the roster now holds 4+
    rerender({ hero: { ...before, armour_save: 4 } });
    expect(result.current.draft.armour_save).toBe(4);
    act(() => result.current.set("name", "Aldric"));
    await act(() => result.current.save());

    const body = fakeApi.bodyOf("POST /warbands/9/heroes/batch/") as {
      update: Record<string, unknown>[];
    };
    expect(body.update[0]).not.toHaveProperty("armour_save");
  });

  it("sends a save the player typed, even after the unit's moved", async () => {
    fakeApi.on("POST /warbands/9/heroes/batch/", { units: [], summary: {} });
    const before = makeHero({ id: 5, armour_save: null });
    const { result, rerender } = renderHook(
      ({ hero }) => useUnitEditDraft({ kind: "hero", unit: hero }, 1, 9),
      { wrapper: createQueryWrapper(), initialProps: { hero: before } }
    );

    act(() => result.current.set("armour_save", "5+"));
    rerender({ hero: { ...before, armour_save: 4 } });
    await act(() => result.current.save());

    const body = fakeApi.bodyOf("POST /warbands/9/heroes/batch/") as {
      update: Record<string, unknown>[];
    };
    expect(body.update[0].armour_save).toBe("5+");
  });
});
