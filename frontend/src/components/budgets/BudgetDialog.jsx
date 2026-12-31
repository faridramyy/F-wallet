import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { useFormDialog } from "../../hooks/useFormDialog";
import { endOfMonths } from "../../lib/budget-period";
import { DATE_PRESETS } from "../../lib/date-ranges";
import { LIMITS, budgetBody } from "../../lib/validation";

function getInitialForm(budget) {
  const { from, to } = DATE_PRESETS.find((p) => p.id === "this-month").keys();

  return {
    start_date: budget?.start_date ?? from,
    end_date: budget?.end_date ?? to,
    name: budget?.name ?? "",
    resets_monthly: budget?.resets_monthly ?? false,
  };
}

// Render it only while it should be open.
//   budget: the one to edit; omit to create one
export function BudgetDialog({ budget, onClose, onSave }) {
  const { form, update, bind, save, dialogProps } = useFormDialog({
    initial: () => getInitialForm(budget),
    noun: "budget",
    idPrefix: "budget_",
    onClose,
  });

  const isEditing = Boolean(budget);

  // One month has nothing to reset, so turning it on then makes it a year.
  function changeReset(resets) {
    const { start_date: start, end_date: end } = form;
    const isShort = start && end <= endOfMonths(start, 1);

    update({
      resets_monthly: resets,
      ...(resets && isShort && { end_date: endOfMonths(start, 12) }),
    });
  }

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      start_date: form.start_date,
      end_date: form.end_date,
      name: form.name.trim() || null,
      resets_monthly: form.resets_monthly,
    };

    save({
      schema: budgetBody.create,
      body,
      send: onSave,
      success: isEditing ? "Budget updated." : "Budget created.",
      failure: "Unable to save budget.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit budget" : "Create budget"}
      description="Choose the dates this budget covers."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Create budget"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="budget_start_date">
          <Input {...bind("start_date")} type="date" required />
        </Field>

        <Field label="End date" htmlFor="budget_end_date">
          <Input
            {...bind("end_date")}
            type="date"
            min={form.start_date}
            required
          />
        </Field>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p id="budget_resets_label" className="text-sm font-medium">
            Reset every month
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Limits start again each month, on the start date's day, until the
            end date.
          </p>
        </div>
        <Switch
          checked={form.resets_monthly}
          onCheckedChange={changeReset}
          aria-labelledby="budget_resets_label"
        />
      </div>

      <Field label="Budget name (optional)" htmlFor="budget_name">
        <Input
          {...bind("name")}
          maxLength={LIMITS.name}
          placeholder="e.g. Household budget"
        />
      </Field>
    </FormDialog>
  );
}
