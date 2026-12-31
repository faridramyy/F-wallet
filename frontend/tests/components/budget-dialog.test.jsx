import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { BudgetDialog } from "@/components/budgets/BudgetDialog";
import { renderInApp } from "../helpers/app";
import { budget } from "../helpers/data";

const open = (props = {}) => {
  const onSave = vi.fn(async () => {});
  const user = renderInApp(
    <BudgetDialog open onSave={onSave} onClose={() => {}} {...props} />,
  );
  return { user, onSave };
};
const end = () => screen.getByLabelText("End date");
const reset = () => screen.getByRole("switch", { name: "Reset every month" });

test("a new budget starts with this month", async () => {
  const { user, onSave } = open();
  await user.click(screen.getByRole("button", { name: "Create budget" }));

  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith({
      start_date: "2026-06-01",
      end_date: "2026-06-30",
      name: null,
      resets_monthly: false,
    }),
  );
});

test("turning on the monthly reset makes one month a year", async () => {
  const { user, onSave } = open();

  await user.click(reset());
  expect(end().value).toBe("2027-05-31");
  await user.click(screen.getByRole("button", { name: "Create budget" }));
  await waitFor(() =>
    expect(onSave.mock.calls[0][0].resets_monthly).toBe(true),
  );
});

test("the reset leaves a longer period as it is", async () => {
  const { user } = open({ budget: budget({ end_date: "2026-09-30" }) });

  await user.click(reset());
  expect(end().value).toBe("2026-09-30");
});

test("refuses an end before the start", async () => {
  const { onSave } = open();
  fireEvent.change(end(), { target: { value: "2026-05-01" } });
  fireEvent.submit(end().closest("form"));

  expect(await screen.findByText(/before the start date/)).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});
