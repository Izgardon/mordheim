import { afterEach, describe, expect, it, vi } from "vitest";

import { reportError, resetTelemetry, startTelemetry } from "./telemetry";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("startTelemetry", () => {
  afterEach(resetTelemetry);

  it("loads nothing outside a production build or without a key", async () => {
    const load = vi.fn();
    startTelemetry("phc_key", false, load);
    startTelemetry("", true, load);
    await flush();
    expect(load).not.toHaveBeenCalled();
  });

  it("starts PostHog with the key and sends the errors caught before it loaded", async () => {
    const report = vi.fn();
    const startPosthog = vi.fn(() => ({ report }));
    const early = new Error("before");
    reportError(early, "app");

    startTelemetry("phc_key", true, () => Promise.resolve({ startPosthog }));
    await flush();
    const late = new Error("after");
    reportError(late, "route");

    expect(startPosthog).toHaveBeenCalledWith("phc_key", "https://eu.i.posthog.com");
    expect(report.mock.calls).toEqual([
      [early, "app"],
      [late, "route"],
    ]);
  });

  it("costs nothing but the reports when its code fails to load", async () => {
    startTelemetry("phc_key", true, () => Promise.reject(new Error("offline")));
    await flush();
    expect(() => reportError(new Error("x"), "app")).not.toThrow();
  });
});
