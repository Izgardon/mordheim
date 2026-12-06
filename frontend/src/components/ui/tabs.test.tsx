import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Tab, TabList } from "./tabs";

describe("Tabs", () => {
  // Forge (William, 6 Dec 2026): the wyrdstone marks the one selected thing
  it("marks the chosen tab, and only it, with its gem", () => {
    render(
      <TabList aria-label="Warband">
        <Tab selected>Roster</Tab>
        <Tab selected={false}>Log</Tab>
      </TabList>
    );

    const roster = screen.getByRole("tab", { name: "Roster" });
    const log = screen.getByRole("tab", { name: "Log" });
    expect(screen.getByRole("tablist", { name: "Warband" })).toContainElement(roster);
    expect(roster).toHaveAttribute("aria-selected", "true");
    expect(roster.querySelector("[data-gem]")).not.toBeNull();
    expect(log).toHaveAttribute("aria-selected", "false");
    expect(log.querySelector("[data-gem]")).toBeNull();
  });
});
