/**
 * The strike layer (William, 10 Dec 2026): the attack winds up on the killer's card, flies and lands
 * on the victim's, who shakes and falls; the killer flashes and his medal appears; the reader's own
 * waits for his kill sheet to have gone; another player's brings its victim into view first; one
 * whose target is off the screen lands at its edge; and with no animation running nothing is left.
 */
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Strikes } from "@/features/battles/hooks/useStrikes";
import { pretendAnimating } from "@/test/animating";

import { SCROLL_WAIT_MS, SHEET_WAIT_MS } from "./strike-dom";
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
  it("winds up and sends the slash from the killer's card to the victim's, who shakes and falls, and shows the medal on the killer", async () => {
    // long enough that the strike is still playing however slowly the medals' chunk loads
    pretendAnimating("plate-test", "30s");
    const done = layer([strike()]);
    const page = document.body;
    expect(page.querySelector(".strike-layer")?.getAttribute("aria-hidden")).toBe("true");
    expect(page.querySelector("[data-strike-windup='melee']")).not.toBeNull();
    expect(page.querySelector("[data-strike-flight='melee']")).not.toBeNull();
    expect(
      page.querySelector<HTMLElement>("[data-strike-card='w4:hero:9']")?.dataset.strikeShake
    ).toBe("flies");
    expect(page.querySelector("[data-strike-hit='melee']")).not.toBeNull();
    expect(page.querySelector("[data-strike-fall]")).not.toBeNull();
    expect(page.querySelector(".strike-flash")).not.toBeNull();
    await waitFor(
      () => expect(page.querySelector("[data-strike-medal='first_blood']")).not.toBeNull(),
      { timeout: 4000 }
    );
    expect(done).not.toHaveBeenCalled();
  });

  it("flies an arrow and a bolt, and lands an other kill alone", () => {
    pretendAnimating();
    const first = layer([strike({ theme: "shooting" }), strike({ id: 5, theme: "magic" })]);
    expect(document.querySelector("[data-strike-flight='shooting']")).not.toBeNull();
    expect(document.querySelector("[data-strike-hit='shooting'] .strike-fly")).not.toBeNull();
    expect(document.querySelector(".strike-thunk")).not.toBeNull();
    expect(document.querySelector("[data-strike-flight='magic']")).not.toBeNull();
    expect(document.querySelectorAll("[data-strike='5'] .strike-mote")).toHaveLength(4);
    first.unmount();
    layer([strike({ id: 6, theme: "other" })]);
    expect(document.querySelector("[data-strike-flight]")).toBeNull();
    expect(document.querySelector("[data-strike-windup]")).toBeNull();
    expect(document.querySelector("[data-strike-hit='other']")).not.toBeNull();
    expect(document.querySelector("[data-strike-fall]")).not.toBeNull();
    expect(
      document.querySelector<HTMLElement>("[data-strike-card='w4:hero:9']")?.dataset.strikeShake
    ).toBe("at-once");
  });

  it("waits for the reader's own kill sheet to start closing and finish going before it plays", async () => {
    vi.useFakeTimers();
    pretendAnimating();
    const sheet = document.createElement("div");
    sheet.dataset.surface = "drawer";
    sheet.dataset.state = "open";
    document.body.append(sheet);
    layer([strike()]);
    expect(document.querySelector("[data-strike='4']")).toBeNull();
    await act(async () => sheet.setAttribute("data-state", "closed"));
    act(() => vi.advanceTimersByTime(100));
    expect(document.querySelector("[data-strike='4']")).toBeNull(); // still sliding away
    act(() => vi.advanceTimersByTime(400));
    expect(document.querySelector("[data-strike='4'] [data-strike-flight]")).not.toBeNull();
  });

  it("plays anyway when the sheet never closes", () => {
    vi.useFakeTimers();
    pretendAnimating();
    const sheet = document.createElement("div");
    sheet.dataset.surface = "drawer";
    sheet.dataset.state = "open";
    document.body.append(sheet);
    layer([strike()]);
    act(() => vi.advanceTimersByTime(SHEET_WAIT_MS));
    expect(document.querySelector("[data-strike='4']")).not.toBeNull();
  });

  it("lands at the screen's edge, on the way to a victim's chip scrolled off it", () => {
    pretendAnimating();
    const chip = document.createElement("button");
    chip.dataset.strikeSide = "warband:4";
    chip.getBoundingClientRect = () => ({ left: 10, top: -200, width: 150, height: 52 }) as DOMRect;
    document.body.append(chip);
    layer([strike({ id: 7, victim: "w4:hero:99" })]);
    expect(document.querySelector("[data-strike='7'] [data-strike-hit='melee']")).not.toBeNull();
    expect(document.querySelector("[data-strike='7'] [data-strike-fall]")).toBeNull();
    expect(chip.dataset.strikeShake).toBeUndefined();
  });

  it("fades the victim's cracked stat line at the end, and lets it go with the strike", () => {
    pretendAnimating();
    const stats = document.createElement("div");
    stats.dataset.strikePart = "stats";
    document.querySelector("[data-strike-card='w4:hero:9']")?.append(stats);
    const done = layer([strike()]);
    expect(stats.dataset.strikeFade).toBe("flies");
    done.unmount();
    expect(stats.dataset.strikeFade).toBeUndefined();
  });

  it("peeks a phone's strip scrolled away back in before it lays out, and lets it go after", () => {
    vi.useFakeTimers();
    pretendAnimating();
    const strip = document.createElement("div");
    strip.dataset.strikeStrip = "";
    strip.getBoundingClientRect = () => ({ left: 0, top: -300, width: 390, height: 70 }) as DOMRect;
    document.body.append(strip);
    const done = layer([strike()]);
    expect(strip.dataset.stripPeek).toBe("in");
    expect(document.querySelector("[data-strike='4']")).toBeNull(); // still sliding in
    act(() => vi.advanceTimersByTime(400));
    expect(document.querySelector("[data-strike='4'] [data-strike-flight]")).not.toBeNull();
    expect(strip.dataset.stripPeek).toBe("in");
    done.unmount();
    expect(strip.dataset.stripPeek).toBe("out");
    act(() => vi.advanceTimersByTime(400));
    expect(strip.dataset.stripPeek).toBeUndefined();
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
