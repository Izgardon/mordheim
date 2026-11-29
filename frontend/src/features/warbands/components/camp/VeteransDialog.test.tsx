/**
 * Camp's Veterans: recruits join one of the warband's henchmen groups, never a new one (William,
 * 29 Nov 2026: "should not be able to create new groups here, should only be able to add to
 * groups"), listing its living members and adding each recruit with Add new, blank and named
 * before anything is sent ("it should be clear and intentional").
 */
import { useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { HenchmenGroup } from "../../types/warband-types";
import type { OpenCamp } from "./camp-types";
import VeteransDialog from "./VeteransDialog";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("../../api/warband-cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/warband-cache")>()),
  useWarbandCacheUpdate: () => () => undefined,
}));

const BATCH = "POST /warbands/9/henchmen-groups/batch/";

const group = (id: number, name: string, members: [string, boolean][], extra = {}) =>
  ({
    id,
    name,
    xp: 4,
    max_size: 5,
    hire_cost: 30,
    dead: false,
    updated_at: "2026-11-29T10:00:00Z",
    henchmen: members.map(([memberName, dead], index) => ({
      id: id * 10 + index,
      name: memberName,
      dead,
      kills: 0,
    })),
    ...extra,
  }) as unknown as HenchmenGroup;

const GROUPS = [
  group(1, "Thugs", [
    ["Otto", false],
    ["Hans", false],
    ["Karl", true],
  ]),
  group(2, "Fallen", [["Pieter", true]]),
  group(3, "Wardogs", [["Wardogs 1", false]], { beast_kind: "creature" }),
];

function show(groups = GROUPS) {
  const save = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  const camp = {
    campaignId: 1,
    warbandId: 9,
    gold: 100,
    groups,
    draft: { unit_results: {}, camp: { veterans: { dice: [3, 4], spent: 0 } } },
    save,
  } as unknown as OpenCamp;
  renderWithQueryClient(
    <MemoryRouter>
      <VeteransDialog camp={camp} open onClose={onClose} />
    </MemoryRouter>
  );
  return { save, onClose };
}

describe("Camp's Veterans", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on(BATCH, { units: [{ id: 1 }], summary: {}, warnings: [] });
  });

  it("offers only the groups with a living member, never a new group or a creature's", async () => {
    show();
    const into = await screen.findByRole("radiogroup", { name: "Recruit into" });
    const options = within(into).getAllByRole("radio");
    expect(options.map((option) => option.textContent)).toEqual(["Thugs (2/5)"]);
    expect(screen.queryByText("New group")).toBeNull();
    expect(screen.queryByLabelText("Group name")).toBeNull();
    expect(screen.getByRole("button", { name: "Recruit" })).toBeDisabled();
  });

  it("says so when no group can take veterans", async () => {
    show([GROUPS[1]]);
    expect(await screen.findByText("No henchmen group to join.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("lists the group's living members, and Add new adds blank rows from none", async () => {
    show();
    const user = setupUser();
    await user.click(await screen.findByRole("radio", { name: "Thugs (2/5)" }));

    const members = screen.getByRole("list", { name: "In the group" });
    expect(
      within(members)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Otto", "Hans"]);
    expect(screen.queryByText("Karl")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Recruit" })).toBeDisabled();
    expect(screen.getByText("7")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add new" }));
    await user.click(screen.getByRole("button", { name: "Add new" }));
    expect(screen.getByLabelText("Recruit 1")).toHaveValue("");
    expect(screen.getByLabelText("Recruit 2")).toHaveValue("");
    // each joins at the group's 4 XP: 7 less 8
    expect(screen.getByText("-1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add new" }));
    expect(screen.queryByText("That takes the group over its size of 5.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add new" }));
    expect(screen.getByText("That takes the group over its size of 5.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove recruit 4" }));
    expect(screen.queryByText("That takes the group over its size of 5.")).toBeNull();
  });

  // every henchman needs a name (William, 26 Nov 2026)
  it("won't recruit a blank row, then sends the group's living members and the new names", async () => {
    const { onClose, save } = show();
    const user = setupUser();
    await user.click(await screen.findByRole("radio", { name: "Thugs (2/5)" }));
    await user.click(screen.getByRole("button", { name: "Add new" }));
    await user.click(screen.getByRole("button", { name: "Recruit" }));
    expect(screen.getByText("Name is needed.")).toBeInTheDocument();
    expect(screen.getByLabelText("Recruit 1")).toHaveFocus();
    expect(fakeApi.countOf(BATCH)).toBe(0);

    await user.type(screen.getByLabelText("Recruit 1"), "Gunther");
    await user.click(screen.getByRole("button", { name: "Recruit" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(fakeApi.bodyOf(BATCH)).toEqual({
      update: [
        {
          id: 1,
          updated_at: "2026-11-29T10:00:00Z",
          henchmen: [{ id: 10 }, { id: 11 }, { name: "Gunther", cost: 30 }],
        },
      ],
    });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        camp: expect.objectContaining({
          veterans: { dice: [3, 4], spent: 4 },
          recruited: [{ group: "Thugs", count: 1, xp: 4 }],
        }),
      })
    );
  });

  // the names typed last time came back as "2 people with the same names" (William, 29 Nov 2026)
  it("starts afresh each time it opens: no group picked and no names", async () => {
    const camp = {
      campaignId: 1,
      warbandId: 9,
      groups: GROUPS,
      draft: { unit_results: {}, camp: { veterans: { dice: [3, 4], spent: 0 } } },
      save: vi.fn(),
    } as unknown as OpenCamp;
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open again
          </button>
          <VeteransDialog camp={camp} open={open} onClose={() => setOpen(false)} />
        </>
      );
    }
    renderWithQueryClient(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    );
    const user = setupUser();
    await user.click(await screen.findByRole("radio", { name: "Thugs (2/5)" }));
    await user.click(screen.getByRole("button", { name: "Add new" }));
    await user.type(screen.getByLabelText("Recruit 1"), "Otto");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("radio")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Open again", hidden: true }));
    expect(await screen.findByRole("radio", { name: "Thugs (2/5)" })).toHaveAttribute(
      "aria-checked",
      "false"
    );
    expect(screen.queryByLabelText("Recruit 1")).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Thugs (2/5)" }));
    await user.click(screen.getByRole("button", { name: "Add new" }));
    expect(screen.getByLabelText("Recruit 1")).toHaveValue("");
  });
});
