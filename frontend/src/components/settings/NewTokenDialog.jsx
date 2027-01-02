import { useState } from "react";
import { Code, Smartphone } from "lucide-react";

import { ApplePaySteps } from "./ApplePaySteps";
import { ScriptExample } from "./ScriptExample";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { TabBar } from "../ui/tab-bar";

const USES = [
  { value: "iphone", label: "iPhone", icon: Smartphone },
  { value: "script", label: "Script", icon: Code },
];

// Shown once, right after creating: the only time the token is visible.
export function NewTokenDialog({ token, onClose }) {
  const [use, setUse] = useState("iphone");

  return (
    <Dialog
      open
      // A click beside the window must not lose the token.
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border p-5 pr-12">
          <DialogTitle className="text-lg font-semibold">
            Your token is ready
          </DialogTitle>
          <DialogDescription>
            Use it now: after you close this window you can't see it again.
            Treat it like a password.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <TabBar
            aria-label="Use the token in"
            value={use}
            onValueChange={setUse}
            items={USES}
          />

          {use === "iphone" ? (
            <ApplePaySteps token={token} />
          ) : (
            <ScriptExample token={token} />
          )}
        </div>

        <DialogFooter className="mx-0 mb-0">
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
