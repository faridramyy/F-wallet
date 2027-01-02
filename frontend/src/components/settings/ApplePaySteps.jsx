import { useState } from "react";

import { CopyButton, CopyField } from "./CopyField";
import { Field } from "../ui/field";
import { Select } from "../ui/select";
import { useAppData } from "../providers/useAppData";
import { API_BASE_URL } from "../../lib/api";
import { accountOptions } from "../../lib/select-options";
import { buildShortcutPrompt } from "../../lib/shortcut-prompt";

// A phone can't reach the API at localhost.
const IS_LOCAL_API = /\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(
  API_BASE_URL,
);

// The Shortcut's JSON fields, and the part of the payment each one gets.
const PAYMENT_FIELDS = [
  ["amount", "Amount"],
  ["merchant", "Merchant"],
  ["card", "Card or Pass"],
];

function Step({ number, title, children }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1 space-y-2.5">
        <h3 className="leading-6 font-semibold">{title}</h3>
        {children}
      </div>
    </li>
  );
}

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
    <div className="space-y-5 text-sm">
      {IS_LOCAL_API && (
        <p className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
          The API address is on this computer ({API_BASE_URL}), so your iPhone
          can't reach it. Only scripts on this computer can.
        </p>
      )}

      <ol className="space-y-6">
        <Step number={1} title="Create the automation">
          <ul className="list-disc space-y-1 pl-4 marker:text-muted-foreground">
            <li>
              In the <b>Shortcuts</b> app, open <b>Automation</b> and tap{" "}
              <b>+</b>.
            </li>
            <li>
              Choose <b>Wallet</b> (before iOS 26: <b>Transaction</b>).
            </li>
            <li>
              Select your cards and <b>Run Immediately</b>, then tap <b>Next</b>
              .
            </li>
            <li>
              Choose <b>Create New Shortcut</b> (before iOS 26:{" "}
              <b>New Blank Automation</b>).
            </li>
          </ul>
        </Step>

        <Step number={2} title="Connect it to this app">
          <p>
            Add the action <b>Get Contents of URL</b> and paste this URL:
          </p>
          <CopyField label="URL" value={applePayUrl} />
          <p>
            Open the action's options. Set Method to <b>POST</b> and add one
            header with the key <b>Authorization</b> and this value:
          </p>
          <CopyField label="Authorization" value={`Bearer ${token}`} />
        </Step>

        <Step number={3} title="Add the payment details">
          <p>
            Set Request Body to <b>JSON</b> and add three <b>Text</b> fields. As
            the value of each, insert <b>Shortcut Input</b>, then tap it and
            pick the detail:
          </p>
          <table className="w-full overflow-hidden rounded-lg bg-muted/50 text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="px-3 pt-2 font-medium">Key</th>
                <th className="px-3 pt-2 font-medium">Shortcut Input</th>
              </tr>
            </thead>
            <tbody>
              {PAYMENT_FIELDS.map(([key, detail]) => (
                <tr key={key}>
                  <td className="px-3 py-1.5">
                    <code>{key}</code>
                  </td>
                  <td className="px-3 py-1.5">{detail}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <Field
            label="If no account matches the card"
            htmlFor="token_fallback_account"
            hint="A card matches the account with its last four digits or its name."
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
            <>
              <p>
                Add a fourth Text field with the key <code>account_id</code> and
                this value:
              </p>
              <CopyField label="account_id" value={fallbackId} />
            </>
          )}
        </Step>

        <Step number={4} title="Show what happened">
          <p>
            Add <b>Get Dictionary Value</b> and type <code>message</code> as the
            key. Then add <b>Show Notification</b> with the{" "}
            <b>Dictionary Value</b>.
          </p>
        </Step>

        <Step number={5} title="Test it">
          <p>
            Tap <b>▶</b> in the shortcut. Without a payment it should say{" "}
            <b>"The amount is missing."</b> That means it is connected, and the
            next Apple Pay payment is recorded.
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>It can't connect: turn on Tailscale on the iPhone.</li>
            <li>It says the token is invalid: copy Authorization again.</li>
          </ul>
        </Step>
      </ol>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
        <div className="min-w-0">
          <p className="font-medium">Want help from an AI assistant?</p>
          <p className="text-xs text-muted-foreground">
            Copy these steps as a prompt. It contains your token, so use one you
            trust.
          </p>
        </div>
        <CopyButton text={prompt} label="Copy prompt" />
      </div>
    </div>
  );
}
