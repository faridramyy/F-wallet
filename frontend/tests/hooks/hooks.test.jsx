import { renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { useApiData } from "@/hooks/useApiData";
import { getStoredTheme, useTheme } from "@/hooks/useTheme";
import { fakeApi } from "../helpers/app";

const isDark = () => document.documentElement.classList.contains("dark");

test("the theme is applied and remembered", () => {
  const { rerender } = renderHook(({ theme }) => useTheme(theme), {
    initialProps: { theme: "dark" },
  });
  expect(isDark()).toBe(true);
  expect(getStoredTheme()).toBe("dark");

  rerender({ theme: "light" });
  expect(isDark()).toBe(false);
});

test("a preview is applied but not remembered", () => {
  renderHook(() => useTheme("dark", false));

  expect(isDark()).toBe(true);
  expect(getStoredTheme()).toBe("system");
});

test("system follows the device while the app is open", () => {
  let change;
  const device = {
    matches: true,
    addEventListener: (_, listener) => (change = listener),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal("matchMedia", () => device);
  const { unmount } = renderHook(() => useTheme("system"));
  expect(isDark()).toBe(true);

  device.matches = false;
  change();
  expect(isDark()).toBe(false);
  unmount();
  expect(device.removeEventListener).toHaveBeenCalled();
});

test("useApiData gives the data, or the reason it failed", async () => {
  fakeApi({ "GET /good": { n: 1 }, "GET /bad": new Error("Nope") });

  const good = renderHook(() => useApiData("/good"));
  await waitFor(() => expect(good.result.current.data).toEqual({ n: 1 }));

  const bad = renderHook(() => useApiData("/bad"));
  await waitFor(() => expect(bad.result.current.error).toBe("Nope"));
});
