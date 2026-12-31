import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { NotificationProvider } from "@/components/providers/NotificationProvider";
import { useApiData } from "@/hooks/useApiData";
import { useSaveOrder } from "@/hooks/useSaveOrder";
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

test("a dragged order goes back when saving fails", async () => {
  fakeApi({ "PATCH /accounts/order": new Error("Nope") });
  const list = [{ account_id: "a" }, { account_id: "b" }];
  const setList = vi.fn();
  const { result } = renderHook(
    () =>
      useSaveOrder({
        listKey: "accounts",
        noun: "account",
        idKey: "account_id",
        list,
        setList,
      }),
    { wrapper: NotificationProvider },
  );

  await act(() => result.current.saveOrder([list[1], list[0]]));

  expect(setList.mock.calls).toEqual([[[list[1], list[0]]], [list]]);
  expect(result.current.savingOrder).toBe(false);
});
