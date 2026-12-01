import { campaignUrl, expect, test, warbandStat } from "../fixtures/app";

/**
 * E2E-01 steps 8-9 on the battle the seed parks in the post-game: the owner walks his aftermath,
 * and its third step finishes it (William, 29 Nov 2026: camp's Ready went; "upkeep and missing
 * games are applied when the third step is finished").
 *
 * What it catches: the one-shot the app is least able to lose. Camp says what upkeep is due before
 * the last step, so the test reads it and asserts the warband pays exactly that once. A finish that
 * charges a different upkeep, charges it twice, or leaves the post-game open afterwards fails here.
 */
test("the owner's third step finishes his post-game and pays the upkeep camp said was due", async ({
  seed,
  signIn,
  problems,
}) => {
  const page = await signIn("owner");
  await page.goto(campaignUrl(seed, "/warband"));
  const due = (await page.locator("#camp-row-upkeep").innerText()).match(
    /(\d+) gc due/,
  );
  expect(due, "camp says what upkeep is due").not.toBeNull();
  const before = Number(
    (await warbandStat(page, "Gold").innerText()).match(/\d+/)![0],
  );

  await page.goto(
    campaignUrl(seed, `/battles/${seed.battles.postbattle}/postbattle`),
  );
  await expect(page.getByText("After battle")).toBeVisible();
  // each Next asks before it locks the step in (William, 29 Nov 2026)
  for (const next of [/^Next: Experience$/, /^Next: Explore$/, /^Finish$/]) {
    await page.getByRole("button", { name: next }).click();
    await page.getByRole("button", { name: "Lock in" }).click();
  }

  await expect(
    page.getByRole("region", { name: "After the battle" }),
  ).toBeVisible();
  await expect(warbandStat(page, "Gold")).toHaveText(
    `${before - Number(due![1])} gc`,
  );
  await expect(page.getByText("To the post battle")).toHaveCount(0);
  expect(problems).toEqual([]);
});
