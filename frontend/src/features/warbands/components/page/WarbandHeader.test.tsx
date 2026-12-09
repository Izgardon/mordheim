/**
 * The warband header's buttons: on a phone ⋯ comes last (William, 9 Dec 2026: "can the 3 dot
 * button be the last thing in the order"), after Trade locations on the row under Store and Stash,
 * or ending Store and Stash's row when there is no Trade locations.
 */
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import WarbandHeader from "./WarbandHeader";

const media = vi.hoisted(() => ({ mobile: false }));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => media.mobile }));

beforeEach(() => {
  media.mobile = false;
});

function renderHeader(showLocations = true) {
  const router = createMemoryRouter(
    [
      {
        path: "/campaigns/:id/warband",
        element: (
          <WarbandHeader
            kicker="Reiklanders"
            name="Iron Vultures"
            stashCount={0}
            showLocations={showLocations}
            onOpen={() => undefined}
            menu={[{ label: "Print", onSelect: () => undefined }]}
          />
        ),
      },
    ],
    { initialEntries: ["/campaigns/3/warband"] }
  );
  render(<RouterProvider router={router} />);
}

describe("WarbandHeader's buttons", () => {
  const button = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

  it("puts ⋯ last on a phone, after Trade locations on the row under Store and Stash", () => {
    media.mobile = true;
    renderHeader();

    const row = button("Store").parentElement;
    expect(button("Stash").parentElement).toBe(row);
    expect(row?.children).toHaveLength(2);
    const next = button("Trade locations").parentElement;
    expect(next).not.toBe(row);
    expect(next?.lastElementChild).toBe(button("More warband actions"));
  });

  it("keeps the row of three without Trade locations", () => {
    media.mobile = true;
    renderHeader(false);

    const row = button("Store").parentElement;
    expect(button("More warband actions").parentElement).toBe(row);
    expect(screen.queryByRole("button", { name: /^Trade locations/ })).toBeNull();
  });

  it("keeps one line on the web, ⋯ after Trade locations", () => {
    renderHeader();

    const line = button("Store").parentElement;
    const names = Array.from(line?.querySelectorAll(":scope > button") ?? []).map(
      (element) => element.textContent || element.getAttribute("aria-label")
    );
    expect(names).toEqual(["Store", "Stash", "Trade locations", "More warband actions"]);
  });
});
