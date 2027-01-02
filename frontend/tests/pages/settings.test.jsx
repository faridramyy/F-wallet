import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { openApp } from "../helpers/app";
import { settings } from "../helpers/data";

const token = {
  api_token_id: "t1",
  token_name: "iPhone",
  token_last_four: "wxyz",
  status: "active",
  created_at: "2026-06-01T12:00:00Z",
  last_used_at: null,
  expires_at: null,
};
const open = (routes = {}) =>
  openApp("/settings", {
    routes: {
      "GET /api-tokens": { api_tokens: [] },
      "GET /activity": { activity: [] },
      ...routes,
    },
  });

test("previews a theme, and discarding brings the old one back", async () => {
  const { user } = await open();
  const isDark = () => document.documentElement.classList.contains("dark");

  await user.click(await screen.findByRole("radio", { name: "Dark" }));
  expect(isDark()).toBe(true);
  await user.click(screen.getByRole("button", { name: "Discard" }));
  expect(isDark()).toBe(false);
});

test("saves a change without the read-only fields", async () => {
  const { user, sent } = await open({
    "PATCH /settings": (body) => ({ settings: { ...settings, ...body } }),
  });

  await user.click(
    await screen.findByRole("switch", { name: "Budget alerts" }),
  );
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText("Settings saved.")).toBeTruthy();
  const [body] = sent("PATCH /settings");
  expect(body.notify_budget_thresholds).toBe(false);
  expect(body).not.toHaveProperty("created_at");
});

test("a new token is shown once", async () => {
  const { user, sent } = await open({
    "POST /api-tokens": { api_token: token, token: "fw_secretwxyz" },
  });

  await user.click(await screen.findByRole("button", { name: "New token" }));
  expect((await screen.findByLabelText("Name")).value).toBe("iPhone Shortcut");
  await user.click(screen.getByRole("button", { name: "Create token" }));

  // For an iPhone everything is in the prompt for Siri.
  await user.click(await screen.findByRole("button", { name: "Copy prompt" }));
  const prompt = await navigator.clipboard.readText();
  expect(prompt).toContain("Bearer fw_secretwxyz");
  expect(prompt).toContain("http://api.test/api/v1/transactions/apple-pay");
  await user.click(screen.getByRole("tab", { name: "Script" }));
  expect(screen.getByText("Bearer fw_secretwxyz")).toBeTruthy();
  // The example for scripts uses today's date in the user's timezone.
  expect(screen.getByText(/"transaction_date": "2026-06-15"/)).toBeTruthy();
  expect(sent("POST /api-tokens")).toEqual([
    { token_name: "iPhone Shortcut", expires_in_days: 90 },
  ]);
  await user.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() =>
    expect(screen.queryByText("Bearer fw_secretwxyz")).toBeNull(),
  );
  expect(screen.getByText("iPhone")).toBeTruthy();
});

test("revokes a token after asking", async () => {
  const { user } = await open({
    "GET /api-tokens": { api_tokens: [token] },
    "DELETE /api-tokens/t1": {
      api_token: {
        ...token,
        status: "revoked",
        revoked_at: "2026-06-15T12:00:00Z",
      },
    },
  });

  await user.click(
    await screen.findByRole("button", { name: "Revoke iPhone" }),
  );
  await user.click(await screen.findByRole("button", { name: "Revoke token" }));
  expect(await screen.findByText("Revoked")).toBeTruthy();
});

test("shows and clears the activity log", async () => {
  const { user } = await open({
    "GET /activity": {
      activity: [
        {
          audit_log_id: "a1",
          action: "created",
          entity_type: "account",
          new_values: { name: "Visa" },
          created_at: "2026-06-15T12:00:00Z",
        },
      ],
    },
    "DELETE /activity": {},
  });

  expect(await screen.findByText("Account created: Visa")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Clear" }));
  await user.click(await screen.findByRole("button", { name: "Clear log" }));
  expect(await screen.findByText("No changes yet.")).toBeTruthy();
});

test("the activity log says what changed, in which record", async () => {
  await open({
    "GET /activity": {
      activity: [
        {
          audit_log_id: "a1",
          action: "updated",
          entity_type: "transaction",
          new_values: {
            name: null,
            changed: ["amount_cents", "effective_date", "category_id"],
            via_token: true,
          },
          token_name: "iPhone",
          details: {
            transaction_type: "expense",
            description: null,
            merchant: "Corner Cafe",
            category_name: "Food",
            account_name: "Visa",
            date: "2026-06-12",
          },
          created_at: "2026-06-15T16:05:00Z",
        },
      ],
    },
  });

  expect(await screen.findByText("Expense updated: Corner Cafe")).toBeTruthy();
  expect(screen.getByText("Food · Visa · 2026-06-12")).toBeTruthy();
  expect(screen.getByText("Changed: amount, category")).toBeTruthy();
  expect(screen.getByText("API token: iPhone")).toBeTruthy();
  expect(screen.getByText(/^2026-06-15 \d\d:05$/)).toBeTruthy();
});
