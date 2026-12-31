import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, onTestFinished, vi } from "vitest";

import App from "@/App";
import { NotificationProvider } from "@/components/providers/NotificationProvider";
import { bootstrap } from "./data";

// Answers the app's requests. `routes` maps "GET /accounts" to the answer's
// `data`, to an Error (refused with its message), or to a function of the
// request body that returns either. Returns the list of requests made; one
// without an answer fails the test.
export function fakeApi(routes) {
  const requests = [];
  const unanswered = [];

  vi.stubGlobal("fetch", async (url, { method, body }) => {
    const path = url.replace("http://api.test/api/v1", "").split("?")[0];
    const sent = body && JSON.parse(body);
    const key = `${method} ${path}`;
    requests.push({ request: key, body: sent, url });

    if (!(key in routes)) unanswered.push(key);
    const route = routes[key] ?? new Error(`No answer for ${key}`);
    const data = typeof route === "function" ? route(sent) : route;

    return data instanceof Error
      ? Response.json(
          { success: false, message: data.message },
          { status: 400 },
        )
      : Response.json({ success: true, data });
  });
  onTestFinished(() => expect(unanswered).toEqual([]));

  return requests;
}

// The whole app on one page, as after opening it in the browser.
export async function openApp(
  path,
  { data = {}, transactions = [], routes = {} } = {},
) {
  const start = bootstrap(data);
  const requests = fakeApi({
    "GET /bootstrap": start,
    "GET /transactions": { transactions, pagination: { has_more: false } },
    "GET /accounts": { accounts: start.accounts },
    ...routes,
  });
  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByRole("main", {}, { timeout: 5000 });

  return {
    user,
    // The bodies sent to one address, e.g. sent("POST /accounts").
    sent: (request) =>
      requests.filter((r) => r.request === request).map((r) => r.body),
  };
}

// One component with toasts and confirm dialogs around it.
export function renderInApp(element) {
  const user = userEvent.setup();
  render(<NotificationProvider>{element}</NotificationProvider>);
  return user;
}

// Picks an option from one of the app's dropdowns.
export async function choose(user, label, option) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}
