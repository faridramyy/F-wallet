import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { configureDates } from "@/lib/date-settings";
import { setAmountsHidden } from "@/lib/privacy";

// Parts of a browser that jsdom doesn't have.
window.matchMedia = (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
});
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = () => {};
Element.prototype.getAnimations = () => [];

beforeEach(() => {
  // It is always Monday, June 15, 2026, noon in Toronto.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-06-15T16:00:00Z") });
  configureDates({ timezone: "America/Toronto", date_format: "YYYY-MM-DD" });
  setAmountsHidden(false);
  localStorage.clear();
  vi.stubGlobal("fetch", (url) => {
    throw new Error(`This test has no fake API, but requested ${url}`);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
