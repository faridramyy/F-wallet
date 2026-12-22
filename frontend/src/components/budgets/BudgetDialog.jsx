import { useState } from "react";

import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { useNotifications } from "../providers/useNotifications";
import { closeWithConfirm, hasChanges } from "../../lib/dialogs";
import { DATE_PRESETS } from "../../lib/date-ranges";
import { LIMITS, budgetBody, firstError } from "../../lib/validation";

function getInitialForm(budget) {
  const { from, to } = DATE_PRESETS.find((p) => p.id === "this-month").keys();

  return {
    start_date: budget?.start_date ?? from,
    end_date: budget?.end_date ?? to,
    name: budget?.name ?? "",
  };
}

function BudgetDialogContent({ budget, onClose, onSave }) {
  const { toast, confirm } = useNotifications();

  const [initialForm] = useState(() => getInitialForm(budget));
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(budget);

  const bind = (name) => ({
    id: `budget_${name}`,
    value: form[name],
    onChange: (event) => {
      setForm((current) => ({ ...current, [name]: event.target.value }));
    },
  });

  function handleClose() {
    if (saving) return;

    closeWithConfirm({
      isDirty: hasChanges(form, initialForm),
      confirm,
      onClose,
      noun: "budget",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const body = {
      start_date: form.start_date,
      end_date: form.end_date,
      name: form.name.trim() || null,
    };

    const problem = firstError(budgetBody.create, body);
    if (problem) return toast.error(problem);

    setSaving(true);

    try {
      await onSave(body);

      toast.success(isEditing ? "Budget updated." : "Budget created.");
      onClose();
    } catch (err) {
      toast.error(err.message || "Unable to save budget.");
      setSaving(false);
    }
  }

  return (
    <FormDialog
      title={isEditing ? "Edit budget" : "Create budget"}
      description="Choose the dates this budget covers."
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Create budget"}
      saving={saving}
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

// Mounted only while open, so every opening starts from a fresh form built
// from the props.
export function BudgetDialog(props) {
  if (!props.open) return null;

  return <BudgetDialogContent key={props.budget?.budget_id} {...props} />;
}
