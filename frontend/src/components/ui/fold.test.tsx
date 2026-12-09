import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { Fold, nextPhase } from "./fold";
import { OPENED_GAP } from "./scroll-opened";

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

describe("Fold on a phone", () => {
  // William, 9 Dec 2026: "on mobile can we scroll so the top of that element"
  const asPhone = (phone: boolean) =>
    vi
      .spyOn(window, "matchMedia")
      .mockImplementation(
        (query: string) =>
          ({ matches: query.includes("max-width") ? phone : false, media: query }) as MediaQueryList
      );
  const scrolls = () => {
    const to = vi.fn();
    Object.defineProperty(document.documentElement, "scrollTo", { value: to, configurable: true });
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((step) => {
      step(0);
      return 0;
    });
    return to;
  };

  it("brings the row it opens to the top of the page, just under its edge, smoothly", () => {
    asPhone(true);
    const to = scrolls();
    const { rerender } = render(<Row open={false} />);
    vi.spyOn(screen.getByTestId("row"), "getBoundingClientRect").mockReturnValue({
      top: 300,
    } as DOMRect);
    rerender(<Row open />);
    expect(to).toHaveBeenCalledWith({ top: 300 - OPENED_GAP, behavior: "smooth" });
  });

  // William, 9 Dec 2026: "they dont consider the previously opened tabs so the scroll takes you
  // to the wrong place (too far down)"
  it("waits for the row above it to finish shutting before it measures the row it opens", () => {
    asPhone(true);
    const to = scrolls();
    pretendAnimating();
    vi.useFakeTimers();
    const Table = ({ open }: { open: "first" | "second" }) => (
      <ul>
        <li data-testid="first">
          <Fold open={open === "first"}>{open === "first" ? <p>First rules</p> : null}</Fold>
        </li>
        <li data-testid="second">
          <Fold open={open === "second"}>{open === "second" ? <p>Second rules</p> : null}</Fold>
        </li>
      </ul>
    );
    const { rerender } = render(<Table open="first" />);
    const second = screen.getByTestId("second");
    const at = vi.spyOn(second, "getBoundingClientRect").mockReturnValue({ top: 500 } as DOMRect);

    rerender(<Table open="second" />);
    expect(to).not.toHaveBeenCalled(); // the first row is still shutting above it

    at.mockReturnValue({ top: 300 } as DOMRect); // where it stands once the first has gone
    act(() => {
      vi.runAllTimers();
    });
    expect(to).toHaveBeenCalledWith({ top: 300 - OPENED_GAP, behavior: "smooth" });
  });

  it("leaves the page where it is on first render, when shutting, and on the web", () => {
    asPhone(true);
    const to = scrolls();
    const { rerender } = render(<Row open />);
    rerender(<Row open={false} />);
    expect(to).not.toHaveBeenCalled();

    asPhone(false);
    rerender(<Row open />);
    expect(to).not.toHaveBeenCalled();
  });
});
