import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, onTestFinished, test, vi } from "vitest";

import App from "@/App";
import { PageErrorBoundary } from "@/components/common/PageErrorBoundary";
import { NotificationProvider } from "@/components/providers/NotificationProvider";
import { navigation } from "@/lib/navigation";
import { fakeApi, openApp } from "../helpers/app";
import { bootstrap, budget, transaction } from "../helpers/data";

const settingsRoutes = {
  "GET /api-tokens": { api_tokens: [] },
  "GET /activity": { activity: [] },
};

test.each(navigation.map((item) => [item.label, item.path]))(
  "%s opens",
  async (label, path) => {
    await openApp(path, {
      data: { budgets: [budget()] },
      transactions: [transaction()],
      routes: settingsRoutes,
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: label }),
    ).toBeTruthy();
  },
);

test("an app without any data still opens", async () => {
  await openApp("/dashboard", {
    data: { accounts: [], categories: [] },
  });

  expect(screen.getByRole("main")).toBeTruthy();
});

test.each(["/", "/dashboard/"])("%s opens the dashboard", async (path) => {
  await openApp(path);

  expect(
    await screen.findByRole("heading", { level: 1, name: "Dashboard" }),
  ).toBeTruthy();
});

test("an unknown address says so and leads back", async () => {
  await openApp("/nothing");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Page not found" }),
  ).toBeTruthy();
  expect(screen.queryByRole("navigation")).toBeNull();

  await userEvent.click(screen.getByRole("link", { name: "Go to dashboard" }));
  expect(
    await screen.findByRole("heading", { level: 1, name: "Dashboard" }),
  ).toBeTruthy();
});

test("a failed start offers to try again", async () => {
  let works = false;
  fakeApi({
    "GET /bootstrap": () => (works ? bootstrap() : new Error("Database down")),
    "GET /transactions": { transactions: [], pagination: { has_more: false } },
  });
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );

  expect(await screen.findByText("We couldn't load your data.")).toBeTruthy();
  expect(await screen.findByText("Database down")).toBeTruthy();

  works = true;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("main")).toBeTruthy();
});

test("losing the connection shows a message until it is back", async () => {
  await openApp("/dashboard");

  fireEvent(window, new Event("offline"));
  expect(await screen.findByText("No internet connection")).toBeTruthy();

  fireEvent(window, new Event("online"));
  expect(await screen.findByText("Back online")).toBeTruthy();
  expect(screen.queryByText("No internet connection")).toBeNull();
});

test("a page that can't open says so, and other pages still do", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => vi.restoreAllMocks());
  const Page = ({ works }) => {
    if (!works) throw new TypeError("Failed to fetch module");
    return <p>Works</p>;
  };
  const show = (path, works) => (
    <NotificationProvider>
      <PageErrorBoundary path={path}>
        <Page works={works} />
      </PageErrorBoundary>
    </NotificationProvider>
  );

  const { rerender } = render(show("/accounts", true));
  rerender(show("/transactions", false));
  expect(await screen.findByText("We couldn't open this page")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();

  rerender(show("/accounts", true));
  expect(screen.getByText("Works")).toBeTruthy();
});

test("the bell counts budget alerts and reminders, and dismisses", async () => {
  const { user, sent } = await openApp("/dashboard", {
    data: {
      budgets: [budget()],
      reminders: [
        {
          reminder_id: "r1",
          title: "Rent is due",
          description: null,
          due_date: "2026-06-15",
        },
      ],
    },
    transactions: [transaction({ amount_cents: 9000 })],
    routes: { "DELETE /reminders/r1": {} },
  });

  await user.click(
    screen.getByRole("button", { name: "Notifications, 2 new" }),
  );
  const popup = await screen.findByRole("dialog", { name: "Notifications" });
  expect(popup.textContent).toContain("Food: 90% of budget used");

  await user.click(
    within(popup).getByRole("button", { name: "Dismiss Rent is due" }),
  );
  expect(
    await screen.findByRole("button", {
      name: "Notifications, 1 new",
      hidden: true,
    }),
  ).toBeTruthy();
  expect(sent("DELETE /reminders/r1")).toHaveLength(1);
});

test("budget alerts can be dismissed, and return when the limit is passed", async () => {
  const open = (amount_cents) =>
    openApp("/dashboard", {
      data: { budgets: [budget()] },
      transactions: [transaction({ amount_cents })],
    });
  const { user } = await open(9000);

  await user.click(
    screen.getByRole("button", { name: "Notifications, 1 new" }),
  );
  await user.click(
    await screen.findByRole("button", {
      name: "Dismiss Food: 90% of budget used",
    }),
  );
  expect(await screen.findByText("Nothing new.")).toBeTruthy();

  cleanup();
  await open(9500);
  expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();

  cleanup();
  await open(11000);
  expect(
    screen.getByRole("button", { name: "Notifications, 1 new" }),
  ).toBeTruthy();
});

test("clear all dismisses budget alerts and reminders", async () => {
  const { user, sent } = await openApp("/dashboard", {
    data: {
      budgets: [budget()],
      reminders: [
        {
          reminder_id: "r1",
          title: "Rent is due",
          description: null,
          due_date: "2026-06-15",
        },
      ],
    },
    transactions: [transaction({ amount_cents: 9000 })],
    routes: { "DELETE /reminders": {} },
  });

  await user.click(
    screen.getByRole("button", { name: "Notifications, 2 new" }),
  );
  await user.click(await screen.findByRole("button", { name: "Clear all" }));

  expect(await screen.findByText("Nothing new.")).toBeTruthy();
  expect(sent("DELETE /reminders")).toHaveLength(1);
});

test.each(["/dashboard", "/transactions", "/accounts", "/categories"])(
  "the eye button hides every amount on %s and shows them again",
  async (path) => {
    const amount = /\$\s?[\d,]|\d\.\d{2}\b/;
    const { user } = await openApp(path, {
      data: {
        budgets: [budget()],
        reminders: [
          {
            reminder_id: "r1",
            title: "Rent",
            description: "700.00 expense, added automatically on its date.",
            due_date: "2026-06-15",
          },
        ],
      },
      transactions: [transaction()],
    });
    const main = screen.getByRole("main");
    await waitFor(() => expect(main.textContent).toMatch(amount));

    await user.click(screen.getByRole("button", { name: "Hide amounts" }));
    expect(main.textContent).not.toMatch(amount);
    expect(main.textContent).toContain("$••••");
    expect(localStorage.getItem("f-wallet-hide-amounts")).toBe("true");

    await user.click(screen.getByRole("button", { name: /Notifications/ }));
    expect((await screen.findByRole("dialog")).textContent).not.toMatch(amount);
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Show amounts" }));
    expect(main.textContent).toMatch(amount);
  },
);
