import { Wallet } from "lucide-react";

import { FormDialog } from "../common/FormDialog";
import { EmptyState } from "../ui/empty-state";
import { Input } from "../ui/input";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { useAppData } from "../providers/useAppData";
import { describeRange } from "../../lib/date-ranges";
import {
  centsToInput,
  dollarsToCents,
  formatCents,
} from "../../lib/formatters";
import { allocationsBody } from "../../lib/validation";

function getInitialAmounts(budget) {
  return Object.fromEntries(
    (budget.allocations ?? []).map((allocation) => [
      allocation.category_id,
      centsToInput(allocation.allocated_cents),
    ]),
  );
}

// Render it only while it should be open.
//   onSave({ allocations }) saves every limit of the budget
export function BudgetAllocationDialog({
  budget,
  categories,
  onClose,
  onSave,
}) {
  const { toast } = useNotifications();
  const { currency } = useAppData();
  // The form is { category id: amount }.
  const {
    form: amounts,
    update,
    save,
    dialogProps,
  } = useFormDialog({
    initial: () => getInitialAmounts(budget),
    noun: "allocation",
    onClose,
  });

  const expenseCategories = categories.filter(
    (category) => category.category_type === "expense" && !category.is_archived,
  );

  const centsFor = (category) =>
    dollarsToCents(amounts[category.category_id] ?? "0");

  const totalCents = expenseCategories.reduce(
    (total, category) => total + (centsFor(category) ?? 0),
    0,
  );

  function handleSubmit(event) {
    event.preventDefault();

    const allocations = [];

    for (const category of expenseCategories) {
      const cents = centsFor(category);

      if (cents === null) {
        return toast.error(
          `Enter a valid amount with no more than two decimal places for "${category.category_name}".`,
        );
      }

      if (cents > 0) {
        allocations.push({
          category_id: category.category_id,
          allocated_cents: cents,
        });
      }
    }

    return save({
      schema: allocationsBody,
      body: { allocations },
      send: onSave,
      success: "Budget allocations saved.",
      failure: "Unable to save allocations.",
    });
  }

  return (
    <FormDialog
      size="lg"
      title="Manage category allocations"
      description={
        budget.name ||
        describeRange({ from: budget.start_date, to: budget.end_date })
      }
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel="Save allocations"
      submitDisabled={expenseCategories.length === 0}
    >
      {expenseCategories.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No active expense categories"
          description="Create an expense category before adding budget allocations."
          className="py-10"
        />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Enter the maximum amount you plan to spend in each category
            {budget.resets_monthly && " every month"}. Leave a category at zero
            if you don't want to allocate a budget to it.
          </p>

          {expenseCategories.map((category) => {
            const id = `allocation-${category.category_id}`;

            return (
              <div
                key={category.category_id}
                className="grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-4"
              >
                <label htmlFor={id} className="truncate text-sm font-medium">
                  {category.category_name}
                </label>

                <Input
                  id={id}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={amounts[category.category_id] ?? "0.00"}
                  onChange={(event) =>
                    update({ [category.category_id]: event.target.value })
                  }
                />
              </div>
            );
          })}
        </>
      )}

      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-4">
        <span className="text-sm font-medium">
          {budget.resets_monthly ? "Allocated each month" : "Total allocated"}
        </span>
        <span className="text-lg font-semibold tabular-nums">
          {formatCents(totalCents, currency)}
        </span>
      </div>
    </FormDialog>
  );
}
