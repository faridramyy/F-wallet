import { useState } from "react";
import { Sparkles } from "lucide-react";

import { CopyButton, CopyField } from "./CopyField";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Field } from "../ui/field";
import { Select } from "../ui/select";
import { useAppData } from "../providers/useAppData";
import { API_BASE_URL } from "../../lib/api";
import { accountOptions, categoryOptions } from "../../lib/select-options";
import { buildShortcutPrompt } from "../../lib/shortcut-prompt";

// The JSON a script sends to add an expense, with the chosen account and
// category filled in.
const exampleBody = (accountId, categoryId) =>
  JSON.stringify(
    {
      transaction_type: "expense",
      account_id: accountId || "<account ID>",
      ...(categoryId && { category_id: categoryId }),
      amount_cents: 1299,
      transaction_date: new Date().toLocaleDateString("en-CA"),
      merchant: "Coffee shop",
    },
    null,
    2,
  );

// A phone can't reach the API at localhost.
const IS_LOCAL_API = /\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(
  API_BASE_URL ?? "",
);

// Shown once, right after creating: the only time the token is visible.
export function NewTokenDialog({ token, onClose }) {
  const { accounts, categories } = useAppData();
  const [fallbackId, setFallbackId] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.account_id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const body = exampleBody(accountId, categoryId);
  const url = `${API_BASE_URL}/transactions`;
  const applePayUrl = `${url}/apple-pay`;
  const prompt = buildShortcutPrompt({
    url: applePayUrl,
    token,
    accountId: fallbackId,
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border p-5 pr-12">
          <DialogTitle className="text-lg font-semibold">
            Copy your token now
          </DialogTitle>
          <DialogDescription>
            You won't be able to see it again. Treat it like a password.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <CopyField label="Token" value={token} />

          <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
            <p className="font-medium">Record Apple Pay on your iPhone</p>

            {IS_LOCAL_API && (
              <p className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
                The API address is on this computer ({API_BASE_URL}), so your
                iPhone can't reach it. Only scripts on this computer can.
              </p>
            )}

            <ol className="list-decimal space-y-3 pl-4 marker:text-muted-foreground">
              <li>
                In Shortcuts, open Automation and add <b>Transaction</b>. Select
                your cards and <b>Run Immediately</b>, then a new blank
                automation.
              </li>
              <li className="space-y-2">
                <p>
                  Add <b>Get Contents of URL</b>, method <b>POST</b>, with this
                  URL and one header named <b>Authorization</b>:
                </p>
                <CopyField label="Apple Pay URL" value={applePayUrl} />
                <CopyField
                  label="Authorization header"
                  value={`Bearer ${token}`}
                />
              </li>
              <li>
                <p>
                  Set Request Body to <b>JSON</b> and add three Text fields.
                  Each value is Shortcut Input; tap it to pick the property:
                </p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                  <dt>
                    <code>amount</code>
                  </dt>
                  <dd>Amount</dd>
                  <dt>
                    <code>merchant</code>
                  </dt>
                  <dd>Merchant</dd>
                  <dt>
                    <code>card</code>
                  </dt>
                  <dd>Card or Pass</dd>
                </dl>
              </li>
              <li>
                Add <b>Get Dictionary Value</b> for the key <code>message</code>
                , then <b>Show Notification</b> with that value.
              </li>
            </ol>

            <p className="text-xs text-muted-foreground">
              The card is matched to an account by its last four digits or its
              name. The category is copied from your last expense at the same
              merchant.
            </p>

            <Field
              label="If no account matches the card"
              htmlFor="token_fallback_account"
            >
              <Select
                id="token_fallback_account"
                value={fallbackId}
                onValueChange={setFallbackId}
                options={accountOptions(accounts, {
                  none: "Don't record it, notify me",
                })}
              />
            </Field>
            {fallbackId && (
              <CopyField
                label="Fourth Text field: account_id"
                value={fallbackId}
              />
            )}

            <div className="flex items-start justify-between gap-3 border-t border-border pt-3">
              <p className="flex-1 text-xs text-muted-foreground">
                <Sparkles
                  aria-hidden="true"
                  className="mr-1 inline size-3.5 align-text-bottom"
                />
                Or copy these steps as a prompt for an AI assistant. It contains
                your token, so use one you trust.
              </p>
              <CopyButton text={prompt} label="Copy prompt" />
            </div>
          </div>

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
                A new unique value per transaction (e.g. a UUID). Retrying with
                the same key never adds it twice.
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
              Use <code>"income"</code> as the type to add income. Amounts are
              in cents: 1299 is 12.99.
            </p>
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0">
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
