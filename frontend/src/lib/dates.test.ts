import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime } from "./dates";

describe("dates", () => {
  // William, 1 Dec 2026: "30/11 date"
  it("write day, month and a two-digit year, with the time where one is shown", () => {
    const moment = new Date(2026, 10, 30, 23, 28);
    expect(formatDate(moment)).toBe("30/11/26");
    expect(formatDateTime(moment)).toBe("30/11/26 23:28");
    expect(formatDate(moment.toISOString())).toBe("30/11/26");
    expect(formatDateTime(new Date(2027, 0, 5, 9, 4))).toBe("05/01/27 09:04");
  });

  it("read a date alone as that day wherever the reader is", () => {
    expect(formatDate("2026-11-30")).toBe("30/11/26");
  });

  it("write nothing for nothing or a value that isn't a date", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("")).toBe("");
    expect(formatDateTime("not a date")).toBe("");
  });
});
