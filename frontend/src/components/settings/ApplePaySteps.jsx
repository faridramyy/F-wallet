import { useState } from "react";
import { Sparkles } from "lucide-react";

import { CopyButton, CopyField } from "./CopyField";
import { Field } from "../ui/field";
import { Select } from "../ui/select";
import { useAppData } from "../providers/useAppData";
import { API_BASE_URL } from "../../lib/api";
import { accountOptions } from "../../lib/select-options";
import { buildShortcutPrompt } from "../../lib/shortcut-prompt";

// A phone can't reach the API at localhost.
const IS_LOCAL_API = /\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(
  API_BASE_URL ?? "",
);

// How to make the iPhone Shortcut that records Apple Pay payments.
export function ApplePaySteps({ token }) {
  const { accounts } = useAppData();
  const [fallbackId, setFallbackId] = useState("");
  const applePayUrl = `${API_BASE_URL}/transactions/apple-pay`;
  const prompt = buildShortcutPrompt({
    url: applePayUrl,
    token,
    accountId: fallbackId,
  });

  return (
    <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
      <p className="font-medium">Record Apple Pay on your iPhone</p>

      {IS_LOCAL_API && (
        <p className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
          The API address is on this computer ({API_BASE_URL}), so your iPhone
          can't reach it. Only scripts on this computer can.
        </p>
      )}

      <ol className="list-decimal space-y-3 pl-4 marker:text-muted-foreground">
        <li>
          In Shortcuts, open Automation and add <b>Transaction</b>. Select your
          cards and <b>Run Immediately</b>, then a new blank automation.
        </li>
        <li className="space-y-2">
          <p>
            Add <b>Get Contents of URL</b>, method <b>POST</b>, with this URL
            and one header named <b>Authorization</b>:
          </p>
          <CopyField label="Apple Pay URL" value={applePayUrl} />
          <CopyField label="Authorization header" value={`Bearer ${token}`} />
        </li>
        <li>
          <p>
            Set Request Body to <b>JSON</b> and add three Text fields. Each
            value is Shortcut Input; tap it to pick the property:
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
          Add <b>Get Dictionary Value</b> for the key <code>message</code>, then{" "}
          <b>Show Notification</b> with that value.
        </li>
      </ol>

      <p className="text-xs text-muted-foreground">
        The card is matched to an account by its last four digits or its name.
        The category is copied from your last expense at the same merchant.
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
        <CopyField label="Fourth Text field: account_id" value={fallbackId} />
      )}

      <div className="flex items-start justify-between gap-3 border-t border-border pt-3">
        <p className="flex-1 text-xs text-muted-foreground">
          <Sparkles
            aria-hidden="true"
            className="mr-1 inline size-3.5 align-text-bottom"
          />
          Or copy these steps as a prompt for an AI assistant. It contains your
          token, so use one you trust.
        </p>
        <CopyButton text={prompt} label="Copy prompt" />
      </div>
    </div>
  );
}
