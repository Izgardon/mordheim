import { describe, expect, it } from "vitest";

import { ruleTextParts } from "./rule-text";

// 7 Dec 2026 audit: the Arabian Merchant's Marketeer showed its tables as raw "a | b | c" lines
describe("ruleTextParts", () => {
  it("reads a paragraph of cell lines as a table, its first line the headings", () => {
    const text =
      "Roll a D6 on the table.\n\nD6 | Items | Cost\n1 | Nothing available. | -\n2 | Venom Ring | 20 gc\n\nAll at base price.";
    expect(ruleTextParts(text)).toEqual([
      { kind: "text", text: "Roll a D6 on the table." },
      {
        kind: "table",
        table: {
          columns: ["D6", "Items", "Cost"],
          rows: [
            ["1", "Nothing available.", "-"],
            ["2", "Venom Ring", "20 gc"],
          ],
        },
      },
      { kind: "text", text: "All at base price." },
    ]);
  });

  it("carries a line without cells on in the row above's last cell", () => {
    const text = 'D6 | Result\n1 | "I \'Erd Dat!"\nHe charges.\n2-5 | "Wud Yoo Say?"';
    expect(ruleTextParts(text)).toEqual([
      {
        kind: "table",
        table: {
          columns: ["D6", "Result"],
          rows: [
            ["1", '"I \'Erd Dat!"\nHe charges.'],
            ["2-5", '"Wud Yoo Say?"'],
          ],
        },
      },
    ]);
  });

  it("leaves text with no table, or a lone line with a bar, as text", () => {
    expect(ruleTextParts("Strength | as user")).toEqual([
      { kind: "text", text: "Strength | as user" },
    ]);
    expect(ruleTextParts("One.\nTwo.")).toEqual([{ kind: "text", text: "One.\nTwo." }]);
  });
});
