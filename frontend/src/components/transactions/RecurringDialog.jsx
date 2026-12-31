import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Repeat } from "lucide-react";
import { cn } from "cn";

import { AmountField } from "./AmountField";
import { FormDialog } from "../common/FormDialog";
import { Button } from "../ui/button";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { TabBar } from "../ui/tab-bar";
import { Textarea } from "../ui/textarea";
import { useAppData } from "../providers/useAppData";
import { useNotifications } from "../providers/useNotifications";
import { todayKey } from "../../lib/date-ranges";
import { closeWithConfirm, hasChanges } from "../../lib/dialogs";
import {
  centsToInput,
  dollarsToCents,
  formatDateKey,
} from "../../lib/formatters";
import { FREQUENCY_OPTIONS, nextDates } from "../../lib/recurring";
import { accountOptions, categoryOptions } from "../../lib/select-options";
import { LIMITS, firstError, recurringBody } from "../../lib/validation";

const TYPE_TABS = [
  { value: "expense", label: "Expense", icon: ArrowUpRight },
  { value: "income", label: "Income", icon: ArrowDownLeft },
];

const END_TABS = [
  { value: "never", label: "Never" },
  { value: "end_date", label: "On a date" },
  { value: "occurrence_count", label: "After" },
];

const PREVIEW_DATES = 3;

// "" means no reminder.
const REMINDER_OPTIONS = [
  { value: "", label: "No reminder" },
  { value: "0", label: "On the day" },
  { value: "1", label: "1 day before" },
  { value: "3", label: "3 days before" },
  { value: "7", label: "7 days before" },
];

const initialForm = (rule, accounts) => ({
  transaction_type: rule?.transaction_type ?? "expense",
  amount: rule ? centsToInput(rule.amount_cents) : "",
  account_id: rule?.account_id ?? accounts[0]?.account_id ?? "",
  category_id: rule?.category_id ?? "",
  description: rule?.description ?? "",
  merchant: rule?.merchant ?? "",
  notes: rule?.notes ?? "",
  frequency: rule?.frequency ?? "monthly",
  start_date: rule?.start_date ?? todayKey(),
  end_condition: rule?.end_condition ?? "never",
  end_date: rule?.end_date ?? "",
  occurrence_limit: String(rule?.occurrence_limit ?? ""),
  reminder: rule?.reminder_enabled ? String(rule.reminder_days_before) : "",
});

function toBody(form, amountCents) {
  return {
    transaction_type: form.transaction_type,
    amount_cents: amountCents,
    account_id: form.account_id,
    category_id: form.category_id,
    description: form.description.trim() || null,
    merchant:
      form.transaction_type === "expense" ? form.merchant.trim() || null : null,
    notes: form.notes.trim() || null,
    frequency: form.frequency,
    start_date: form.start_date,
    end_condition: form.end_condition,
    end_date: form.end_condition === "end_date" ? form.end_date || null : null,
    occurrence_limit:
      form.end_condition === "occurrence_count"
        ? Number(form.occurrence_limit) || null
        : null,
    reminder_enabled: form.reminder !== "",
    reminder_days_before: Number(form.reminder || 1),
  };
}

