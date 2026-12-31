import { ApplePaySteps } from "./ApplePaySteps";
import { CopyField } from "./CopyField";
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

// Shown once, right after creating: the only time the token is visible.
export function NewTokenDialog({ token, onClose }) {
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

          <ApplePaySteps token={token} />
          <ScriptExample token={token} />
        </div>

        <DialogFooter className="mx-0 mb-0">
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
