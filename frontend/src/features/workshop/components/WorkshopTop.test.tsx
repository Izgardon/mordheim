/**
 * The head of a workshop page (William, 7 Dec 2026): a reference page opened from a warband's
 * Reference keeps its way back to the warband while its own filters change the address, and
 * forgets it once the player is elsewhere in the workshop.
 */
import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { originState } from "../workshop-focus";
import WorkshopTop from "./WorkshopTop";

vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

const back = () => screen.getAllByRole("link")[0];

describe("the workshop page's head", () => {
  it("keeps the way back to the warband across a reference page's own changes", async () => {
    const router = createMemoryRouter([{ path: "*", element: <WorkshopTop workshopId={13} /> }], {
      initialEntries: ["/workshop/13/warbands/41"],
    });
    render(<RouterProvider router={router} />);
    expect(back()).toHaveTextContent("Workshop");

    const from = { path: "/workshop/13/warbands/41", label: "Iron Vultures" };
    await act(() => router.navigate("/workshop/13/items", { state: originState(from) }));
    expect(back()).toHaveTextContent("Iron Vultures");
    expect(back()).toHaveAttribute("href", "/workshop/13/warbands/41");

    // a filter or sort writes the address with no router state
    await act(() => router.navigate("/workshop/13/items?sort=cost", { replace: true }));
    expect(back()).toHaveTextContent("Iron Vultures");

    await act(() => router.navigate("/workshop/13"));
    expect(back()).toHaveTextContent("Home");
    await act(() => router.navigate("/workshop/13/items"));
    expect(back()).toHaveTextContent("Home");
  });
});
