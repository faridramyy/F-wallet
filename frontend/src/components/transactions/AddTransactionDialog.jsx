import { todayKey } from "../../lib/date-keys";
import { ArrowRight } from "lucide-react";

import { AmountField } from "./AmountField";
import { NeedsAccountNote } from "./NeedsAccountNote";
import { NoteField } from "./NoteField";
import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { TabBar } from "../ui/tab-bar";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { pickCategory } from "../../lib/categories";
import { INVALID_AMOUNT } from "../../lib/dialogs";
import { capitalize } from "../../lib/text";
import { TYPE_TABS } from "../../lib/transaction-kinds";
import { centsToInput, dollarsToCents } from "../../lib/formatters";
import { accountOptions, categoryOptions } from "../../lib/select-options";
import { LIMITS, transactionBody, transferBody } from "../../lib/validation";

// Income and expense can switch into each other; a transfer stays a transfer.
function typeTabsFor(transaction) {
  if (transaction?.transaction_type === "transfer") return [TYPE_TABS.transfer];
  if (transaction) return [TYPE_TABS.expense, TYPE_TABS.income];
  return Object.values(TYPE_TABS);
}

function getInitialForm(transaction, accounts) {
  if (!transaction) {
    return {
      transaction_type: "expense",
      amount: "",
      account_id: accounts[0]?.account_id ?? "",
      to_account_id: accounts[1]?.account_id ?? "",
      category_id: "",
      transaction_date: todayKey(),
      description: "",
      merchant: "",
      notes: "",
    };
  }

  return {
    transaction_type: transaction.transaction_type,
    amount: centsToInput(transaction.amount_cents),
    // For a transfer this is the "from" account.
    account_id: transaction.account_id ?? "",
    to_account_id: transaction.to_account_id ?? "",
    category_id: transaction.category_id ?? "",
    transaction_date: transaction.transaction_date,
    description: transaction.description ?? "",
    merchant: transaction.merchant ?? "",
    notes: transaction.notes ?? "",
  };
}

// The request body for a form, in API shape. Only the fields that belong to
// the type are sent: income has no merchant, a transfer no category.
function toPayload(form, amountCents) {
  const shared = {
    amount_cents: amountCents,
    transaction_date: form.transaction_date,
    description: form.description.trim() || null,
    notes: form.notes.trim() || null,
  };

  if (form.transaction_type === "transfer") {
    return {
      from_account_id: form.account_id,
      to_account_id: form.to_account_id,
      ...shared,
    };
  }

  return {
    transaction_type: form.transaction_type,
    account_id: form.account_id,
    category_id: form.category_id || null,
    merchant:
      form.transaction_type === "expense" ? form.merchant.trim() || null : null,
    ...shared,
  };
}

const DESCRIPTIONS = {
  expense: "Money you spent.",
  income: "Money you received.",
  transfer: "Money moved between your own accounts, like paying a credit card.",
};

