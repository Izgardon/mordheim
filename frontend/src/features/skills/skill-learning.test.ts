import { describe, expect, it } from "vitest";

import { skillGroup } from "@/test/catalogue-fixtures";

import { whoLearns } from "./skill-learning";

const amazons = { warband_type_id: 1, warband_group_id: null, name: "Amazons", excluded: false };

describe("Who learns from a skill group", () => {
  it("names the warbands, then Large units only and the note", () => {
    const group = skillGroup({
      for_everyone: false,
      warbands: [amazons],
      large_only: true,
      learn_note: "Vampire only",
    });

    expect(whoLearns(group)).toBe("For Amazons · Large units only · Vampire only");
  });

  it("reads a hired sword's own group, open to no warband, as its note alone", () => {
    // William, 1 Dec 2026: the "Hired Sword - X" groups read "For everyone"
    const group = skillGroup({
      name: "Hired Sword - Reaper",
      for_everyone: false,
      learn_note: "Reaper only",
    });

    expect(whoLearns(group)).toBe("Reaper only");
  });

  it("says nothing of a group open to everyone (William, 7 Dec 2026)", () => {
    expect(whoLearns(skillGroup({ for_everyone: true }))).toBe("");
    expect(whoLearns(skillGroup({ for_everyone: true, large_only: true }))).toBe(
      "Large units only"
    );
  });

  it("still says a group open to no warband and with no note is not available", () => {
    expect(whoLearns(skillGroup({ for_everyone: false }))).toBe("Not available for anyone");
  });
});
