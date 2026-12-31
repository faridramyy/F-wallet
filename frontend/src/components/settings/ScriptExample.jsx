import { useState } from "react";

import { CopyButton, CopyField } from "./CopyField";
import { Field } from "../ui/field";
import { Select } from "../ui/select";
import { useAppData } from "../providers/useAppData";
import { API_BASE_URL } from "../../lib/api";
import { todayKey } from "../../lib/date-keys";
import { accountOptions, categoryOptions } from "../../lib/select-options";

// The JSON a script sends to add an expense, with the chosen account and
// category filled in.
const exampleBody = (accountId, categoryId) =>
  JSON.stringify(
    {
      transaction_type: "expense",
      account_id: accountId || "<account ID>",
      ...(categoryId && { category_id: categoryId }),
      amount_cents: 1299,
      transaction_date: todayKey(),
      merchant: "Coffee shop",
    },
    null,
    2,
  );

// The request a script sends to add a transaction, ready to copy.
export function ScriptExample({ token }) {
  const { accounts, categories } = useAppData();
  const [accountId, setAccountId] = useState(accounts[0]?.account_id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const url = `${API_BASE_URL}/transactions`;
  const body = exampleBody(accountId, categoryId);

  return (
    <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
      <p className="font-medium">Any other script</p>
      <CopyField label="URL" value={url} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
        <dt className="text-muted-foreground">Method</dt>
        <dd>
          <code>POST</code>
        </dd>
        <dt className="text-muted-foreground">Authorization</dt>
        <dd className="min-w-0 truncate">
          <code>Bearer {token.slice(0, 7)}…</code>
        </dd>
        <dt className="text-muted-foreground">Idempotency-Key</dt>
        <dd>
          A new unique value per transaction (e.g. a UUID). Retrying with the
          same key never adds it twice.
        </dd>
      </dl>

      <p className="text-xs text-muted-foreground">
        Pick where the transaction goes to fill in the IDs below.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Account" htmlFor="token_example_account">
          <Select
            id="token_example_account"
            value={accountId}
            onValueChange={setAccountId}
            options={accountOptions(accounts)}
          />
        </Field>
        <Field label="Category" htmlFor="token_example_category">
          <Select
            id="token_example_category"
            value={categoryId}
            onValueChange={setCategoryId}
            options={[
              { value: "", label: "No category" },
              {
                section: "Expenses",
                options: categoryOptions(categories, "expense"),
              },
            ]}
          />
        </Field>
      </div>

      <div className="relative">
        <pre className="overflow-x-auto rounded-md bg-muted p-3 pr-10 text-xs">
          {body}
        </pre>
        <div className="absolute top-1.5 right-1.5">
          <CopyButton text={body} label="Copy request body" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Use <code>"income"</code> as the type to add income. Amounts are in
        cents: 1299 is 12.99.
      </p>
    </div>
  );
}
