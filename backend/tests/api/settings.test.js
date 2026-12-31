import assert from "node:assert/strict";
import { test } from "node:test";

import { ok, refused } from "../helpers/api.js";

test("a new user starts with the defaults", async () => {
  const { settings } = await ok("GET", "/settings");

  assert.equal(settings.currency, "CAD");
  assert.equal(settings.timezone, "America/Toronto");
  assert.equal(settings.recurring_generation_window_days, 7);
  assert.equal(settings.notify_budget_thresholds, true);
});

test("saves only what was sent", async () => {
  await ok("PATCH", "/settings", { theme: "dark", currency: "USD" });

  const { settings } = await ok("GET", "/settings");
  assert.equal(settings.theme, "dark");
  assert.equal(settings.currency, "USD");
  assert.equal(settings.timezone, "America/Toronto");
});

test("refuses values the app can't work with", async () => {
  for (const change of [
    { timezone: "Mars/Olympus" },
    { theme: "pink" },
    { currency: "dollars" },
    { date_format: "YY" },
    { recurring_generation_window_days: 0 },
    { recurring_generation_window_days: 91 },
    { user_id: "someone-else" },
    {},
  ]) {
    await refused(400, null, "PATCH", "/settings", change);
  }
});
