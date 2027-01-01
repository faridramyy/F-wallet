import assert from "node:assert/strict";
import { test } from "node:test";

import { BASE_URL, ORIGIN, USER, call, ok, refused } from "../helpers/api.js";

test("the app's own page may use the API", async () => {
  const result = await call("GET", "/accounts", undefined, { Origin: ORIGIN });

  assert.equal(result.status, 200);
  assert.equal(result.headers.get("access-control-allow-origin"), ORIGIN);
});

test("other websites are refused, for reading and for writing", async () => {
  const headers = { Origin: "https://evil.example" };

  await refused(403, /Not allowed/, "GET", "/accounts", undefined, headers);
  await refused(
    403,
    /Not allowed/,
    "POST",
    "/accounts",
    { account_name: "X", account_type: "cash" },
    headers,
  );
  assert.equal((await ok("GET", "/accounts")).accounts.length, 0);
});

test("a website that points its own name at this computer is refused", async () => {
  // fetch can't set Host, so this one uses node:http.
  const { request } = await import("node:http");
  const status = await new Promise((resolve, reject) => {
    request(
      `${BASE_URL}/api/v1/accounts`,
      { headers: { Host: "evil.example" } },
      (response) => {
        response.resume();
        resolve(response.statusCode);
      },
    )
      .on("error", reject)
      .end();
  });

  assert.equal(status, 403);
});

test("every request is the user from backend/.env", async () => {
  const { user } = await ok("GET", "/users/me");

  assert.equal(user.user_id, USER.sub);
  assert.equal(user.email, USER.email);
});

test("an unknown address answers 404", async () => {
  await refused(404, /Route not found/, "GET", "/nothing");
});

test("a body that isn't JSON answers 400, not 500", async () => {
  const response = await fetch(`${BASE_URL}/api/v1/accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });

  assert.equal(response.status, 400);
});

test("on the Raspberry Pi only one Tailscale account may use the API", async () => {
  const { default: env } = await import("../../src/config/env.js");
  const as = (login) => ["GET", "/accounts", undefined, login];

  env.tailscaleLogin = "owner@example.com";
  try {
    await refused(403, /Tailscale account/, ...as({}));
    await refused(
      403,
      /Tailscale account/,
      ...as({ "Tailscale-User-Login": "guest@example.com" }),
    );
    await ok(...as({ "Tailscale-User-Login": "owner@example.com" }));
  } finally {
    env.tailscaleLogin = undefined;
  }
});

test("the API does not open to other computers without a Tailscale account", async () => {
  const { spawnSync } = await import("node:child_process");
  const { status, stderr } = spawnSync(
    process.execPath,
    [new URL("../../src/server.js", import.meta.url).pathname],
    {
      env: { ...process.env, HOST: "0.0.0.0", PORT: "0", TAILSCALE_LOGIN: "" },
      encoding: "utf8",
      timeout: 10_000,
    },
  );

  assert.equal(status, 1);
  assert.match(stderr, /Set TAILSCALE_LOGIN/);
});
