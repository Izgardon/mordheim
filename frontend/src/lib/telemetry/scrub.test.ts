import { describe, expect, it } from "vitest";

import { scrubProperties } from "./scrub";

describe("scrubProperties", () => {
  it("cuts every web address to its origin and path, leaving the rest", () => {
    expect(
      scrubProperties({
        $current_url: "https://thechronicler.co.uk/auth/callback/google?code=abc&state=x",
        $referrer: "https://accounts.google.com/o/oauth2?client=1#frag",
        $pathname: "/campaigns/4/warbands/9",
        where: "route",
        count: 3,
      })
    ).toEqual({
      $current_url: "https://thechronicler.co.uk/auth/callback/google",
      $referrer: "https://accounts.google.com/o/oauth2",
      $pathname: "/campaigns/4/warbands/9",
      where: "route",
      count: 3,
    });
  });
});
