/*
 * One date format everywhere (William, 1 Dec 2026: "30/11 date"): day, month and a two-digit
 * year, "30/11/26", with the time where one is shown, "30/11/26 23:28" (the server's own
 * `format_short_date` writes the same). A date alone ("2026-11-30", a battle's date as typed) is
 * that day wherever the reader is; a moment (an ISO timestamp) is read in the reader's time zone.
 */

type When = string | number | Date | null | undefined;

const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const two = (value: number) => String(value).padStart(2, "0");

function read(value: When): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string") {
    const day = DAY_ONLY.exec(value.trim());
    if (day) return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "30/11/26"; "" for nothing or a value that isn't a date. */
export function formatDate(value: When): string {
  const date = read(value);
  if (!date) return "";
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${two(date.getFullYear() % 100)}`;
}

/** "30/11/26 23:28"; "" for nothing or a value that isn't a date. */
export function formatDateTime(value: When): string {
  const date = read(value);
  if (!date) return "";
  return `${formatDate(date)} ${two(date.getHours())}:${two(date.getMinutes())}`;
}
