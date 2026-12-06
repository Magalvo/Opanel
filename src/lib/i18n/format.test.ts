import { describe, expect, it } from "vitest";

import { formatCalendarDate, formatRelativeTime, formatTimestamp } from "./format";

const NUMERIC = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
} as const;

describe("formatCalendarDate", () => {
  it("writes a due date in the language, as the same calendar day", () => {
    const day = new Date(Date.UTC(2026, 11, 1));
    const medium = (language: string) =>
      new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(day);

    expect(formatCalendarDate("en", "2026-12-01")).toBe("Dec 1, 2026");
    expect(formatCalendarDate("pt-PT", "2026-12-01")).toBe(medium("pt-PT"));
    expect(formatCalendarDate("pt-PT", "2026-12-01")).toContain("2026");
    expect(formatCalendarDate("pt-PT", "2026-12-01")).not.toBe(
      formatCalendarDate("en", "2026-12-01"),
    );
  });

  it("reads an unknown language as English", () => {
    expect(formatCalendarDate("pt-BR", "2026-12-01")).toBe("Dec 1, 2026");
  });

  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "keeps the same day for a browser in %s, in both languages",
    (zone) => {
      const before = process.env.TZ;
      process.env.TZ = zone;
      try {
        expect(formatCalendarDate("en", "2026-12-01")).toBe("Dec 1, 2026");
        expect(formatCalendarDate("pt-PT", "2026-12-01")).toBe("01/12/2026");
      } finally {
        if (before === undefined) delete process.env.TZ;
        else process.env.TZ = before;
      }
    },
  );

  it("keeps the years 0 to 99 themselves", () => {
    expect(formatCalendarDate("en", "0042-03-05")).toBe("Mar 5, 42");
  });
});

describe("formatTimestamp", () => {
  it("writes a moment in the language, in the browser's zone", () => {
    const at = new Date("2026-12-01T15:04:05Z");

    expect(formatTimestamp("en", at)).toBe(new Intl.DateTimeFormat("en", NUMERIC).format(at));
    expect(formatTimestamp("pt-PT", at.toISOString())).toBe(
      new Intl.DateTimeFormat("pt-PT", NUMERIC).format(at),
    );
    expect(formatTimestamp("xx", at)).toBe(formatTimestamp("en", at));
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MINUTE = 60_000;

  it("says just now under a minute, in each language", () => {
    expect(formatRelativeTime("en", ago(30_000), now)).toBe("just now");
    expect(formatRelativeTime("pt-PT", ago(30_000), now)).toBe("agora mesmo");
  });

  it("counts minutes, hours and days in the language", () => {
    const relative = (language: string) =>
      new Intl.RelativeTimeFormat(language, { numeric: "always" });

    expect(formatRelativeTime("en", ago(3 * MINUTE), now)).toBe("3 minutes ago");
    expect(formatRelativeTime("en", ago(2 * 60 * MINUTE), now)).toBe("2 hours ago");
    expect(formatRelativeTime("pt-PT", ago(3 * MINUTE), now)).toBe(
      relative("pt-PT").format(-3, "minute"),
    );
    expect(formatRelativeTime("pt-PT", ago(2 * 24 * 60 * MINUTE), now)).toBe(
      relative("pt-PT").format(-2, "day"),
    );
  });

  it("gives the date past 30 days, in the language", () => {
    const old = ago(40 * 24 * 60 * MINUTE);

    expect(formatRelativeTime("pt-PT", old, now)).toBe(
      new Intl.DateTimeFormat("pt-PT").format(old),
    );
    expect(formatRelativeTime("fr", old, now)).toBe(new Intl.DateTimeFormat("en").format(old));
  });
});
