import { beforeEach, describe, expect, it, vi } from "vitest";

import { listWarbandLogPage } from "./warbands-logs";

const apiRequest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest,
}));

describe("listWarbandLogPage", () => {
  beforeEach(() => apiRequest.mockReset());

  // William, 7 Dec 2026: the log searched, filtered and sorted on the server, a page at a time
  it("sends the category, the search and Oldest first, then the cursor", () => {
    void listWarbandLogPage(9, {
      limit: 12,
      cursor: "c2",
      feature: "items",
      q: "sword jorg",
      order: "oldest",
    });
    expect(apiRequest).toHaveBeenCalledWith(
      "/warbands/9/logs/?limit=12&feature=items&q=sword+jorg&order=oldest&cursor=c2"
    );
  });

  it("leaves out what isn't set, newest first being the server's own order", () => {
    void listWarbandLogPage(9, { limit: 12, feature: "", q: "", order: "newest" });
    expect(apiRequest).toHaveBeenCalledWith("/warbands/9/logs/?limit=12");
  });
});
