import { screen } from "@testing-library/react";

/**
 * A view pushed over a surface (`SurfaceView`): no dialog of its own, but its heading in the frame
 * and the part of it that heading heads.
 */
export async function findView(name: string | RegExp) {
  const heading = await screen.findByRole("heading", { name });
  return heading.closest("[data-surface-pane]") as HTMLElement;
}

/** The view, if one of that name is up. */
export function queryView(name: string | RegExp) {
  return screen.queryByRole("heading", { name })?.closest("[data-surface-pane]") ?? null;
}