// Render it only while it should be open.
//   rule: the recurring transaction to edit, or null for a new one
export function RecurringDialog({ rule, onClose, onSave }) {
  const { accounts, categories, recurring } = useAppData();
  const { toast, confirm } = useNotifications();
  const [initial] = useState(() => initialForm(rule, accounts));
  const [form, setForm] = useState(initial);
  const [showNotes, setShowNotes] = useState(Boolean(initial.notes));
  const [saving, setSaving] = useState(false);

  const update = (changes) =>
    setForm((current) => ({ ...current, ...changes }));

  const bindInput = (key) => ({
    id: key,
    value: form[key],
    onChange: (event) => update({ [key]: event.target.value }),
  });
  const bindSelect = (key) => ({
    id: key,
    value: form[key],
    onValueChange: (value) => update({ [key]: value }),
  });

  const isExpense = form.transaction_type === "expense";
  const account = accounts.find((a) => a.account_id === form.account_id);

  // Picking a category also picks its default account, as when adding a
  // transaction. The account can still be changed afterwards.
  function changeCategory(categoryId) {
    const accountId = categories.find(
      (c) => c.category_id === categoryId,
    )?.default_account_id;
    const isActive = accounts.some((a) => a.account_id === accountId);

    update({
      category_id: categoryId,
      ...(isActive && { account_id: accountId }),
    });
  }

  // The dates as the server will work them out: an edit redoes what is
  // scheduled and keeps what was already added.
  const scheduled = rule
    ? recurring.upcoming.filter(
        (t) => t.recurring_rule_id === rule.recurring_rule_id,
      )
    : [];
  const nextDate =
    scheduled[0]?.transaction_date ?? rule?.next_occurrence_date ?? "";
  const upcomingDates = nextDates(form, {
    from: nextDate > todayKey() ? nextDate : todayKey(),
    generated: Math.max(
      (rule?.generated_occurrences ?? 0) - scheduled.length,
      0,
    ),
    max: PREVIEW_DATES + 1,
  });
  const dates = upcomingDates.slice(0, PREVIEW_DATES);
  const hasMoreDates = upcomingDates.length > PREVIEW_DATES;

  function handleClose() {
    if (saving) return;
    closeWithConfirm({
      isDirty: hasChanges(form, initial),
      confirm,
      onClose,
      noun: "recurring transaction",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const amountCents = dollarsToCents(form.amount);
    if (amountCents === null) {
      return toast.error("Enter a valid amount, for example 12.50.");
    }

    const body = toBody(form, amountCents);
    const problem = firstError(recurringBody, body);
    if (problem) return toast.error(problem);

    setSaving(true);

    try {
      await onSave(body);
      toast.success("Recurring transaction saved.");
      onClose();
    } catch (err) {
      toast.error(err.message || "Unable to save.");
      setSaving(false);
    }
  }

  return (
    <FormDialog
      size="lg"
      title={rule ? "Edit recurring transaction" : "New recurring transaction"}
      description={
        rule
          ? "Changes apply to upcoming transactions. Past ones stay as they are."
          : "Added to your transactions automatically on each date."
      }
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitLabel={rule ? "Save changes" : "Add recurring"}
      submitDisabled={accounts.length === 0}
      saving={saving}
    >
      <TabBar
        variant="segmented"
        aria-label="Transaction type"
        value={form.transaction_type}
        onValueChange={(value) =>
          // A category belongs to one type.
          update({ transaction_type: value, category_id: "" })
        }
        items={TYPE_TABS}
      />

      {accounts.length === 0 && (
        <p className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
          You need an account first. Create one on the Accounts page.
        </p>
      )}

      <AmountField
        value={form.amount}
        onValueChange={(amount) => update({ amount })}
        currency={account?.currency}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="category_id">
          <Select
            id="category_id"
            value={form.category_id}
            onValueChange={changeCategory}
            placeholder="Choose a category"
            options={categoryOptions(categories, form.transaction_type)}
          />
        </Field>
        <Field
          label={isExpense ? "Paid from" : "Received in"}
          htmlFor="account_id"
        >
          <Select
            {...bindSelect("account_id")}
            placeholder="Choose an account"
            options={accountOptions(accounts)}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="description"
          className={cn(!isExpense && "sm:col-span-2")}
        >
          <Input
            {...bindInput("description")}
            maxLength={LIMITS.description}
            placeholder={isExpense ? "e.g. Rent" : "e.g. Salary"}
          />
        </Field>
        {isExpense && (
          <Field label="Merchant" htmlFor="merchant">
            <Input
              {...bindInput("merchant")}
              maxLength={LIMITS.merchant}
              placeholder="e.g. Netflix"
            />
          </Field>
        )}
      </div>

      <section
        aria-labelledby="schedule-title"
        className="overflow-hidden rounded-xl border border-border"
      >
        <div className="space-y-4 p-4">
          <h3
            id="schedule-title"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <Repeat
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Schedule
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Repeats" htmlFor="frequency">
              <Select
                {...bindSelect("frequency")}
                options={FREQUENCY_OPTIONS}
              />
            </Field>
            <Field label="Starts" htmlFor="start_date">
              <Input {...bindInput("start_date")} type="date" required />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Ends</p>
            <TabBar
              variant="segmented"
              aria-label="Ends"
              value={form.end_condition}
              onValueChange={(value) => update({ end_condition: value })}
              items={END_TABS}
            />
          </div>

          {form.end_condition === "end_date" && (
            <Field label="End date" htmlFor="end_date">
              <Input
                {...bindInput("end_date")}
                type="date"
                min={form.start_date}
                required
              />
            </Field>
          )}
          {form.end_condition === "occurrence_count" && (
            <Field label="Number of times" htmlFor="occurrence_limit">
              <Input
                {...bindInput("occurrence_limit")}
                type="number"
                inputMode="numeric"
                {...LIMITS.occurrences}
                placeholder="e.g. 12"
                required
              />
            </Field>
          )}

          <Field label="Remind me" htmlFor="reminder">
            <Select {...bindSelect("reminder")} options={REMINDER_OPTIONS} />
          </Field>
        </div>

        <div
          aria-live="polite"
          className="border-t border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
        >
          {dates.length > 0 ? (
            <p>
              Next:{" "}
              <span className="font-medium text-foreground tabular-nums">
                {dates.map(formatDateKey).join(", ")}
              </span>
              {hasMoreDates && " and so on"}
            </p>
          ) : (
            <p>No dates left with this start and end.</p>
          )}
          {!rule && form.start_date && form.start_date < todayKey() && (
            <p className="mt-1">Nothing is added for dates before today.</p>
          )}
          {rule?.status === "paused" && (
            <p className="mt-1">
              Paused: nothing is added until you resume it.
            </p>
          )}
        </div>
      </section>

      {showNotes ? (
        <Field label="Notes" htmlFor="notes">
          <Textarea
            {...bindInput("notes")}
            rows={2}
            maxLength={LIMITS.notes}
            placeholder="Anything else to remember"
            autoFocus={!initial.notes}
          />
        </Field>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          onClick={() => setShowNotes(true)}
        >
          <Plus />
          Add a note
        </Button>
      )}
    </FormDialog>
  );
}
