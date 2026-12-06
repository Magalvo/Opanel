import { readInterfaceLanguage } from "./languages";
import { translate } from "./translate";

// Dates, times and relative times in the interface language, through `Intl` (canonical
// doc 0010 decision 9). The time zone stays the browser's; a calendar date has none.

const MEDIUM_DATE: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeZone: "UTC" };
const NUMERIC_TIMESTAMP: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
};

/**
 * A calendar date (`YYYY-MM-DD`), such as a due date: `Dec 1, 2026`. Its UTC midnight,
 * written in UTC, is the same day everywhere: the language changes the words, not the day.
 */
export function formatCalendarDate(language: string, date: string): string {
  const [year = 1, month = 1, day = 1] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  // `Date.UTC` maps the years 0 to 99 to 1900 to 1999.
  utc.setUTCFullYear(year);
  return new Intl.DateTimeFormat(readInterfaceLanguage(language), MEDIUM_DATE).format(utc);
}

/** A moment, as a numeric date and time in the browser's time zone. */
export function formatTimestamp(language: string, at: Date | string): string {
  return new Intl.DateTimeFormat(readInterfaceLanguage(language), NUMERIC_TIMESTAMP).format(
    new Date(at),
  );
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", DAY],
  ["hour", 60 * MINUTE],
  ["minute", MINUTE],
];

/** "3 minutes ago", "2 days ago"; "just now" under a minute; the date after 30 days. */
export function formatRelativeTime(language: string, at: Date, now: Date): string {
  const known = readInterfaceLanguage(language);
  const elapsed = now.getTime() - at.getTime();
  if (elapsed > 30 * DAY) return new Intl.DateTimeFormat(known).format(at);
  for (const [unit, size] of UNITS) {
    if (elapsed >= size) {
      return new Intl.RelativeTimeFormat(known, { numeric: "always" }).format(
        -Math.floor(elapsed / size),
        unit,
      );
    }
  }
  return translate(known, "time.justNow");
}
