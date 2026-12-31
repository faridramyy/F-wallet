import { todayKey } from "../../lib/date-keys";
import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { INVALID_AMOUNT } from "../../lib/dialogs";
import { useAppData } from "../providers/useAppData";
import {
  centsToInput,
  dollarsToCents,
  formatCents,
  getTransactionTitle,
} from "../../lib/formatters";
import { accountOptions } from "../../lib/select-options";
import { LIMITS, refundBody } from "../../lib/validation";

// Most this refund can be: what is left on the expense, plus this refund's
// own amount when editing it. null when the expense is not loaded.
function maxRefundCents(expense, refund) {
  if (!expense) return null;
  return (
    expense.amount_cents -
    Number(expense.refunded_cents ?? 0) +
    (refund?.amount_cents ?? 0)
  );
}

// Record money returned for an expense, or edit such a refund. Render it only
// while it should be open.
//   expense: the expense being refunded (may be missing when editing a
//            refund whose expense is not loaded)
//   refund:  the refund to edit; omit to create one
//   onSave(body) saves it
export function RefundDialog({ expense, refund, accounts, onClose, onSave }) {
  const { toast } = useNotifications();
  const { currency } = useAppData();

  const isEditing = Boolean(refund);
  const maxCents = maxRefundCents(expense, refund);

  const { form, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: {
      amount: centsToInput(refund?.amount_cents ?? maxCents ?? 0),
      account_id: refund?.account_id ?? expense?.account_id ?? "",
      transaction_date: refund?.transaction_date ?? todayKey(),
      description: refund?.description ?? "",
      notes: refund?.notes ?? "",
    },
    noun: "refund",
    idPrefix: "refund_",
    onClose,
  });

  function handleSubmit(event) {
    event.preventDefault();

    const amountCents = dollarsToCents(form.amount);

    if (amountCents === null) {
      return toast.error(INVALID_AMOUNT);
    }
    if (maxCents !== null && amountCents > maxCents) {
      return toast.error(
        `You can refund at most ${formatCents(maxCents, currency)}.`,
      );
    }

    const body = {
      amount_cents: amountCents,
      account_id: form.account_id,
      transaction_date: form.transaction_date,
      description: form.description.trim() || null,
      notes: form.notes.trim() || null,
    };

    return save({
      schema: isEditing ? refundBody.update : refundBody.create,
      body,
      original: refund && {
        amount_cents: refund.amount_cents,
        account_id: refund.account_id,
        transaction_date: refund.transaction_date,
        description: refund.description ?? null,
        notes: refund.notes ?? null,
      },
      send: onSave,
      success: isEditing ? "Refund updated." : "Refund recorded.",
      failure: "Unable to save refund.",
    });
  }

  const expenseTitle = expense
    ? getTransactionTitle(expense)
    : refund?.original_title || "the expense";

  return (
    <FormDialog
      title={isEditing ? "Edit refund" : "Record a refund"}
      description={`Money returned for ${expenseTitle}.`}
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Record refund"}
    >
      {expense && (
        <dl className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Expense</dt>
            <dd className="font-medium tabular-nums">
              {formatCents(expense.amount_cents, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Already refunded</dt>
            <dd className="font-medium tabular-nums">
              {formatCents(
                Number(expense.refunded_cents ?? 0) -
                  (refund?.amount_cents ?? 0),
                currency,
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Can refund</dt>
            <dd className="font-medium tabular-nums">
              {formatCents(maxCents, currency)}
            </dd>
          </div>
        </dl>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount refunded" htmlFor="refund_amount">
          <Input
            {...bind("amount")}
            required
            inputMode="decimal"
            placeholder="0.00"
            autoFocus
          />
        </Field>

        <Field label="Date" htmlFor="refund_transaction_date">
          <Input {...bind("transaction_date")} required type="date" />
        </Field>
      </div>

      <Field
        label="Refunded to"
        htmlFor="refund_account_id"
        hint="Usually the account or card that paid for the expense."
      >
        <Select
          {...bindSelect("account_id")}
          options={accountOptions(accounts)}
          placeholder="Choose an account"
        />
      </Field>

      <Field label="Description" htmlFor="refund_description">
        <Input
          {...bind("description")}
          maxLength={LIMITS.description}
          placeholder="e.g. Returned the shoes"
        />
      </Field>

      <Field label="Notes" htmlFor="refund_notes">
        <Textarea
          {...bind("notes")}
          maxLength={LIMITS.notes}
          rows={2}
          placeholder="Optional notes"
        />
      </Field>
    </FormDialog>
  );
}
