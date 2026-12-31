import assert from "node:assert/strict";
import { test } from "node:test";
import { todayIn } from "../../src/utils/dates.js";
import {
  firstOccurrence,
  isFinished,
  nextOccurrence,
} from "../../../shared/schedule.js";

test("month ends are clamped without drifting", () => {
  assert.equal(
    nextOccurrence("2026-01-31", "monthly", "2026-01-31"),
    "2026-02-28",
  );
  assert.equal(
    nextOccurrence("2026-01-31", "monthly", "2026-02-28"),
    "2026-03-31",
  );
  assert.equal(
    nextOccurrence("2024-02-29", "yearly", "2024-02-29"),
    "2025-02-28",
  );
});

test("day-based rules keep their rhythm from an old start date", () => {
  assert.equal(
    firstOccurrence("2026-01-01", "biweekly", "2026-01-16"),
    "2026-01-29",
  );
  assert.equal(
    firstOccurrence("2026-01-01", "weekly", "2026-01-15"),
    "2026-01-15",
  );
  assert.equal(
    firstOccurrence("2026-01-10", "daily", "2026-01-01"),
    "2026-01-10",
  );
});

test("rules end by date or by count", () => {
  const rule = { next_occurrence_date: "2026-03-01", generated_occurrences: 3 };
  assert.equal(isFinished({ ...rule, end_condition: "never" }), false);
  assert.equal(
    isFinished({ ...rule, end_condition: "end_date", end_date: "2026-02-28" }),
    true,
  );
  assert.equal(
    isFinished({ ...rule, end_condition: "end_date", end_date: "2026-03-01" }),
    false,
  );
  assert.equal(
    isFinished({
      ...rule,
      end_condition: "occurrence_count",
      occurrence_limit: 3,
    }),
    true,
  );
});

test("today follows the user's timezone", () => {
  const now = new Date("2026-01-01T03:00:00Z");
  assert.equal(todayIn("America/Toronto", now), "2025-12-31");
  assert.equal(todayIn("Asia/Tokyo", now), "2026-01-01");
  assert.equal(todayIn("Not/AZone", now), "2026-01-01");
});
