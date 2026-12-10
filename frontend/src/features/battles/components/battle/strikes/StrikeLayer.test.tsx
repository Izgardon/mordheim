/**
 * The strike layer (William, 10 Dec 2026): the attack flies from the killer's card and lands on the
 * victim's, who falls; the killer flashes and his medal drops; another player's strike brings its
 * victim into view first; and with no animation running nothing is left on the screen.
 */
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Strikes } from "@/features/battles/hooks/useStrikes";
import { pretendAnimating } from "@/test/animating";

import { SCROLL_WAIT_MS } from "./strike-dom";
import type { Strike } from "./strike-plan";
import StrikeLayer from "./StrikeLayer";

vi.mock("@/features/accolades/api/accolade-queries", () => ({
  useAccoladeRegistry: () =>
    new Map([
      [
        "first_blood",
        { code: "first_blood", name: "First Blood", tier: "bronze", theme: "kills", icon: "x" },
      ],
    ]),
}));

const strike = (more: Partial<Strike> = {}): Strike => ({
  id: 4,
  theme: "melee",
  killer: "w3:hero:1",
  killerSide: "warband:3",
  victim: "w4:hero:9",
  victimSide: "warband:4",
  falls: true,
  accolades: ["first_blood"],
  own: true,
  ...more,
});

/** A card on the page at a place on the screen. */
function card(key: string, top: number) {
  const el = document.createElement("article");
  el.dataset.strikeCard = key;
  el.getBoundingClientRect = () => ({ left: 10, top, width: 300, height: 120 }) as DOMRect;
  el.scrollIntoView = vi.fn();
  document.body.append(el);
  return el;
}

const layer = (runs: Strike[], done = vi.fn()) => {
  const strikes = { runs, falling: new Set<string>(), done } as Strikes;
  const { unmount } = render(<StrikeLayer strikes={strikes} />);
  return Object.assign(done, { unmount });
};

beforeEach(() => {
  card("w3:hero:1", 40);
  card("w4:hero:9", 300);
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("StrikeLayer", () => {
  it("sends the slash from the killer's card to the victim's, who falls, and drops the medal on the killer", async () => {
    pretendAnimating();
    const done = layer([strike()]);
    const page = document.body;
    expect(page.querySelector(".strike-layer")?.getAttribute("aria-hidden")).toBe("true");
    expect(page.querySelector("[data-strike-flight='melee']")).not.toBeNull();
    expect(page.querySelector("[data-strike-hit='melee']")).not.toBeNull();
    expect(page.querySelector("[data-strike-fall]")).not.toBeNull();
    expect(page.querySelector(".strike-flash")).not.toBeNull();
    await waitFor(() =>
      expect(page.querySelector("[data-strike-medal='first_blood']")).not.toBeNull()
    );
    expect(done).not.toHaveBeenCalled();
  });

  it("flies an arrow and a bolt, and lands an other kill alone", () => {
    pretendAnimating();
    const first = layer([strike({ theme: "shooting" }), strike({ id: 5, theme: "magic" })]);
    expect(document.querySelector("[data-strike-flight='shooting']")).not.toBeNull();
    expect(document.querySelector("[data-strike-flight='magic']")).not.toBeNull();
    first.unmount();
    layer([strike({ id: 6, theme: "other" })]);
    expect(document.querySelector("[data-strike-flight]")).toBeNull();
    expect(document.querySelector("[data-strike-fall]")).not.toBeNull();
  });

  it("ends at once with nothing left when no animation runs (reduced motion)", () => {
    const done = layer([strike()]);
    expect(done).toHaveBeenCalledWith(4);
  });

  it("brings another player's victim into view before it plays there", () => {
    vi.useFakeTimers();
    pretendAnimating();
    const low = card("w4:hero:7", 2000);
    const scrolled = { left: 10, top: 320, width: 300, height: 120 } as DOMRect;
    low.scrollIntoView = vi.fn(() => {
      low.getBoundingClientRect = () => scrolled;
    });
    layer([strike({ id: 8, victim: "w4:hero:7", own: false })]);
    expect(low.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(document.querySelector("[data-strike='8']")).toBeNull();
    act(() => vi.advanceTimersByTime(SCROLL_WAIT_MS));
    expect(document.querySelector("[data-strike='8'] [data-strike-fall]")).not.toBeNull();
  });

  it("leaves the screen where it is while the reader types", () => {
    pretendAnimating();
    const field = document.createElement("input");
    document.body.append(field);
    field.focus();
    const low = card("w4:hero:7", 2000);
    layer([strike({ id: 9, victim: "w4:hero:7", own: false })]);
    expect(low.scrollIntoView).not.toHaveBeenCalled();
  });
});
