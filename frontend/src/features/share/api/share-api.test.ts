import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/lib/api-client";

import { getPublicList, getPublicWarband } from "./share-api";

vi.mock("@/lib/api-client", () => ({ apiRequest: vi.fn(() => Promise.resolve({})) }));

describe("share api", () => {
  it("reads a shared warband and list with no token", async () => {
    await getPublicWarband("EAGL2345");
    await getPublicList("NITE2345");
    expect(apiRequest).toHaveBeenCalledWith("/public/warbands/EAGL2345/", {
      signal: undefined,
      token: null,
    });
    expect(apiRequest).toHaveBeenCalledWith("/public/lists/NITE2345/", {
      signal: undefined,
      token: null,
    });
  });
});
