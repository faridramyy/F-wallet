import { CopyButton } from "./CopyField";
import { useAppData } from "../providers/useAppData";
import { API_BASE_URL } from "../../lib/api";
import { buildShortcutPrompt } from "../../lib/shortcut-prompt";

// A phone can't reach the API at localhost.
const IS_LOCAL_API = /\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(
  API_BASE_URL,
);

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

// How to make the iPhone Shortcut that records Apple Pay payments: Siri builds
// it from a prompt.
export function ApplePaySteps({ token }) {
  const { accounts, categories } = useAppData();
  const prompt = buildShortcutPrompt({
    url: `${API_BASE_URL}/transactions/apple-pay`,
    token,
    accounts,
    categories,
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
        <Step number={1} title="Copy the prompt">
          <p>
            It holds your token and the names of your accounts and categories.
            Siri reads it, so paste it only in the Shortcuts app.
          </p>
          <CopyButton text={prompt} label="Copy prompt" showLabel />
        </Step>

        <Step number={2} title="Let Siri build it">
          <p>
            In the <b>Shortcuts</b> app tap <b>+</b>, paste the prompt into{" "}
            <b>Describe a shortcut</b> and send it. It takes about a minute.
          </p>
        </Step>

        <Step number={3} title="Run it once">
          <p>
            Tap <b>▶</b> and then <b>Allow</b>, or the first payment gets stuck
            on that question. It should say <b>"The amount is missing."</b> That
            means it is connected, and the next Apple Pay payment is recorded.
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>It can't connect: turn on Tailscale on the iPhone.</li>
            <li>It says the token is invalid: make a new token.</li>
            <li>
              No <b>Describe a shortcut</b>: it needs a newer iOS and Apple
              Intelligence.
            </li>
          </ul>
        </Step>
      </ol>
    </div>
  );
}
