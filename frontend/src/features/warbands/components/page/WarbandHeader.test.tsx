/**
 * The warband header's buttons: on a phone ⋯ sits on Store and Stash's row (William, 27 Nov
 * 2026), Trade locations under them.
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

  it("puts ⋯ on Store and Stash's row on a phone, Trade locations under them", () => {
    media.mobile = true;
    renderHeader();

    const row = button("Store").parentElement;
    expect(button("Stash").parentElement).toBe(row);
    expect(button("More warband actions").parentElement).toBe(row);
    expect(row?.children).toHaveLength(3);
    expect(button("Trade locations").parentElement).not.toBe(row);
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
