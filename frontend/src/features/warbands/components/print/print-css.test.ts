/**
 * The printed roster is black on white: the app's dark, sticky table head (index.css) drew each
 * profile's labels dark on dark (the audit of 7 Dec 2026), so the sheet clears it.
 */
import { describe, expect, it } from "vitest";

import printCss from "./print.css?raw";

const rule = (selector: string) =>
  new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(
    printCss
  )?.[1] ?? "";

describe("the printed roster's stylesheet", () => {
  it("draws a profile's head as plain ruled cells, not the app's dark band", () => {
    const head = rule(".print-sheet thead");
    expect(head).toMatch(/background:\s*transparent/);
    expect(head).toMatch(/box-shadow:\s*none/);
    expect(head).toMatch(/position:\s*static/);
  });
});
