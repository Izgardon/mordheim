/**
 * A round's mark on a battle card (William, 7 Dec 2026), closed by its X or fading by itself after
 * ten seconds (William, 12 Dec 2026: "can the 'this model just stood up' lines fade after 10
 * seconds").
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import RoundMarkChip, { MARK_HOLD_MS } from "./RoundMarkChip";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("A round's mark", () => {
  it("fades by itself after ten seconds, closing it", () => {
    const onDismiss = vi.fn();
    render(<RoundMarkChip mark="stood_up" name="Kurt" onDismiss={onDismiss} />);

    act(() => vi.advanceTimersByTime(MARK_HOLD_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByText("Stood up").closest("[data-round-mark]")).not.toHaveAttribute(
      "data-fading"
    );

    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("closes at once on its X", () => {
    const onDismiss = vi.fn();
    render(<RoundMarkChip mark="stood_up" name="Kurt" onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole("button", { name: "Close Stood up on Kurt" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("waits no more once it has gone", () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<RoundMarkChip mark="stood_up" name="Kurt" onDismiss={onDismiss} />);
    unmount();

    act(() => vi.advanceTimersByTime(MARK_HOLD_MS));
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