// Render it only while it should be open.
//   transaction: the one to edit, or null for a new one
//   onSave(body, { isTransfer }) saves a new or changed transaction
export function AddTransactionDialog({
  onClose,
  onSave,
  transaction = null,
  accounts = [],
  categories = [],
}) {
  const { toast } = useNotifications();
  const { form, initialForm, update, bind, bindSelect, save, dialogProps } =
    useFormDialog({
      initial: () => getInitialForm(transaction, accounts),
      // The type can change while the form is open.
      noun: (current) => current.transaction_type,
      onClose,
    });

  const type = form.transaction_type;
  const isEditing = Boolean(transaction);
  const isTransfer = type === "transfer";
  const tabs = typeTabsFor(transaction);

  const account = accounts.find((a) => a.account_id === form.account_id);

  // Categories of the chosen type, parents with their sub-categories. If the
  // transaction's category was archived later it is no longer listed, so it
  // is kept as an extra option rather than the field silently going blank.
  const categorySelectOptions = isTransfer
    ? []
    : categoryOptions(categories, type, {
        none: "Uncategorized",
        extra: form.category_id
          ? {
              value: form.category_id,
              label: transaction?.category_name ?? "Archived category",
            }
          : undefined,
      });

  // A transfer cannot go to the account it comes from.
  const toAccountOptions = accountOptions(
    accounts.filter((a) => a.account_id !== form.account_id),
  );

  function changeType(nextType) {
    // A category belongs to one type, so it is cleared on every switch.
    const changes = { transaction_type: nextType, category_id: "" };

    // Make sure "to" differs from "from" when switching to a transfer.
    if (nextType === "transfer" && form.to_account_id === form.account_id) {
      changes.to_account_id =
        accounts.find((a) => a.account_id !== form.account_id)?.account_id ??
        "";
    }

    update(changes);
  }

  function changeFromAccount(accountId) {
    update({
      account_id: accountId,
      ...(accountId === form.to_account_id && { to_account_id: "" }),
    });
  }

  function handleSubmit(event) {
    event.preventDefault();

    const amountCents = dollarsToCents(form.amount);

    if (amountCents === null) {
      return toast.error(INVALID_AMOUNT);
    }

    const rules = isTransfer ? transferBody : transactionBody;

    return save({
      schema: isEditing ? rules.update : rules.create,
      body: toPayload(form, amountCents),
      // An untouched archived category is not sent, so never re-validated.
      original:
        transaction && toPayload(initialForm, Number(transaction.amount_cents)),
      send: (body) => onSave(body, { isTransfer }),
      success: `${capitalize(type)} ${isEditing ? "updated" : "added"}.`,
      failure: "Unable to save transaction.",
    });
  }

  const needsAccounts = isTransfer
    ? accounts.length < 2
    : accounts.length === 0;

  return (
    <FormDialog
      size="lg"
      title={isEditing ? `Edit ${type}` : "Add transaction"}
      description={DESCRIPTIONS[type]}
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : `Add ${type}`}
      submitDisabled={needsAccounts}
    >
      {tabs.length > 1 && (
        <TabBar
          aria-label="Transaction type"
          value={type}
          onValueChange={changeType}
          items={tabs}
        />
      )}

      {needsAccounts && (
        <NeedsAccountNote>
          {isTransfer
            ? "A transfer needs two accounts. Create another one on the Accounts page first."
            : undefined}
        </NeedsAccountNote>
      )}

      <AmountField
        value={form.amount}
        onValueChange={(amount) => update({ amount })}
        currency={account?.currency}
      />

      {isTransfer ? (
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Field label="From" htmlFor="account_id">
            <Select
              {...bindSelect("account_id")}
              options={accountOptions(accounts)}
              placeholder="Choose an account"
              onValueChange={changeFromAccount}
            />
          </Field>

          <ArrowRight
            aria-hidden="true"
            className="mx-auto mb-2 hidden size-4 text-muted-foreground sm:block"
          />

          <Field label="To" htmlFor="to_account_id">
            <Select
              {...bindSelect("to_account_id")}
              options={toAccountOptions}
              placeholder="Choose an account"
            />
          </Field>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="category_id">
            <Select
              {...bindSelect("category_id")}
              options={categorySelectOptions}
              onValueChange={(id) =>
                update(pickCategory(id, categories, accounts))
              }
            />
          </Field>

          <Field
            label={type === "income" ? "Received in" : "Paid from"}
            htmlFor="account_id"
          >
            <Select
              {...bindSelect("account_id")}
              options={accountOptions(accounts)}
              placeholder="Choose an account"
            />
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="transaction_date">
          <Input {...bind("transaction_date")} required type="date" />
        </Field>

        {type === "expense" ? (
          <Field label="Merchant" htmlFor="merchant">
            <Input
              {...bind("merchant")}
              maxLength={LIMITS.merchant}
              placeholder="e.g. Metro"
            />
          </Field>
        ) : (
          <Field label="Description" htmlFor="description">
            <Input
              {...bind("description")}
              maxLength={LIMITS.description}
              placeholder={isTransfer ? "e.g. Card payment" : "e.g. Salary"}
            />
          </Field>
        )}
      </div>

      {type === "expense" && (
        <Field label="Description" htmlFor="description">
          <Input
            {...bind("description")}
            maxLength={LIMITS.description}
            placeholder="e.g. Weekly groceries"
          />
        </Field>
      )}

      <NoteField {...bind("notes")} />
    </FormDialog>
  );
}
