import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { useNotifications } from "../providers/useNotifications";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";

// showLabel: a full button with the label, for a step's main action
export function CopyButton({ text, label, showLabel = false }) {
  const { toast } = useNotifications();
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it yourself.");
    }
  }

  const currentLabel = copied ? "Copied" : label;
  const Icon = copied ? Check : Copy;

  return showLabel ? (
    <Button onClick={handleCopy}>
      <Icon />
      {currentLabel}
    </Button>
  ) : (
    <IconButton label={currentLabel} icon={Icon} onClick={handleCopy} />
  );
}

// A read-only value with a copy button, e.g. the new token or the URL.
export function CopyField({ label, value }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 truncate text-sm select-all">
          {value}
        </code>
        <CopyButton text={value} label={`Copy ${label.toLowerCase()}`} />
      </div>
    </div>
  );
}
