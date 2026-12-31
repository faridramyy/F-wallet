import { expect, test, vi } from "vitest";

import { changedFields, closeWithConfirm, hasChanges } from "@/lib/dialogs";

test("asks before unsaved changes are lost", async () => {
  const onClose = vi.fn();
  const confirm = vi.fn(async () => false);

  await closeWithConfirm({ isDirty: true, confirm, onClose, noun: "budget" });
  expect(onClose).not.toHaveBeenCalled();

  confirm.mockResolvedValue(true);
  await closeWithConfirm({ isDirty: true, confirm, onClose, noun: "budget" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("closes at once when nothing changed", async () => {
  const onClose = vi.fn();
  const confirm = vi.fn();

  await closeWithConfirm({ isDirty: false, confirm, onClose });
  expect(onClose).toHaveBeenCalledOnce();
  expect(confirm).not.toHaveBeenCalled();
});

test("compares forms by value", () => {
  expect(hasChanges({ a: "1" }, { a: "1" })).toBe(false);
  expect(hasChanges({ a: "1" }, { a: "2" })).toBe(true);
});

test("finds the fields that differ", () => {
  expect(changedFields({ a: 1, b: null }, { a: 1, b: "x" })).toEqual({
    b: null,
  });
  expect(changedFields({ a: 1 }, { a: 1 })).toEqual({});
});
