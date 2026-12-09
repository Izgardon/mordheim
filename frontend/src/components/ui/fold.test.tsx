import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { Fold, nextPhase } from "./fold";

const Row = ({ open, snapShut }: { open: boolean; snapShut?: boolean }) => (
  <div data-testid="row">
    <Fold open={open} snapShut={snapShut}>
      {open ? <p>Rules text</p> : null}
    </Fold>
  </div>
);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("nextPhase", () => {
  it("opens through a move, shuts through one or at once", () => {
    expect(nextPhase("shut", true, false)).toBe("opening");
    expect(nextPhase("closing", true, false)).toBe("opening");
    expect(nextPhase("open", false, false)).toBe("closing");
    expect(nextPhase("opening", false, true)).toBe("shut");
    expect(nextPhase("open", true, false)).toBe("open");
    expect(nextPhase("shut", false, false)).toBe("shut");
  });
});

describe("Fold", () => {
  // jsdom runs no stylesheet, as reduced motion runs no animation: nothing waits
  it("opens and shuts at once when nothing animates", () => {
    const { rerender } = render(<Row open={false} />);
    expect(screen.queryByText("Rules text")).toBeNull();

    rerender(<Row open />);
    expect(screen.getByText("Rules text")).toBeInTheDocument();
    expect(document.querySelector("[data-fold]")).toHaveAttribute("data-fold", "open");

    rerender(<Row open={false} />);
    expect(screen.queryByText("Rules text")).toBeNull();
    expect(document.querySelector("[data-fold]")).toBeNull();
  });

  it("doesn't move when it is already open as it first renders", () => {
    pretendAnimating();
    render(<Row open />);
    expect(document.querySelector("[data-fold]")).toHaveAttribute("data-fold", "open");
  });

  it("unfolds and settles in one move, leaving its container still, and keeps its content while it shuts", () => {
    pretendAnimating();
    const { rerender } = render(<Row open={false} />);
    rerender(<Row open />);
    const fold = document.querySelector("[data-fold]")!;
    expect(fold).toHaveAttribute("data-fold", "opening");

    act(() => {
      fireEvent.animationEnd(fold);
    });
    expect(fold).toHaveAttribute("data-fold", "open");
    // the landing is the fold's own (William, 9 Dec 2026): nothing jolts the container after
    expect(screen.getByTestId("row")).not.toHaveAttribute("data-plate-thud");

    rerender(<Row open={false} />);
    expect(fold).toHaveAttribute("data-fold", "closing");
    expect(screen.getByText("Rules text")).toBeInTheDocument();
    act(() => {
      fireEvent.animationEnd(fold);
    });
    expect(screen.queryByText("Rules text")).toBeNull();
  });

  it("finishes on its own when the browser never says the animation ended", () => {
    vi.useFakeTimers();
    pretendAnimating();
    const { rerender } = render(<Row open />);
    rerender(<Row open={false} />);
    expect(screen.getByText("Rules text")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.queryByText("Rules text")).toBeNull();
  });

  it("snaps shut at once when asked to", () => {
    pretendAnimating();
    const { rerender } = render(<Row open snapShut />);
    rerender(<Row open={false} snapShut />);
    expect(screen.queryByText("Rules text")).toBeNull();
  });
});
