import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import AftermathHeader from "./AftermathHeader";
import { stepChips } from "./aftermath-tabs";

const show = (isMobile: boolean, onTab = vi.fn()) => {
  render(
    <MemoryRouter>
      <AftermathHeader
        kicker="Monks · Post battle"
        title="After the battle"
        subtitle="Won"
        saving={false}
        error=""
        tab="injuries"
        onTab={onTab}
        steps={stepChips({ applied: [] }, "/campaigns/1/battles/2/postbattle")}
        warbandPath="/campaigns/1/warband"
        isMobile={isMobile}
      />
    </MemoryRouter>
  );
  return onTab;
};

describe("AftermathHeader", () => {
  // William, 29 Nov 2026: "you cant click experience or navigate there until injuries are done"
  for (const isMobile of [false, true]) {
    it(`greys the steps not open yet and goes nowhere on them (${isMobile ? "phone" : "web"})`, async () => {
      const user = setupUser();
      const onTab = show(isMobile);
      const tabs = within(screen.getByRole("tablist", { name: "Post battle" }));
      const experience = tabs.getByRole("tab", { name: /(XP|Experience)$/ });
      expect(experience).toHaveAttribute("aria-disabled", "true");
      await user.click(experience);
      expect(onTab).not.toHaveBeenCalled();
      await user.click(tabs.getByRole("tab", { name: /Injuries/ }));
      expect(onTab).toHaveBeenCalledWith("injuries");
    });
  }
});
