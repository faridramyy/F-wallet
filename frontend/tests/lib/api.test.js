import { expect, test, vi } from "vitest";

import { api } from "@/lib/api";

test("sends JSON and returns the answer", async () => {
  const fetch = vi.fn(async () => Response.json({ data: { id: 1 } }));
  vi.stubGlobal("fetch", fetch);

  const result = await api.post("/accounts", { name: "A" });

  expect(result.data.id).toBe(1);
  expect(fetch).toHaveBeenCalledWith("http://api.test/api/v1/accounts", {
    method: "POST",
    body: '{"name":"A"}',
    headers: { "Content-Type": "application/json" },
  });
});

test("a refused request throws the server's message", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ message: "Account not found." }, { status: 404 }),
  );

  await expect(api.get("/accounts/1")).rejects.toThrow("Account not found.");
});

test("an error page that isn't JSON still gives a readable error", async () => {
  vi.stubGlobal(
    "fetch",
    async () => new Response("<h1>Bad gateway</h1>", { status: 502 }),
  );

  await expect(api.delete("/x")).rejects.toThrow("An API request failed.");
});

test("no answer at all says to check the connection", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });

  await expect(api.get("/accounts")).rejects.toThrow(
    "Can't reach the server. Check your connection and try again.",
  );
});
