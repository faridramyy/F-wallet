import { fromDateKey, toDateKey, todayKey } from "@/lib/date-keys";
import { expect, test, vi } from "vitest";

import {
  DATE_PRESETS,
  describeRange,
  matchingPreset,
  monthGrid,
} from "@/lib/date-ranges";
import { configureDates } from "@/lib/date-settings";
import { formatDateKey, formatTimestamp } from "@/lib/formatters";

test("today follows the timezone from Settings", () => {
  vi.setSystemTime(new Date("2026-06-15T02:00:00Z"));

  expect(todayKey()).toBe("2026-06-14");
  configureDates({ timezone: "Asia/Tokyo" });
  expect(todayKey()).toBe("2026-06-15");
});

test("dates are written in the format from Settings, never a day off", () => {
  expect(formatDateKey("2026-01-02")).toBe("2026-01-02");
  configureDates({
    timezone: "America/Toronto",
    date_format: "DD/MM/YYYY",
  });
  expect(formatDateKey("2026-01-02")).toBe("02/01/2026");
  expect(formatTimestamp("2026-01-02T03:00:00Z")).toBe("01/01/2026");
});

test("a date key survives the round trip", () => {
  for (const key of ["2026-03-08", "2026-11-01", "2028-02-29"]) {
    expect(toDateKey(fromDateKey(key))).toBe(key);
  }
});

test("quick ranges", () => {
  const range = (id) => DATE_PRESETS.find((p) => p.id === id).keys();

  expect(range("7d")).toEqual({ from: "2026-06-09", to: "2026-06-15" });
  expect(range("this-month")).toEqual({ from: "2026-06-01", to: "2026-06-30" });
  expect(range("last-month")).toEqual({ from: "2026-05-01", to: "2026-05-31" });
  expect(matchingPreset({ from: "2026-01-01", to: "2026-12-31" }).label).toBe(
    "This year",
  );
  expect(matchingPreset({ from: "2026-01-01", to: "" })).toBeUndefined();
});

test("describes any range", () => {
  const from = "2026-06-01";
  const to = "2026-06-02";

  expect(describeRange({ from: "", to: "" })).toBe("Any date");
  expect(describeRange({ from, to: "" })).toBe("From 2026-06-01");
  expect(describeRange({ from: "", to })).toBe("Until 2026-06-02");
  expect(describeRange({ from, to: from })).toBe("2026-06-01");
  expect(describeRange({ from, to })).toBe("2026-06-01 – 2026-06-02");
});

test("the calendar shows six weeks from Sunday", () => {
  const grid = monthGrid(2026, 6);

  expect(grid).toHaveLength(42);
  expect(toDateKey(grid[0])).toBe("2026-05-31");
});
