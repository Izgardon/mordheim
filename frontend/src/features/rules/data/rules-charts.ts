import { meleeToHit, toWound } from "@/features/battles/components/battle/combat-helpers";
import { CRITICAL_HIT_TABLES } from "@/features/battles/data/critical-hits";

/*
 * The rulebook's charts as tables, where the text it was bundled from held only a picture or
 * nothing: built from the numbers the battle's Melee and Ranged helpers use, so the page and the
 * helpers can't disagree.
 */

const SCORES = Array.from({ length: 10 }, (_, index) => index + 1);

const cells = (tag: "th" | "td", values: (string | number)[]) =>
  values.map((value) => `<${tag}>${value}</${tag}>`).join("");

const table = (head: string, rows: string[]) =>
  `<table class="rules-table"><thead><tr>${head}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row}</tr>`)
    .join("")}</tbody></table>`;

/** A 1 to 10 by 1 to 10 chart: the score needed at each row and column. */
const grid = (score: (row: number, column: number) => number | null) =>
  table(
    `<th></th>${cells("th", SCORES)}`,
    SCORES.map(
      (row) =>
        `<td><strong>${row}</strong></td>${cells(
          "td",
          SCORES.map((column) => score(row, column) ?? "–")
        )}`
    )
  );

const rolls = (entries: { roll: string; result: string }[]) =>
  table(
    cells("th", ["D6", "Result"]),
    entries.map((entry) => cells("td", [entry.roll, entry.result]))
  );

export const TO_HIT_CHART = `<p>opponent&#x27;s weapon skill (horizontal) vs attacker&#x27;s weapon skill (vertical)</p>${grid(meleeToHit)}`;

export const WOUND_CHART = `<p>target&#x27;s toughness (horizontal) vs weapon strength (vertical)</p>${grid(toWound)}`;

export const CRITICAL_HITS = `<p>A 6 on the roll to wound, in shooting or hand-to-hand combat, is a critical hit. Roll a D6 on the chart below for what it does.</p>${rolls(
  [
    {
      roll: "1-2",
      result: "Vital part. It causes 2 wounds instead of 1. Take any armour save before doubling.",
    },
    { roll: "3-4", result: "Exposed spot. It causes 2 wounds instead of 1, with no armour save." },
    {
      roll: "5-6",
      result:
        "Master strike. It causes 2 wounds instead of 1, with no armour save, and you gain +2 to any Injury rolls.",
    },
  ]
)}<p>A warrior who needs a 6 to wound his target can&#x27;t cause a critical hit on it.</p><p>Each warrior causes one critical hit at most in each hand-to-hand combat phase: the first 6 he rolls to wound.</p><p>If his weapon already causes several wounds, use whichever of the two causes more.</p><h3>critical hits by weapon</h3><p>An optional rule: roll on the table for the weapon used instead of the chart above.</p>${CRITICAL_HIT_TABLES.map(
  (weapon) => `<h4>${weapon.label}</h4>${rolls(weapon.entries)}`
).join("")}`;
