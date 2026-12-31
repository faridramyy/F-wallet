import { CheckboxField } from "../common/CheckboxField";
import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { centsToInput, dollarsToCents } from "../../lib/formatters";
import { ACCOUNT_TYPES } from "../../lib/accounts";
import { CURRENCY_OPTIONS } from "../../lib/options";
import { LIMITS, accountBody } from "../../lib/validation";

const optionalNumber = (value) => (value == null ? "" : String(value));

function getInitialForm(account, currency) {
  return {
    account_name: account?.account_name ?? "",
    account_type: account?.account_type ?? "checking",
    institution_name: account?.institution_name ?? "",
    currency: account?.currency ?? currency,
    opening_balance: account
      ? centsToInput(account.opening_balance_cents)
      : "0.00",
    credit_limit:
      account?.credit_limit_cents == null
        ? ""
        : centsToInput(account.credit_limit_cents),
    card_last_four: account?.card_last_four ?? "",
    statement_closing_day: optionalNumber(account?.statement_closing_day),
    payment_due_day: optionalNumber(account?.payment_due_day),
    include_in_net_worth: account?.include_in_net_worth ?? true,
    notes: account?.notes ?? "",
  };
}

// Signed dollar text ("-12.50") to cents, or null when invalid.
function signedDollarsToCents(value) {
  const text = value.trim();
  const cents = dollarsToCents(text.replace(/^-/, ""));

  if (cents === null) return null;

  return text.startsWith("-") ? -cents : cents;
}

// Render it only while it should be open.
//   account: the one to edit; omit to create one
export function AccountDialog({ onClose, onSave, currency = "CAD", account }) {
  const { toast } = useNotifications();
  const { form, update, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: () => getInitialForm(account, currency),
    noun: "account",
    onClose,
  });

  const isCreditCard = form.account_type === "credit_card";
  const isEditing = Boolean(account);

  function handleSubmit(event) {
    event.preventDefault();

    const openingBalanceCents = signedDollarsToCents(form.opening_balance);
    const creditLimitCents =
      isCreditCard && form.credit_limit !== ""
        ? dollarsToCents(form.credit_limit)
        : null;

    if (openingBalanceCents === null) {
      return toast.error("Enter a valid opening balance.");
    }
    if (isCreditCard && form.credit_limit !== "" && creditLimitCents === null) {
      return toast.error("Enter a valid credit limit.");
    }

    const creditCardValue = (value) => (isCreditCard && value ? value : null);

    const body = {
      account_name: form.account_name,
      account_type: form.account_type,
      institution_name: form.institution_name.trim() || null,
      currency: form.currency,
      opening_balance_cents: openingBalanceCents,
      credit_limit_cents: creditLimitCents,
      card_last_four: creditCardValue(form.card_last_four.trim()),
      statement_closing_day: creditCardValue(
        Number(form.statement_closing_day),
      ),
      payment_due_day: creditCardValue(Number(form.payment_due_day)),
      include_in_net_worth: form.include_in_net_worth,
      notes: form.notes.trim() || null,
    };

    return save({
      schema: accountBody.create,
      body,
      send: onSave,
      success: isEditing ? "Account updated." : "Account created.",
      failure: "Unable to save account.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit account" : "New account"}
      description="Add a bank account, savings account, cash account, or credit card."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Create account"}
      submitDisabled={!form.account_name.trim()}
    >
      <Field label="Account name" htmlFor="account_name">
        <Input
          {...bind("account_name")}
          maxLength={LIMITS.name}
          placeholder="e.g. Everyday Checking"
          autoFocus
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account type" htmlFor="account_type">
          <Select {...bindSelect("account_type")} options={ACCOUNT_TYPES} />
        </Field>

        <Field label="Currency" htmlFor="currency">
          <Select {...bindSelect("currency")} options={CURRENCY_OPTIONS} />
        </Field>
      </div>

      <Field label="Financial institution" htmlFor="institution_name">
        <Input
          {...bind("institution_name")}
          maxLength={LIMITS.name}
          placeholder="e.g. TD Canada Trust"
        />
      </Field>

      <Field
        label="Opening balance"
        htmlFor="opening_balance"
        hint="The balance of this account when you start tracking it. This is not its live current balance."
      >
        <Input
          {...bind("opening_balance")}
          type="number"
          // Can be negative, and the iOS decimal keypad has no minus key.
          inputMode={null}
          step="0.01"
          placeholder="0.00"
        />
      </Field>

      {isCreditCard && (
        <fieldset className="space-y-4 rounded-lg border border-border bg-muted/40 p-4">
          <legend className="sr-only">Credit card details</legend>

          <div>
            <p className="text-sm font-semibold">Credit card details</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Used to track the credit limit and billing cycle.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Credit limit" htmlFor="credit_limit">
              <Input
                {...bind("credit_limit")}
                type="number"
                min="0"
                step="0.01"
                placeholder="15000.00"
              />
            </Field>

            <Field label="Last four digits" htmlFor="card_last_four">
              <Input
                {...bind("card_last_four")}
                onChange={(event) =>
                  update({
                    card_last_four: event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 4),
                  })
                }
                inputMode="numeric"
                maxLength={4}
                pattern="[0-9]{4}"
                placeholder="1234"
              />
            </Field>

            <Field
              label="Statement closing day"
              htmlFor="statement_closing_day"
            >
              <Input
                {...bind("statement_closing_day")}
                type="number"
                {...LIMITS.dayOfMonth}
                placeholder="18"
              />
            </Field>

            <Field label="Payment due day" htmlFor="payment_due_day">
              <Input
                {...bind("payment_due_day")}
                type="number"
                {...LIMITS.dayOfMonth}
                placeholder="9"
              />
            </Field>
          </div>
        </fieldset>
      )}

      <Field label="Notes" htmlFor="notes">
        <Textarea
          {...bind("notes")}
          maxLength={LIMITS.notes}
          placeholder="Optional notes"
          rows={3}
        />
      </Field>

      <CheckboxField
        label="Include in net worth"
        hint="Include this account when calculating your total net worth."
        checked={form.include_in_net_worth}
        onCheckedChange={(checked) => update({ include_in_net_worth: checked })}
      />
    </FormDialog>
  );
}
