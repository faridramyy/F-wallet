import { Eye, EyeOff, Plus } from "lucide-react";

import { Button } from "../ui/button";
import { NotificationBell } from "./NotificationBell";

export function AppHeader({
  title,
  hideAmounts,
  onToggleAmounts,
  onAddTransaction,
}) {
  return (
    <header className="border-b border-border bg-card text-card-foreground">
      <div className="flex min-h-28 items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
        <div>
          <p className="mb-1 text-2xs font-semibold tracking-widest uppercase text-muted-foreground">
            Personal Finance
          </p>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
            title={hideAmounts ? "Show amounts" : "Hide amounts"}
            onClick={onToggleAmounts}
          >
            {hideAmounts ? <EyeOff /> : <Eye />}
          </Button>
          <NotificationBell />
          <Button
            size="lg"
            onClick={onAddTransaction}
            className="h-10 px-3 sm:px-5"
          >
            <Plus />
            <span className="hidden sm:inline">Add new Transaction</span>
            <span className="sm:hidden">Add</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
