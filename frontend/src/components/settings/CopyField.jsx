import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "cn";

import { useNotifications } from "../providers/useNotifications";
import { IconButton } from "../ui/icon-button";

export function CopyButton({ text, label }) {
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

  return (
    <IconButton
      label={copied ? "Copied" : label}
      icon={copied ? Check : Copy}
      onClick={handleCopy}
    />
  );
}

// A read-only value with a copy button, e.g. the new token or the URL.
export function CopyField({ label, value, mono = true }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 py-1 pr-1 pl-3">
        <code
          className={cn(
            "min-w-0 flex-1 truncate text-sm select-all",
            !mono && "font-sans",
          )}
        >
          {value}
        </code>
        <CopyButton text={value} label={`Copy ${label.toLowerCase()}`} />
      </div>
    </div>
  );
}
