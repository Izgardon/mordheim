/**
 * Heraldry on the warband page (William, 6 Dec 2026): the header's three states (no banner for a
 * reader, Raise your banner for its editors, a raised banner hung beside the title, small on a
 * phone), and the roster headings' sigil, in brass: the warband's colours are the banner's alone
 * ("lets also drop the heraldry colour from other places for now, just keep it on banner").
 */
import { screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import WarbandHeader from "@/features/warbands/components/page/WarbandHeader";
import RosterSection from "@/features/warbands/components/roster/RosterSection";
import type { Warband } from "@/features/warbands/types/warband-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { heraldryOf } from "./heraldry";
import { WarbandBanner } from "./WarbandBanner";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
const media = vi.hoisted(() => ({ mobile: false }));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => media.mobile }));

const base: Warband = {
  id: 9,
  name: "The Black Eagles",
  warband_type: null,
  counts_as: [],
  campaign_id: 7,
  user_id: 1,
  dice_color: "#1f3a93",
  banner: "",
  sigil: "",
  sigil_color: "",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

function showPage(warband: Partial<Warband>, canEdit: boolean) {
  const shown = { ...base, ...warband };
  const page = (
    <>
      <WarbandHeader
        kicker="Reiklanders"
        name={shown.name}
        stashCount={0}
        showLocations={false}
        onOpen={() => undefined}
        menu={[]}
        banner={<WarbandBanner warband={shown} canEdit={canEdit} onSaved={() => undefined} />}
      />
      <RosterSection
        title="Heroes"
        meta="2 of 6"
        onAdd={() => undefined}
        sigil={heraldryOf(shown)?.sigil}
      >
        <div />
      </RosterSection>
    </>
  );
  const router = createMemoryRouter([{ path: "/", element: page }]);
  return renderWithQueryClient(<RouterProvider router={router} />);
}

const header = () => screen.getByRole("banner");

describe("heraldry on the warband page", () => {
  beforeEach(() => {
    media.mobile = false;
    fakeApi.reset();
  });

  it("shows a reader no banner and the plain lozenge until one is raised", () => {
    const { container } = showPage({}, false);
    expect(header().querySelector("[data-warband-banner]")).toBeNull();
    expect(within(header()).queryByRole("button", { name: "Raise your banner" })).toBeNull();
    expect(container.querySelector("[data-section-sigil]")).toBeNull();
  });

  it("offers its editor Raise your banner beside the title, which opens the editor", async () => {
    const user = setupUser();
    showPage({}, true);
    await user.click(within(header()).getByRole("button", { name: "Raise your banner" }));
    expect(screen.getByRole("heading", { name: "Raise your banner" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Shape" })).toBeInTheDocument();
  });

  it("hangs a raised banner and marks the sections with its sigil in brass, not its colours", async () => {
    const user = setupUser();
    const raised = { banner: "oriflamme", sigil: "wolf", sigil_color: "#d4a73c" } as const;
    const { container, unmount } = showPage(raised, false);
    const banner = within(header()).getByRole("img", { name: "The Black Eagles's banner" });
    expect(banner).toHaveAttribute("data-banner", "oriflamme");
    expect(container.querySelector("[style*='--warband-colour']")).toBeNull();
    const heroes = screen.getByRole("region", { name: "Heroes" });
    const mark = heroes.querySelector<HTMLElement>('[data-section-sigil="wolf"]');
    expect(mark).toHaveClass("text-brass");
    expect(mark?.getAttribute("style")).toBeNull();
    unmount();

    media.mobile = true;
    showPage(raised, true);
    // a phone hangs the same banner from its rod, small and to the left of the title (William, 6
    // Dec 2026: "can the banner be vertical on mobile too just short and to the left of the title")
    const own = within(header()).getByRole("button", { name: "Change your banner" });
    expect(own.querySelector("svg")).toHaveAttribute("data-banner", "oriflamme");
    expect(own.querySelector('[data-fitting="bar"] path')).not.toBeNull(); // the rod
    expect(own.compareDocumentPosition(screen.getByRole("heading", { level: 1 }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    await user.click(own);
    expect(screen.getByRole("heading", { name: "Your banner" })).toBeInTheDocument();
  });
});
