import type { RuleTable } from "@/features/items/types/item-types";

export type RuleTextPart = { kind: "text"; text: string } | { kind: "table"; table: RuleTable };

const isRow = (line: string) => line.includes(" | ");
const cells = (line: string) => line.split(" | ").map((cell) => cell.trim());

/**
 * A rule's text with its tables as tables: the import writes a book table as lines of cells
 * ("D6 | Items | Cost", then "1 | Nothing available. | -"), which a paragraph showed as raw pipes
 * (a hired sword's Marketeer, the Forest Goblins' Animosity). A paragraph whose first line and at
 * least one more are such lines is a table, its first line the headings; a line without cells
 * after a row carries on that row's last cell (a long result's second paragraph). Any other
 * paragraph stays text.
 */
export function ruleTextParts(text: string): RuleTextPart[] {
  const parts: RuleTextPart[] = [];
  const pushText = (chunk: string) => {
    const last = parts[parts.length - 1];
    if (last?.kind === "text") last.text = `${last.text}\n\n${chunk}`;
    else parts.push({ kind: "text", text: chunk });
  };
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").filter((line) => line.trim());
    if (!lines.length) continue;
    if (!isRow(lines[0]) || lines.filter(isRow).length < 2) {
      pushText(lines.join("\n"));
      continue;
    }
    const table: RuleTable = { columns: cells(lines[0]), rows: [] };
    for (const line of lines.slice(1)) {
      const last = table.rows[table.rows.length - 1];
      if (isRow(line) || !last) table.rows.push(cells(line));
      else last[last.length - 1] = `${last[last.length - 1]}\n${line.trim()}`;
    }
    parts.push({ kind: "table", table });
  }
  return parts;
}
