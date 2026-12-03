/**
 * The map's frame on a phone, inside the app's shell: a drag on the map is the map's own, never
 * the shell's pull-to-refresh (William, 3 Dec 2026: "mobile when dragging around it also activates
 * the drag to refresh page").
 */
import { createEvent, fireEvent, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import AppShell from "@/layouts/shell/AppShell";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { makeMapPage } from "@/test/map-fixtures";

import { usePanZoom } from "../hooks/usePanZoom";
import { ART_SIZE } from "../map-geometry";
import MapCanvas from "./MapCanvas";

// jsdom lays nothing out: the map's frame measures 400 × 500
const sizes = { clientWidth: 400, clientHeight: 500 };
const kept = Object.keys(sizes).map(
  (key) => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const
);
beforeAll(() => {
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
});
afterAll(() => {
  for (const [key, descriptor] of kept) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
  }
});

function MapOnAPhone() {
  const panZoom = usePanZoom(ART_SIZE.width, ART_SIZE.height);
  return (
    <AppShell variant="mobile" campaignId={7}>
      <MapCanvas
        campaignId={7}
        page={makeMapPage()}
        world={ART_SIZE}
        panZoom={panZoom}
        selectedId={null}
        markedId={null}
        dragging={false}
        onSelect={vi.fn()}
        onMove={vi.fn()}
      />
    </AppShell>
  );
}

/** A finger pressed on `target` and drawn 260 px down, the shell scrolled to its top. */
function dragDown(target: Element) {
  const shell = screen.getByTestId("shell-scroll");
  Object.defineProperty(shell, "scrollTop", { configurable: true, value: 0, writable: true });
  fireEvent.touchStart(target, { touches: [{ clientX: 200, clientY: 100 }] });
  const move = createEvent.touchMove(target, {
    touches: [{ clientX: 200, clientY: 360 }],
    cancelable: true,
  });
  fireEvent(target, move);
  return move;
}

describe("The map's frame on a phone", () => {
  it("pans on a downward drag and never pulls the page to refresh", () => {
    renderWithQueryClient(<MapOnAPhone />);

    dragDown(screen.getByTestId("map-frame"));

    expect(screen.queryByText(/to refresh/)).not.toBeInTheDocument();
  });

  it("keeps a drag that starts on a district's marker the map's too", () => {
    renderWithQueryClient(<MapOnAPhone />);

    dragDown(screen.getByRole("button", { name: "Middle Bridge" }));

    expect(screen.queryByText(/to refresh/)).not.toBeInTheDocument();
  });
});
